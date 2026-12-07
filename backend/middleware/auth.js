const { getUserRecordById, toPublicUser } = require("../config/userStore");

function isAuthenticated(req, res, next) {
  const record = req.session?.userId
    ? getUserRecordById(req.session.userId)
    : null;
  if (!record) {
    return res.status(401).json({ error: "Not authenticated. Please sign in." });
  }
  req.user = toPublicUser(record);
  req.userEmailVerified = record.emailVerified !== false;
  return next();
}

function isAuthorizedUploader(user, emailVerified = true) {
  if (!emailVerified) return false;
  const authorizedEmail = process.env.UPLOAD_AUTHORIZED_EMAIL?.trim().toLowerCase();
  const userEmail = user?.email?.trim().toLowerCase();

  return Boolean(authorizedEmail && userEmail && userEmail === authorizedEmail);
}

function requireAuthorizedUploader(req, res, next) {
  if (!isAuthorizedUploader(req.user, req.userEmailVerified !== false)) {
    return res.status(403).json({
      error: "File uploads are restricted to the authorized account.",
    });
  }

  return next();
}

module.exports = {
  isAuthenticated,
  isAuthorizedUploader,
  requireAuthorizedUploader,
};
