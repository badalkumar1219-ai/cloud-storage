// ============================================
// Cognito Client – AWS Cognito OIDC / OAuth2
// ============================================
// Handles Confidential App Client Authorization Code Grant
// with PKCE, state, nonce, token exchange, aws-jwt-verify
// verification, and Hosted UI logout URL generation.
// ============================================

const crypto = require("crypto");
const { CognitoJwtVerifier } = require("aws-jwt-verify");

let cachedVerifiers = null;
let cachedKey = "";

function normalizeCognitoDomain(rawDomain, region) {
  const trimmed = typeof rawDomain === "string" ? rawDomain.trim() : "";
  if (!trimmed) return "";

  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed.replace(/\/+$/, "");
  }
  if (trimmed.includes(".")) {
    return `https://${trimmed.replace(/\/+$/, "")}`;
  }
  if (!region) return "";
  return `https://${trimmed}.auth.${region}.amazoncognito.com`;
}

function getCognitoConfig() {
  const region = process.env.COGNITO_REGION?.trim() || "";
  const userPoolId = process.env.COGNITO_USER_POOL_ID?.trim() || "";
  const clientId = process.env.COGNITO_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.COGNITO_CLIENT_SECRET?.trim() || "";
  const domain = normalizeCognitoDomain(process.env.COGNITO_DOMAIN, region);
  const redirectUri = process.env.COGNITO_REDIRECT_URI?.trim() || "";
  const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173")
    .trim()
    .replace(/\/+$/, "");
  const logoutUri = (process.env.COGNITO_LOGOUT_URI || clientUrl)
    .trim()
    .replace(/\/+$/, "");
  const scopes = (process.env.COGNITO_SCOPES || "openid email profile").trim();

  return {
    region,
    userPoolId,
    clientId,
    clientSecret,
    domain,
    redirectUri,
    clientUrl,
    logoutUri,
    scopes,
  };
}

function isCognitoConfigured() {
  const cfg = getCognitoConfig();
  return Boolean(
    cfg.region &&
      cfg.userPoolId &&
      cfg.clientId &&
      cfg.clientSecret &&
      cfg.domain &&
      cfg.redirectUri
  );
}

function getJwtVerifiers() {
  const cfg = getCognitoConfig();
  if (!cfg.userPoolId || !cfg.clientId) {
    throw new Error("Cognito User Pool ID and Client ID must be configured");
  }

  const cacheKey = `${cfg.userPoolId}:${cfg.clientId}`;
  if (cachedVerifiers && cachedKey === cacheKey) {
    return cachedVerifiers;
  }

  cachedVerifiers = {
    idVerifier: CognitoJwtVerifier.create({
      userPoolId: cfg.userPoolId,
      tokenUse: "id",
      clientId: cfg.clientId,
    }),
    accessVerifier: CognitoJwtVerifier.create({
      userPoolId: cfg.userPoolId,
      tokenUse: "access",
      clientId: cfg.clientId,
    }),
  };
  cachedKey = cacheKey;
  return cachedVerifiers;
}

function generateRandomToken(byteLength = 32) {
  return crypto.randomBytes(byteLength).toString("base64url");
}

function generatePkcePair() {
  const codeVerifier = generateRandomToken(32);
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

function timingSafeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildAuthorizeUrl({ state, nonce, codeChallenge }) {
  const cfg = getCognitoConfig();
  const url = new URL(`${cfg.domain}/oauth2/authorize`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("redirect_uri", cfg.redirectUri);
  url.searchParams.set("scope", cfg.scopes);
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

function buildLogoutUrl() {
  const cfg = getCognitoConfig();
  const url = new URL(`${cfg.domain}/logout`);
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("logout_uri", cfg.logoutUri);
  return url.toString();
}

async function exchangeCodeForTokens({ code, codeVerifier }) {
  const cfg = getCognitoConfig();
  const tokenEndpoint = `${cfg.domain}/oauth2/token`;

  const credentials = Buffer.from(
    `${cfg.clientId}:${cfg.clientSecret}`,
    "utf8"
  ).toString("base64");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: cfg.clientId,
    code,
    redirect_uri: cfg.redirectUri,
    code_verifier: codeVerifier,
  });

  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: body.toString(),
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.id_token || !payload?.access_token) {
    const reason = payload?.error || `HTTP ${response.status}`;
    const err = new Error(`Cognito token exchange failed (${reason})`);
    err.status = 401;
    throw err;
  }

  return {
    idToken: payload.id_token,
    accessToken: payload.access_token,
  };
}

async function verifyCognitoTokens({ idToken, accessToken, expectedNonce }) {
  const cfg = getCognitoConfig();
  const { idVerifier, accessVerifier } = getJwtVerifiers();

  const [idPayload, accessPayload] = await Promise.all([
    idVerifier.verify(idToken),
    accessVerifier.verify(accessToken),
  ]);

  if (!idPayload?.sub || idPayload.sub !== accessPayload?.sub) {
    const err = new Error("Token subject mismatch");
    err.status = 401;
    throw err;
  }

  const expectedIssuer = `https://cognito-idp.${cfg.region}.amazonaws.com/${cfg.userPoolId}`;
  if (idPayload.iss !== expectedIssuer || accessPayload.iss !== expectedIssuer) {
    const err = new Error("Token issuer mismatch");
    err.status = 401;
    throw err;
  }

  if (!timingSafeEqualString(idPayload.nonce, expectedNonce)) {
    const err = new Error("Invalid OIDC nonce");
    err.status = 401;
    throw err;
  }

  const email =
    typeof idPayload.email === "string"
      ? idPayload.email.trim().toLowerCase()
      : "";
  const emailVerified = idPayload.email_verified === true;
  const rawName =
    idPayload.name ||
    idPayload["cognito:username"] ||
    (email ? email.split("@")[0] : "") ||
    "CloudBox User";
  const name = String(rawName).trim().slice(0, 80) || "CloudBox User";
  const avatar = typeof idPayload.picture === "string" ? idPayload.picture : "";

  return {
    sub: idPayload.sub,
    email,
    emailVerified,
    name,
    avatar,
  };
}

module.exports = {
  buildAuthorizeUrl,
  buildLogoutUrl,
  exchangeCodeForTokens,
  generatePkcePair,
  generateRandomToken,
  getCognitoConfig,
  isCognitoConfigured,
  normalizeCognitoDomain,
  timingSafeEqualString,
  verifyCognitoTokens,
};
