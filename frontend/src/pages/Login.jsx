import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  CloudLogoIcon,
  ShieldLockIcon,
  LinkIcon,
  FolderIcon,
  EyeIcon,
  EyeOffIcon,
  AlertIcon,
  CheckIcon,
} from "../components/Icons";
import "./Login.css";

function Login() {
  const { login, register } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (isRegistering) {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(registerMode) {
    setIsRegistering(registerMode);
    setError("");
  }

  return (
    <div className="login-page">
      <div className="login-shell">
        {/* Left Hero Brand Panel */}
        <section className="login-hero" aria-label="CloudBox highlights">
          <div className="login-hero-glow" aria-hidden="true" />
          <div className="login-brand">
            <div className="login-brand-badge">
              <CloudLogoIcon size={26} />
            </div>
            <span className="login-brand-name">CloudBox</span>
            <span className="login-brand-pill">v2.0</span>
          </div>

          <h1 className="login-hero-title">
            Your team&apos;s files, organized and encrypted in one workspace.
          </h1>
          <p className="login-hero-copy">
            Upload, organize folders, share with granular permissions, and recover
            deleted items cleanly on AWS S3.
          </p>

          <div className="login-feature-cards">
            <div className="login-feature-card">
              <div className="login-feature-icon indigo">
                <ShieldLockIcon size={18} />
              </div>
              <div>
                <h3>Private S3 Vault</h3>
                <p>Presigned 15-minute URLs keep buckets blocked from public access.</p>
              </div>
            </div>

            <div className="login-feature-card">
              <div className="login-feature-icon emerald">
                <LinkIcon size={18} />
              </div>
              <div>
                <h3>Controlled Sharing</h3>
                <p>Share directly by email or instant link with view-only or download rights.</p>
              </div>
            </div>

            <div className="login-feature-card">
              <div className="login-feature-icon sky">
                <FolderIcon size={18} filled />
              </div>
              <div>
                <h3>Instant Workspace</h3>
                <p>Nested folders, live search, trash recovery, and storage analytics.</p>
              </div>
            </div>
          </div>

          <div className="login-hero-trust">
            <span>
              <CheckIcon size={14} /> Salted scrypt auth
            </span>
            <span>
              <CheckIcon size={14} /> HTTP-only sessions
            </span>
            <span>
              <CheckIcon size={14} /> 15 GB workspace quota
            </span>
          </div>
        </section>

        {/* Right Authentication Card */}
        <section className="login-panel">
          <div className="login-card">
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={!isRegistering}
                className={`auth-tab ${!isRegistering ? "active" : ""}`}
                onClick={() => switchMode(false)}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegistering}
                className={`auth-tab ${isRegistering ? "active" : ""}`}
                onClick={() => switchMode(true)}
              >
                Create account
              </button>
            </div>

            <div className="auth-header">
              <h2 className="auth-title">
                {isRegistering ? "Create your workspace" : "Welcome back"}
              </h2>
              <p className="auth-subtitle">
                {isRegistering
                  ? "Get started with your personal CloudBox drive."
                  : "Sign in to access your files, folders, and shared links."}
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {isRegistering && (
                <label className="auth-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    placeholder="Alex Morgan"
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </label>
              )}

              <label className="auth-field">
                <span>Email address</span>
                <input
                  type="email"
                  placeholder="you@company.com"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-password-wrap">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder={isRegistering ? "At least 8 characters" : "Enter your password"}
                    autoComplete={isRegistering ? "new-password" : "current-password"}
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                </div>
                {isRegistering && (
                  <span className="auth-field-hint">
                    Use at least 8 characters with letters and numbers.
                  </span>
                )}
              </label>

              {error && (
                <div className="auth-error" role="alert">
                  <AlertIcon size={16} />
                  <span>{error}</span>
                </div>
              )}

              <button className="auth-submit" type="submit" disabled={submitting}>
                {submitting ? (
                  <span className="auth-submit-loading">
                    <span className="btn-spinner" aria-hidden="true" />
                    Please wait…
                  </span>
                ) : isRegistering ? (
                  "Create account"
                ) : (
                  "Sign in to CloudBox"
                )}
              </button>
            </form>

            <p className="login-footer">
              Protected by AWS S3 presigned access and encrypted session cookies.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Login;
