// ============================================
// AuthContext – Global authentication state
// ============================================
// Integrates local email/password auth and AWS Cognito
// backend session flows via /api/auth/me.
// ============================================

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  clearCsrfToken,
  getCognitoLinkUrl,
  getCognitoLoginUrl,
  getMe,
  login as apiLogin,
  logout as apiLogout,
  migrateCognitoAccount as apiMigrateCognito,
  register as apiRegister,
} from "../services/api";

const AuthContext = createContext(null);

const AUTH_ERROR_MESSAGES = {
  access_denied: "Cognito sign-in was cancelled before completion.",
  invalid_oauth_state:
    "Your sign-in session expired or could not be verified. Please try again.",
  cognito_error: "AWS Cognito returned an authentication error. Please try again.",
  cognito_verification_failed:
    "We could not verify your Cognito sign-in tokens. Please try again.",
  link_session_mismatch:
    "Your local session changed while linking Cognito. Please try again.",
  link_email_mismatch:
    "Your verified Cognito email must match your signed-in CloudBox account email.",
  account_conflict:
    "This Cognito account is already linked to a different CloudBox workspace.",
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [canUpload, setCanUpload] = useState(false);
  const [cognitoEnabled, setCognitoEnabled] = useState(false);
  const [authProvider, setAuthProvider] = useState(null);
  const [migrationPending, setMigrationPending] = useState(false);
  const [authNotice, setAuthNotice] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyAuthData = useCallback((data) => {
    setUser(data.user || null);
    setDemoMode(Boolean(data.demoMode));
    setCanUpload(data.canUpload === true);
    setCognitoEnabled(Boolean(data.cognitoEnabled));
    setAuthProvider(data.authProvider || null);
    setMigrationPending(Boolean(data.migrationPending));
  }, []);

  const refreshAuth = useCallback(async () => {
    const data = await getMe();
    applyAuthData(data);
    return data;
  }, [applyAuthData]);

  // Check authentication state and consume Cognito redirect query parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authFlag = params.get("auth");
    const authErrorCode = params.get("authError");

    if (authFlag || authErrorCode) {
      if (authErrorCode) {
        setAuthNotice({
          type: "error",
          message:
            AUTH_ERROR_MESSAGES[authErrorCode] ||
            "Authentication could not be completed. Please try again.",
        });
      } else if (authFlag === "linked") {
        setAuthNotice({
          type: "success",
          message: "Your AWS Cognito login is now linked to your CloudBox account.",
        });
      }

      params.delete("auth");
      params.delete("authError");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${
        nextSearch ? `?${nextSearch}` : ""
      }${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }

    async function checkAuth() {
      try {
        await refreshAuth();
      } catch (err) {
        console.error("Auth check failed:", err);
        setUser(null);
        setCanUpload(false);
        setAuthProvider(null);
        setMigrationPending(false);
      } finally {
        setLoading(false);
      }
    }
    checkAuth();
  }, [refreshAuth]);

  // Reset auth state if an API call receives 401
  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      setCanUpload(false);
      setAuthProvider(null);
      setAuthNotice({
        type: "error",
        message: "Your session expired. Please sign in again.",
      });
    }
    window.addEventListener("cloudbox:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("cloudbox:unauthorized", handleUnauthorized);
  }, []);

  function startCognitoLogin() {
    window.location.assign(getCognitoLoginUrl());
  }

  function startCognitoLink() {
    window.location.assign(getCognitoLinkUrl());
  }

  async function handleMigrateCognito(password) {
    clearCsrfToken();
    const data = await apiMigrateCognito({ password });
    setUser(data.user);
    setDemoMode(Boolean(data.demoMode));
    setCanUpload(data.canUpload === true);
    setAuthProvider("cognito");
    setMigrationPending(false);
    setAuthNotice({
      type: "success",
      message: "Account migrated! Your existing files and shares are preserved.",
    });
    return data;
  }

  async function handleLogout() {
    let cognitoLogoutUrl = null;
    try {
      const data = await apiLogout();
      cognitoLogoutUrl = data?.cognitoLogoutUrl || null;
    } catch (err) {
      console.error("Logout error:", err);
    }
    clearCsrfToken();
    setUser(null);
    setCanUpload(false);
    setAuthProvider(null);
    setMigrationPending(false);

    if (cognitoLogoutUrl) {
      window.location.assign(cognitoLogoutUrl);
    }
  }

  async function handleLogin(credentials) {
    clearCsrfToken();
    const data = await apiLogin(credentials);
    setUser(data.user);
    setDemoMode(Boolean(data.demoMode));
    setCanUpload(data.canUpload === true);
    setAuthProvider("local");
    setMigrationPending(false);
    setAuthNotice(null);
  }

  async function handleRegister(account) {
    clearCsrfToken();
    const data = await apiRegister(account);
    setUser(data.user);
    setDemoMode(Boolean(data.demoMode));
    setCanUpload(data.canUpload === true);
    setAuthProvider("local");
    setMigrationPending(false);
    setAuthNotice(null);
  }

  const value = {
    user,
    demoMode,
    canUpload,
    cognitoEnabled,
    authProvider,
    migrationPending,
    authNotice,
    clearAuthNotice: () => setAuthNotice(null),
    loading,
    login: handleLogin,
    register: handleRegister,
    loginWithCognito: startCognitoLogin,
    linkCognito: startCognitoLink,
    migrateCognitoAccount: handleMigrateCognito,
    refreshAuth,
    logout: handleLogout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook to access auth state in any component.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
}
