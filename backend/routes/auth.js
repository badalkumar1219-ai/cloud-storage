const crypto = require("crypto");
const { promisify } = require("util");
const { v4: uuidv4 } = require("uuid");
const router = require("express").Router();
const { isS3Configured } = require("../config/s3");
const {
  buildAuthorizeUrl,
  buildLogoutUrl,
  exchangeCodeForTokens,
  generatePkcePair,
  generateRandomToken,
  getCognitoConfig,
  isCognitoConfigured,
  timingSafeEqualString,
  verifyCognitoTokens,
} = require("../config/cognito");
const { getClearCookieOptions } = require("../config/session");
const {
  addUser,
  getUserByCognitoSub,
  getUserByEmail,
  getUserRecordById,
  linkCognitoSub,
  toPublicUser,
  updateCognitoUserProfile,
} = require("../config/userStore");
const {
  isAuthenticated,
  isAuthorizedUploader,
} = require("../middleware/auth");
const { ensureSessionCsrfToken } = require("../middleware/csrf");

const scrypt = promisify(crypto.scrypt);
const PASSWORD_BYTES = 64;
const OAUTH_TX_TTL_MS = 10 * 60 * 1000;

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function hashPassword(password, salt) {
  const hash = await scrypt(password, salt, PASSWORD_BYTES);
  return hash.toString("hex");
}

function verifyPasswordHash(candidateHex, expectedHex) {
  if (!candidateHex || !expectedHex) return false;
  const candidateBuf = Buffer.from(candidateHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (candidateBuf.length === 0 || candidateBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

function establishSession(req, userId, authProvider = "local") {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = userId;
      req.session.authProvider = authProvider;
      req.session.csrfToken = crypto.randomBytes(32).toString("base64url");
      req.session.save((saveError) => {
        if (saveError) return reject(saveError);
        resolve();
      });
    });
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    req.session.destroy((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

function respondWithUser(req, res, user, authProvider = "local", extra = {}) {
  return establishSession(req, user.id, authProvider).then(() => {
    res.json({
      user: toPublicUser(user),
      demoMode: !isS3Configured,
      canUpload: isAuthorizedUploader(user, user.emailVerified !== false),
      ...extra,
    });
  });
}

function buildClientRedirect(query = {}) {
  const { clientUrl } = getCognitoConfig();
  const url = new URL(`${clientUrl}/`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

// ─── Local Email / Password Auth ────────────────────

router.post("/register", async (req, res) => {
  const { name, password } = req.body || {};
  const email = normalizeEmail(req.body?.email);
  const displayName = typeof name === "string" ? name.trim() : "";

  if (!displayName || displayName.length > 80) {
    return res.status(400).json({ error: "Name must be between 1 and 80 characters" });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Enter a valid email address" });
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: "Password must be between 8 and 128 characters" });
  }
  if (getUserByEmail(email)) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const user = {
    id: uuidv4(),
    name: displayName,
    email,
    avatar: "",
    authProvider: "local",
    passwordSalt: salt,
    passwordHash: await hashPassword(password, salt),
  };

  if (!addUser(user)) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  return respondWithUser(req, res, user, "local");
});

router.post("/login", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!isValidEmail(email) || typeof password !== "string" || password.length > 128) {
    return res.status(400).json({ error: "Enter a valid email and password" });
  }

  const user = getUserByEmail(email);
  const salt = user?.passwordSalt || "cloudbox-invalid-account";
  const passwordHash = await hashPassword(password, salt);

  if (!user || !verifyPasswordHash(passwordHash, user.passwordHash)) {
    return res.status(401).json({ error: "Email or password is incorrect" });
  }

  return respondWithUser(req, res, user, "local");
});

router.get("/me", (req, res) => {
  const record = req.session?.userId
    ? getUserRecordById(req.session.userId)
    : null;
  const user = toPublicUser(record);
  const pending = req.session?.pendingCognitoMigration;
  const migrationPending = Boolean(
    pending && typeof pending.expiresAt === "number" && pending.expiresAt > Date.now()
  );

  res.json({
    user,
    demoMode: !isS3Configured,
    canUpload: user
      ? isAuthorizedUploader(user, record.emailVerified !== false)
      : false,
    cognitoEnabled: isCognitoConfigured(),
    authProvider: user ? req.session.authProvider || "local" : null,
    migrationPending,
  });
});

router.get("/csrf-token", async (req, res, next) => {
  try {
    const csrfToken = ensureSessionCsrfToken(req);
    await saveSession(req);
    res.json({ csrfToken });
  } catch (error) {
    next(error);
  }
});

// ─── Cognito Authorization Code Flow ────────────────

async function startCognitoFlow(req, res, next, { intent, linkingUserId = null }) {
  try {
    if (!isCognitoConfigured()) {
      return res.status(503).json({
        error: "AWS Cognito authentication is not configured.",
      });
    }

    const state = generateRandomToken(32);
    const nonce = generateRandomToken(32);
    const { codeVerifier, codeChallenge } = generatePkcePair();

    req.session.cognitoOAuth = {
      state,
      nonce,
      codeVerifier,
      intent,
      linkingUserId,
      createdAt: Date.now(),
    };

    await saveSession(req);
    return res.redirect(buildAuthorizeUrl({ state, nonce, codeChallenge }));
  } catch (error) {
    return next(error);
  }
}

function handleCognitoLogin(req, res, next) {
  return startCognitoFlow(req, res, next, { intent: "login" });
}

function handleCognitoLink(req, res, next) {
  return startCognitoFlow(req, res, next, {
    intent: "link",
    linkingUserId: req.user.id,
  });
}

async function handleCognitoCallback(req, res) {
  if (!isCognitoConfigured()) {
    return res.status(503).json({
      error: "AWS Cognito authentication is not configured.",
    });
  }

  const oauthTx = req.session?.cognitoOAuth || null;
  if (req.session?.cognitoOAuth) {
    delete req.session.cognitoOAuth;
    await saveSession(req).catch(() => {});
  }

  if (req.query?.error) {
    const safeError = String(req.query.error).slice(0, 64);
    console.error("Cognito authorize error:", safeError);
    const errorCode =
      safeError === "access_denied" ? "access_denied" : "cognito_error";
    return res.redirect(buildClientRedirect({ authError: errorCode }));
  }

  const code = typeof req.query?.code === "string" ? req.query.code.trim() : "";
  const state =
    typeof req.query?.state === "string" ? req.query.state.trim() : "";

  const txValid =
    oauthTx &&
    typeof oauthTx.state === "string" &&
    typeof oauthTx.nonce === "string" &&
    typeof oauthTx.codeVerifier === "string" &&
    typeof oauthTx.createdAt === "number" &&
    Date.now() - oauthTx.createdAt <= OAUTH_TX_TTL_MS &&
    timingSafeEqualString(state, oauthTx.state);

  if (!code || !txValid) {
    return res.redirect(buildClientRedirect({ authError: "invalid_oauth_state" }));
  }

  try {
    const { idToken, accessToken } = await exchangeCodeForTokens({
      code,
      codeVerifier: oauthTx.codeVerifier,
    });

    const identity = await verifyCognitoTokens({
      idToken,
      accessToken,
      expectedNonce: oauthTx.nonce,
    });

    // Flow A: Authenticated local user explicitly linking Cognito sub
    if (oauthTx.intent === "link") {
      if (!oauthTx.linkingUserId || req.session?.userId !== oauthTx.linkingUserId) {
        return res.redirect(buildClientRedirect({ authError: "link_session_mismatch" }));
      }

      const targetUser = getUserRecordById(oauthTx.linkingUserId);
      if (
        !targetUser ||
        !identity.emailVerified ||
        !identity.email ||
        targetUser.email !== identity.email
      ) {
        return res.redirect(buildClientRedirect({ authError: "link_email_mismatch" }));
      }

      const linked = linkCognitoSub(targetUser.id, {
        cognitoSub: identity.sub,
        name: identity.name,
        avatar: identity.avatar,
        emailVerified: identity.emailVerified,
      });

      if (!linked.ok) {
        return res.redirect(buildClientRedirect({ authError: "account_conflict" }));
      }

      await establishSession(req, linked.user.id, "cognito");
      return res.redirect(buildClientRedirect({ auth: "linked" }));
    }

    // Flow B: Standard Cognito login (sub is the stable identity identifier)
    const existingBySub = getUserByCognitoSub(identity.sub);
    if (existingBySub) {
      const updated =
        updateCognitoUserProfile(identity.sub, identity) || existingBySub;
      await establishSession(req, updated.id, "cognito");
      return res.redirect(buildClientRedirect());
    }

    // Do NOT auto-link existing accounts solely by email.
    // Require explicit password-verified migration to preserve existing user.id and S3 ownership.
    const existingByEmail = identity.email
      ? getUserByEmail(identity.email)
      : null;

    if (existingByEmail) {
      req.session.pendingCognitoMigration = {
        sub: identity.sub,
        email: identity.email,
        emailVerified: identity.emailVerified,
        name: identity.name,
        avatar: identity.avatar,
        expiresAt: Date.now() + OAUTH_TX_TTL_MS,
      };
      await saveSession(req);
      return res.redirect(buildClientRedirect({ auth: "migration-required" }));
    }

    // Brand-new Cognito user: stable id === Cognito sub
    const newUser = {
      id: identity.sub,
      cognitoSub: identity.sub,
      authProvider: "cognito",
      name: identity.name,
      email: identity.email,
      emailVerified: identity.emailVerified,
      avatar: identity.avatar,
    };

    if (!addUser(newUser)) {
      return res.redirect(buildClientRedirect({ authError: "account_conflict" }));
    }

    await establishSession(req, newUser.id, "cognito");
    return res.redirect(buildClientRedirect());
  } catch (error) {
    console.error("Cognito callback error:", error.message);
    return res.redirect(buildClientRedirect({ authError: "cognito_verification_failed" }));
  }
}

router.post("/cognito/migrate", async (req, res) => {
  try {
    const pending = req.session?.pendingCognitoMigration;
    if (
      !pending ||
      typeof pending.expiresAt !== "number" ||
      pending.expiresAt <= Date.now()
    ) {
      if (req.session?.pendingCognitoMigration) {
        delete req.session.pendingCognitoMigration;
        await saveSession(req).catch(() => {});
      }
      return res.status(400).json({
        error: "No active Cognito migration challenge. Please sign in with Cognito again.",
      });
    }

    if (!pending.emailVerified || !pending.email) {
      return res.status(403).json({
        error: "Cognito email must be verified before migrating an existing account.",
      });
    }

    const password = req.body?.password;
    if (typeof password !== "string" || !password || password.length > 128) {
      return res.status(400).json({ error: "Existing account password is required" });
    }

    const existingUser = getUserByEmail(pending.email);
    if (!existingUser || !existingUser.passwordSalt || !existingUser.passwordHash) {
      return res.status(401).json({ error: "Account cannot be migrated with a password" });
    }

    const candidateHash = await hashPassword(password, existingUser.passwordSalt);
    if (!verifyPasswordHash(candidateHash, existingUser.passwordHash)) {
      return res.status(401).json({ error: "Existing account password is incorrect" });
    }

    const linked = linkCognitoSub(existingUser.id, {
      cognitoSub: pending.sub,
      name: pending.name,
      avatar: pending.avatar,
      emailVerified: pending.emailVerified,
    });

    if (!linked.ok) {
      return res.status(409).json({
        error: "This Cognito identity or account is already linked.",
      });
    }

    delete req.session.pendingCognitoMigration;
    return respondWithUser(req, res, linked.user, "cognito", { migrated: true });
  } catch (error) {
    console.error("Cognito migration error:", error.message);
    return res.status(500).json({ error: "Failed to complete account migration" });
  }
});

async function handleCognitoLogout(req, res, next) {
  try {
    await destroySession(req);
    res.clearCookie("connect.sid", getClearCookieOptions());

    if (isCognitoConfigured()) {
      return res.redirect(buildLogoutUrl());
    }
    const { clientUrl } = getCognitoConfig();
    return res.redirect(`${clientUrl}/`);
  } catch (error) {
    return next(error);
  }
}

router.get("/cognito/login", handleCognitoLogin);
router.get("/cognito/link", isAuthenticated, handleCognitoLink);
router.get("/cognito/callback", handleCognitoCallback);
router.get("/callback", handleCognitoCallback);
router.get("/cognito/logout", handleCognitoLogout);

router.post("/logout", async (req, res, next) => {
  try {
    const wasCognito = req.session?.authProvider === "cognito";
    await destroySession(req);
    res.clearCookie("connect.sid", getClearCookieOptions());

    return res.json({
      message: "Logged out successfully",
      cognitoLogoutUrl:
        wasCognito && isCognitoConfigured() ? buildLogoutUrl() : null,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
module.exports.handleCognitoCallback = handleCognitoCallback;
module.exports.handleCognitoLogin = handleCognitoLogin;
module.exports.handleCognitoLogout = handleCognitoLogout;
