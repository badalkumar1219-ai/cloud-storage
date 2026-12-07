// ============================================
// API Service – Centralized HTTP calls
// ============================================
// All backend requests go through this module.
// Uses relative /api in dev (Vite proxy) and VITE_API_URL
// in production (Vercel -> Render) with credentials: "include".
// ============================================

const API_BASE = import.meta.env.DEV
  ? "/api"
  : `${(
      import.meta.env.VITE_API_URL ||
      "https://cloud-storage-backend-qwk4.onrender.com"
    ).replace(/\/$/, "")}/api`;

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
let cachedCsrfToken = null;

export function clearCsrfToken() {
  cachedCsrfToken = null;
}

async function getCsrfToken() {
  if (cachedCsrfToken) return cachedCsrfToken;
  const response = await fetch(`${API_BASE}/auth/csrf-token`, {
    method: "GET",
    credentials: "include",
  });
  if (!response.ok) return null;
  const data = await response.json().catch(() => null);
  cachedCsrfToken = data?.csrfToken || null;
  return cachedCsrfToken;
}

export function getCognitoLoginUrl() {
  return `${API_BASE}/auth/cognito/login`;
}

export function getCognitoLinkUrl() {
  return `${API_BASE}/auth/cognito/link`;
}

export function getPublicShareLinkUrl(linkId) {
  if (API_BASE.startsWith("http")) {
    return `${API_BASE}/share/link/${linkId}`;
  }
  return `${window.location.origin}${API_BASE}/share/link/${linkId}`;
}

/**
 * Generic fetch wrapper with JSON handling, cross-site cookies, and CSRF token support.
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const method = (options.method || "GET").toUpperCase();

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  // Remove Content-Type for FormData (browser sets boundary automatically)
  if (options.body instanceof FormData) {
    delete headers["Content-Type"];
  }

  // Attach session-bound CSRF token on state-changing requests
  if (!SAFE_METHODS.has(method)) {
    const token = await getCsrfToken().catch(() => null);
    if (token) {
      headers["X-CSRF-Token"] = token;
    }
  }

  const config = {
    credentials: "include",
    ...options,
    method,
    headers,
  };

  let response = await fetch(url, config);

  // If CSRF token was rotated (e.g., after session regeneration), refresh once and retry
  if (response.status === 403 && !SAFE_METHODS.has(method) && !options._csrfRetried) {
    const errBody = await response.clone().json().catch(() => null);
    if (errBody?.error?.toLowerCase().includes("csrf")) {
      cachedCsrfToken = null;
      const freshToken = await getCsrfToken().catch(() => null);
      if (freshToken) {
        response = await fetch(url, {
          ...config,
          headers: { ...headers, "X-CSRF-Token": freshToken },
        });
      }
    }
  }

  if (!response.ok) {
    if (response.status === 401 && endpoint !== "/auth/me" && endpoint !== "/auth/login") {
      cachedCsrfToken = null;
      window.dispatchEvent(new CustomEvent("cloudbox:unauthorized"));
    }
    const error = await response.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || error.message || "Request failed");
  }

  return response.json();
}

// ─── Auth ─────────────────────────────────────────────

export function getMe() {
  return request("/auth/me");
}

export function register({ name, email, password }) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export function login({ email, password }) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function migrateCognitoAccount({ password }) {
  return request("/auth/cognito/migrate", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export function logout() {
  return request("/auth/logout", { method: "POST" });
}

// ─── Files ────────────────────────────────────────────

export function listFiles(section = "files", folder = "") {
  const params = new URLSearchParams({ section, folder });
  return request(`/files?${params}`);
}

export function uploadFiles(files, folder = "") {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  formData.append("folder", folder);

  return request("/files/upload", {
    method: "POST",
    body: formData,
  });
}

export function downloadFile(key) {
  return request(`/files/download?key=${encodeURIComponent(key)}`);
}

export function deleteFile(key) {
  return request(`/files?key=${encodeURIComponent(key)}`, {
    method: "DELETE",
  });
}

export function createFolder(name, parentFolder = "") {
  return request("/files/folder", {
    method: "POST",
    body: JSON.stringify({ name, parentFolder }),
  });
}

export function moveToTrash(key) {
  return request("/files/trash", {
    method: "POST",
    body: JSON.stringify({ key }),
  });
}

export function restoreFromTrash(key) {
  return request("/files/restore", {
    method: "POST",
    body: JSON.stringify({ key }),
  });
}

export function getStorageUsage() {
  return request("/files/storage");
}

// ─── Sharing ──────────────────────────────────────────

export function shareFile({ fileKey, fileName, fileSize, recipientEmail, permission }) {
  return request("/share", {
    method: "POST",
    body: JSON.stringify({ fileKey, fileName, fileSize, recipientEmail, permission }),
  });
}

export function getSharedWithMe() {
  return request("/share/shared-with-me");
}

export function getMyShares() {
  return request("/share/my-shares");
}

export function getFileShares(fileKey) {
  return request(`/share/file-shares?fileKey=${encodeURIComponent(fileKey)}`);
}

export function removeShare(shareId) {
  return request(`/share/${shareId}`, { method: "DELETE" });
}

export function createShareLink({ fileKey, fileName, fileSize, permission }) {
  return request("/share/link", {
    method: "POST",
    body: JSON.stringify({ fileKey, fileName, fileSize, permission }),
  });
}

export function deleteShareLink(linkId) {
  return request(`/share/link/${linkId}`, { method: "DELETE" });
}

export function downloadSharedFile(shareId) {
  return request(`/share/download/${shareId}`);
}

// ─── Health ───────────────────────────────────────────

export function healthCheck() {
  return request("/health");
}
