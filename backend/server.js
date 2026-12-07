// ============================================
// CloudBox – Express Backend Server (Complete)
// ============================================
// Features:
//   • AWS Cognito (Authorization Code + PKCE) & email/password auth
//   • AWS S3 file storage
//   • Demo mode when credentials are not set
//   • File sharing (by email and link)
//   • Cross-site session cookies & CSRF protection
//   • Health check endpoint
// ============================================

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const session = require("express-session");
const { isS3Configured } = require("./config/s3");
const { isCognitoConfigured } = require("./config/cognito");
const {
  getSessionCookieOptions,
  isProductionEnv,
} = require("./config/session");
const { csrfProtection, getAllowedOrigins } = require("./middleware/csrf");

// Import routes
const authRoutes = require("./routes/auth");
const {
  handleCognitoCallback,
  handleCognitoLogin,
  handleCognitoLogout,
} = authRoutes;
const fileRoutes = require("./routes/files");
const shareRoutes = require("./routes/share");

const app = express();
const PORT = process.env.PORT || 5000;
const sessionSecret = process.env.SESSION_SECRET;
const isProd = isProductionEnv();

if (isProd && !sessionSecret) {
  throw new Error("SESSION_SECRET must be configured in production");
}

if (isProd) {
  app.set("trust proxy", 1);
}

app.get("/", (_req, res) => {
  res.send("Backend is running successfully!");
});

// --------------- Middleware ---------------

// CORS – allow configured frontend origins (e.g., Vercel & localhost)
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser / top-level requests with no Origin header
      if (!origin) return callback(null, true);
      const allowed = getAllowedOrigins();
      if (allowed.has(origin)) {
        return callback(null, true);
      }
      const err = new Error("Not allowed by CORS");
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  })
);

// Parse JSON and URL-encoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session management (stores login state)
// NOTE: MemoryStore is fine for development.
//       Use Redis or a database store in production for multi-instance deployments.
app.use(
  session({
    secret: sessionSecret || "cloudbox-dev-secret-change-me",
    resave: false,
    saveUninitialized: false,
    proxy: isProd,
    cookie: getSessionCookieOptions(),
  })
);

// CSRF Origin/Referer/Sec-Fetch-Site validation for state-changing API requests
app.use("/api", csrfProtection);

// --------------- Routes ---------------

// Health check (always available)
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    message: "CloudBox API is running",
    timestamp: new Date().toISOString(),
    demoMode: !isS3Configured,
    cognitoEnabled: isCognitoConfigured(),
  });
});

// Root Cognito OAuth endpoints (matching AWS Cognito callback URL /auth/callback)
app.get("/auth/login", handleCognitoLogin);
app.get("/auth/callback", handleCognitoCallback);
app.get("/auth/logout", handleCognitoLogout);

// Authentication routes
app.use("/api/auth", authRoutes);

// File management routes
app.use("/api/files", fileRoutes);

// Sharing routes
app.use("/api/share", shareRoutes);

// --------------- Error handling ---------------

app.use((err, _req, res, _next) => {
  console.error("Server error:", err.message || err);
  if (err.name === "MulterError") {
    return res.status(400).json({ error: err.message || "File upload error" });
  }
  const status = Number.isInteger(err.status) ? err.status : 500;
  res.status(status).json({
    error: status >= 500 ? "Internal server error" : err.message || "Request failed",
  });
});

// --------------- Start server ---------------

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n☁️  CloudBox API listening on http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/api/health\n`);
  });
}

module.exports = app;
