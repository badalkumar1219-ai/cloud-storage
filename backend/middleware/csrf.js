// ============================================
// CSRF & Origin Protection Middleware
// ============================================
// Protects cross-site cookie sessions (e.g., Vercel -> Render)
// on state-changing HTTP methods using strict Origin/Referer
// and Sec-Fetch-Site validation, plus optional X-CSRF-Token checks.
// ============================================

const crypto = require("crypto");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function normalizeOrigin(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    return new URL(value.trim()).origin;
  } catch {
    return "";
  }
}

function getAllowedOrigins(req) {
  const origins = new Set();

  const rawList = [
    process.env.CLIENT_URL,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : []),
  ];

  for (const item of rawList) {
    const origin = normalizeOrigin(item);
    if (origin) origins.add(origin);
  }

  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:5173");
    origins.add("http://127.0.0.1:5173");
  }

  // Allow same-origin requests to the backend itself
  const host = req?.get?.("host");
  if (host) {
    const proto = req.protocol || "http";
    origins.add(`${proto}://${host}`);
  }

  return origins;
}

function timingSafeMatch(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const allowedOrigins = getAllowedOrigins(req);
  const originHeader = req.get("origin");
  const refererHeader = req.get("referer");
  const fetchSite = req.get("sec-fetch-site");

  if (originHeader) {
    const requestOrigin = normalizeOrigin(originHeader);
    if (!requestOrigin || !allowedOrigins.has(requestOrigin)) {
      return res.status(403).json({
        error: "CSRF validation failed: untrusted request origin",
      });
    }
  } else if (refererHeader) {
    const refererOrigin = normalizeOrigin(refererHeader);
    if (!refererOrigin || !allowedOrigins.has(refererOrigin)) {
      return res.status(403).json({
        error: "CSRF validation failed: untrusted referer",
      });
    }
  } else if (
    fetchSite === "cross-site" ||
    process.env.NODE_ENV === "production"
  ) {
    return res.status(403).json({
      error: "CSRF validation failed: missing origin header",
    });
  }

  // If a client sends X-CSRF-Token, verify it against the session token
  const sentToken = req.get("x-csrf-token");
  if (sentToken !== undefined) {
    const sessionToken = req.session?.csrfToken;
    if (!sessionToken || !timingSafeMatch(sentToken, sessionToken)) {
      return res.status(403).json({
        error: "CSRF validation failed: invalid CSRF token",
      });
    }
  }

  return next();
}

function ensureSessionCsrfToken(req) {
  if (!req.session) return null;
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("base64url");
  }
  return req.session.csrfToken;
}

module.exports = {
  csrfProtection,
  ensureSessionCsrfToken,
  getAllowedOrigins,
};
