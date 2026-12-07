// ============================================
// Session Cookie Configuration Helper
// ============================================
// Shared between express-session initialization and
// res.clearCookie() so cross-site cookie attributes
// (Vercel -> Render) always match.
// ============================================

function isProductionEnv() {
  return process.env.NODE_ENV === "production" || process.env.RENDER === "true";
}

function getSessionCookieOptions() {
  const isProd = isProductionEnv();
  return {
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
  };
}

function getClearCookieOptions() {
  const { httpOnly, sameSite, secure, path } = getSessionCookieOptions();
  return { httpOnly, sameSite, secure, path };
}

module.exports = {
  getClearCookieOptions,
  getSessionCookieOptions,
  isProductionEnv,
};
