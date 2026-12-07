// ============================================
// App.jsx – Main CloudBox Application
// ============================================

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "./context/AuthContext";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import FileTable from "./components/FileTable";
import DashboardOverview from "./components/DashboardOverview";
import UploadArea from "./components/UploadArea";
import NewFolderModal from "./components/NewFolderModal";
import ShareModal from "./components/ShareModal";
import { ToastContainer } from "./components/Toast";
import Login from "./pages/Login";
import {
  CloudLogoIcon,
  FolderIcon,
  ChevronRightIcon,
  ShieldLockIcon,
  ClockIcon,
  GridViewIcon,
  ListViewIcon,
} from "./components/Icons";
import {
  listFiles,
  uploadFiles,
  downloadFile,
  moveToTrash,
  deleteFile,
  restoreFromTrash,
  createFolder,
  getStorageUsage,
  getSharedWithMe,
  downloadSharedFile,
} from "./services/api";
import "./App.css";

function App() {
  const {
    user,
    loading: authLoading,
    demoMode,
    canUpload,
    authNotice,
    clearAuthNotice,
  } = useAuth();

  // ─── State ──────────────────────────────────────────
  const [activeNav, setActiveNav] = useState("my-files");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("list");
  const [sortBy, setSortBy] = useState("name");

  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [currentFolder, setCurrentFolder] = useState("");

  // Share state
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [fileToShare, setFileToShare] = useState(null);

  const [storageUsed, setStorageUsed] = useState(0);
  const [storageLimit, setStorageLimit] = useState(16106127360); // 15 GB

  const [toasts, setToasts] = useState([]);

  // ─── Helpers ────────────────────────────────────────
  function addToast(message, type = "info") {
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }

  useEffect(() => {
    if (user && authNotice) {
      addToast(authNotice.message, authNotice.type || "info");
      clearAuthNotice?.();
    }
  }, [user, authNotice, clearAuthNotice]);

  // ─── Load files when nav or folder changes ─────────
  const loadFiles = useCallback(async () => {
    setFilesLoading(true);
    try {
      if (activeNav === "shared") {
        const data = await getSharedWithMe();
        setFiles(data.files || []);
      } else {
        const section = activeNav === "trash" ? "trash" : "files";
        const data = await listFiles(section, currentFolder);
        setFiles(data.files || []);
      }
    } catch (err) {
      console.error("Failed to load files:", err);
      addToast("Failed to load files: " + err.message, "error");
    } finally {
      setFilesLoading(false);
    }
  }, [activeNav, currentFolder]);

  useEffect(() => {
    if (user) {
      loadFiles();
    }
  }, [user, loadFiles]);

  // ─── Load storage usage ────────────────────────────
  const loadStorage = useCallback(async () => {
    try {
      const data = await getStorageUsage();
      setStorageUsed(data.used);
      setStorageLimit(data.limit);
    } catch (err) {
      console.error("Failed to load storage:", err);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadStorage();
    }
  }, [user, loadStorage]);

  // ─── Page titles ───────────────────────────────────
  const pageTitles = {
    "my-files": "My Files",
    shared: "Shared with Me",
    recent: "Recent Activity",
    trash: "Trash",
  };

  const pageSubtitles = {
    "my-files": "All your files, folders, and shared assets in one vault",
    shared: "Files teammates and collaborators have shared with you",
    recent: "Your most recently modified files sorted by time",
    trash: "Items moved to trash — restore or remove permanently",
  };

  // ─── File actions ──────────────────────────────────

  async function handleUpload(selectedFiles) {
    if (!canUpload) {
      addToast("File uploads are restricted to the authorized account", "warning");
      return;
    }
    if (demoMode) {
      addToast("Configure AWS S3 credentials to enable uploads", "warning");
      return;
    }
    setUploading(true);
    try {
      const result = await uploadFiles(selectedFiles, currentFolder);
      addToast(result.message, "success");
      loadFiles();
      loadStorage();
    } catch (err) {
      addToast("Upload failed: " + err.message, "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(file) {
    if (activeNav === "shared" && file.shareId) {
      if (demoMode) {
        addToast("Configure AWS S3 credentials to enable downloads", "warning");
        return;
      }
      try {
        const data = await downloadSharedFile(file.shareId);
        window.open(data.url, "_blank");
      } catch (err) {
        addToast("Download failed: " + err.message, "error");
      }
      return;
    }

    if (demoMode) {
      addToast("Configure AWS S3 credentials to enable downloads", "warning");
      return;
    }
    try {
      const data = await downloadFile(file.key);
      window.open(data.url, "_blank");
    } catch (err) {
      addToast("Download failed: " + err.message, "error");
    }
  }

  async function handleMoveToTrash(file) {
    if (demoMode) {
      addToast("Configure AWS S3 credentials to enable trash", "warning");
      return;
    }
    try {
      await moveToTrash(file.key);
      addToast(`"${file.name}" moved to trash`, "success");
      loadFiles();
    } catch (err) {
      addToast("Failed to move to trash: " + err.message, "error");
    }
  }

  async function handleDelete(file) {
    if (demoMode) {
      addToast("Configure AWS S3 credentials to enable deletion", "warning");
      return;
    }
    if (!window.confirm(`Permanently delete "${file.name}"? This cannot be undone.`)) {
      return;
    }
    try {
      await deleteFile(file.key);
      addToast(`"${file.name}" deleted permanently`, "success");
      loadFiles();
      loadStorage();
    } catch (err) {
      addToast("Delete failed: " + err.message, "error");
    }
  }

  async function handleRestore(file) {
    if (demoMode) {
      addToast("Configure AWS S3 credentials to enable restore", "warning");
      return;
    }
    try {
      await restoreFromTrash(file.key);
      addToast(`"${file.name}" restored`, "success");
      loadFiles();
    } catch (err) {
      addToast("Restore failed: " + err.message, "error");
    }
  }

  async function handleCreateFolder(name) {
    if (demoMode) {
      addToast("Configure AWS S3 credentials to create folders", "warning");
      return;
    }
    try {
      await createFolder(name, currentFolder);
      addToast(`Folder "${name}" created`, "success");
      loadFiles();
    } catch (err) {
      addToast("Failed to create folder: " + err.message, "error");
      throw err;
    }
  }

  function handleFolderOpen(file) {
    const prefix = demoMode ? "demo-user/files/" : `${user.id}/files/`;
    const folderPath = file.key?.startsWith(prefix)
      ? file.key.slice(prefix.length)
      : `${currentFolder}${file.name}/`;
    setCurrentFolder(folderPath);
  }

  function handleSidebarUploadClick() {
    if (activeNav !== "my-files") {
      setActiveNav("my-files");
      setCurrentFolder("");
      setSidebarOpen(false);
      setTimeout(() => document.querySelector(".upload-area")?.click(), 0);
      return;
    }
    setSidebarOpen(false);
    document.querySelector(".upload-area")?.click();
  }

  function handleNavChange(nav) {
    setActiveNav(nav);
    setCurrentFolder("");
    setSidebarOpen(false);
  }

  function handleShare(file) {
    setFileToShare(file);
    setShareModalOpen(true);
  }

  // ─── Search filtering & sorting ────────────────────
  const filteredFiles = searchQuery
    ? files.filter((f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : files;

  const sortedFiles = [...filteredFiles].sort((a, b) => {
    if (activeNav === "recent" || sortBy === "modified") {
      return (
        new Date(b.lastModified || 0).getTime() -
        new Date(a.lastModified || 0).getTime()
      );
    }
    if (a.isFolder && !b.isFolder) return -1;
    if (!a.isFolder && b.isFolder) return 1;
    if (sortBy === "size") {
      return (b.size || 0) - (a.size || 0);
    }
    return a.name.localeCompare(b.name);
  });

  // ─── Auth loading state ────────────────────────────
  if (authLoading) {
    return (
      <div className="app-loading">
        <div className="app-loading-badge">
          <CloudLogoIcon size={32} />
        </div>
        <p>Loading your CloudBox workspace…</p>
      </div>
    );
  }

  // ─── Not authenticated → show login ────────────────
  if (!user) {
    return <Login />;
  }

  // ─── Breadcrumb ────────────────────────────────────
  const breadcrumbs = currentFolder
    ? currentFolder.split("/").filter(Boolean)
    : [];

  // ─── Render dashboard ──────────────────────────────
  return (
    <div className={`app-layout ${sidebarOpen ? "sidebar-open" : ""}`}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        activeNav={activeNav}
        onNavChange={handleNavChange}
        onUploadClick={handleSidebarUploadClick}
        onNewFolderClick={() => setFolderModalOpen(true)}
        storageUsed={storageUsed}
        storageLimit={storageLimit}
      />

      {/* Main content */}
      <main className="main-content">
        <Header
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <div className="content-area">
          {/* Page Header & Toolbar */}
          <div className="page-header">
            <div className="page-header-main">
              <div className="page-title-row">
                <h1 className="page-title">{pageTitles[activeNav]}</h1>
                <span className="page-count-pill">
                  {sortedFiles.length} {sortedFiles.length === 1 ? "item" : "items"}
                </span>
              </div>
              <p className="page-subtitle">{pageSubtitles[activeNav]}</p>

              {/* Breadcrumbs */}
              {breadcrumbs.length > 0 && (
                <nav className="breadcrumbs" aria-label="Folder breadcrumbs">
                  <button
                    type="button"
                    className="breadcrumb-btn"
                    onClick={() => setCurrentFolder("")}
                  >
                    <FolderIcon size={14} filled />
                    <span>Root</span>
                  </button>
                  {breadcrumbs.map((crumb, index) => (
                    <span key={index} className="breadcrumb-item">
                      <span className="breadcrumb-sep">
                        <ChevronRightIcon size={13} />
                      </span>
                      <button
                        type="button"
                        className="breadcrumb-btn"
                        onClick={() =>
                          setCurrentFolder(
                            breadcrumbs.slice(0, index + 1).join("/") + "/"
                          )
                        }
                      >
                        {crumb}
                      </button>
                    </span>
                  ))}
                </nav>
              )}
            </div>

            <div className="page-toolbar">
              {activeNav !== "recent" && (
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort files"
                >
                  <option value="name">Sort: Name</option>
                  <option value="modified">Sort: Newest</option>
                  <option value="size">Sort: Size</option>
                </select>
              )}

              <div className="view-switcher" role="group" aria-label="View mode">
                <button
                  type="button"
                  className={`view-switch-btn ${viewMode === "list" ? "active" : ""}`}
                  onClick={() => setViewMode("list")}
                  title="List view"
                  aria-label="List view"
                >
                  <ListViewIcon size={16} />
                </button>
                <button
                  type="button"
                  className={`view-switch-btn ${viewMode === "grid" ? "active" : ""}`}
                  onClick={() => setViewMode("grid")}
                  title="Grid view"
                  aria-label="Grid view"
                >
                  <GridViewIcon size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Upload area (only on My Files) */}
          {activeNav === "my-files" && canUpload && (
            <UploadArea onFilesSelected={handleUpload} uploading={uploading} />
          )}

          {activeNav === "my-files" && !demoMode && !canUpload && (
            <div className="feature-notice">
              <div className="feature-notice-icon">
                <ShieldLockIcon size={18} />
              </div>
              <div>
                <strong>Uploads are restricted</strong>
                <p>
                  This account can view and share files, while uploads are restricted
                  to the authorized workspace owner.
                </p>
              </div>
            </div>
          )}

          {activeNav === "my-files" && (
            <DashboardOverview
              files={files}
              storageUsed={storageUsed}
              storageLimit={storageLimit}
              onViewRecent={() => handleNavChange("recent")}
            />
          )}

          {/* Recent files notice */}
          {activeNav === "recent" && (
            <div className="feature-notice">
              <div className="feature-notice-icon">
                <ClockIcon size={18} />
              </div>
              <div>
                <strong>Recent Activity</strong>
                <p>
                  Showing your most recently modified files sorted chronologically.
                </p>
              </div>
            </div>
          )}

          {/* File table / grid */}
          <FileTable
            files={sortedFiles}
            loading={filesLoading}
            viewMode={viewMode}
            onFolderOpen={handleFolderOpen}
            onDownload={handleDownload}
            onMoveToTrash={handleMoveToTrash}
            onDelete={handleDelete}
            onRestore={handleRestore}
            onShare={handleShare}
            activeNav={activeNav}
          />
        </div>
      </main>

      {/* New Folder Modal */}
      <NewFolderModal
        isOpen={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        onSubmit={handleCreateFolder}
      />

      {/* Share Modal */}
      <ShareModal
        isOpen={shareModalOpen}
        file={fileToShare}
        onClose={() => {
          setShareModalOpen(false);
          setFileToShare(null);
        }}
        onToast={addToast}
      />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} setToasts={setToasts} />
    </div>
  );
}

export default App;
