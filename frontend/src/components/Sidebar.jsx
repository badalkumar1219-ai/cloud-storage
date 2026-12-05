// ============================================
// Sidebar – Dark Slate Workspace Navigation
// ============================================

import { useAuth } from "../context/AuthContext";
import { formatFileSize } from "../utils/format";
import {
  CloudLogoIcon,
  UploadIcon,
  FolderPlusIcon,
  FolderIcon,
  UsersIcon,
  ClockIcon,
  TrashIcon,
  HardDriveIcon,
} from "./Icons";
import "./Sidebar.css";

function Sidebar({
  activeNav,
  onNavChange,
  onUploadClick,
  onNewFolderClick,
  storageUsed,
  storageLimit,
}) {
  const { demoMode, canUpload } = useAuth();

  const navItems = [
    { id: "my-files", label: "My Files", Icon: FolderIcon },
    { id: "shared", label: "Shared with Me", Icon: UsersIcon },
    { id: "recent", label: "Recent", Icon: ClockIcon },
    { id: "trash", label: "Trash", Icon: TrashIcon },
  ];

  const usedPercent =
    storageLimit > 0 ? Math.min(Math.round((storageUsed / storageLimit) * 100), 100) : 0;

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-badge">
          <CloudLogoIcon size={22} />
        </div>
        <div className="logo-meta">
          <span className="logo-text">CloudBox</span>
          <span className="logo-sub">Cloud Workspace</span>
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="sidebar-actions">
        {canUpload && (
          <button className="btn btn-upload" onClick={onUploadClick}>
            <UploadIcon size={17} />
            <span>Upload Files</span>
          </button>
        )}
        <button className="btn btn-folder" onClick={onNewFolderClick}>
          <FolderPlusIcon size={17} />
          <span>New Folder</span>
        </button>
      </div>

      {/* Navigation */}
      <div className="sidebar-section-label">Workspace</div>
      <nav className="sidebar-nav" aria-label="Primary navigation">
        {navItems.map((item) => {
          const NavIcon = item.Icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => onNavChange(item.id)}
            >
              <span className="nav-icon">
                <NavIcon size={18} />
              </span>
              <span className="nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Storage Indicator */}
      <div className="storage-indicator">
        <div className="storage-top">
          <span className="storage-title">
            <HardDriveIcon size={15} />
            Storage
          </span>
          <span className="storage-pct">{usedPercent}%</span>
        </div>

        <div className="storage-bar">
          <div
            className="storage-fill"
            style={{ width: `${Math.max(usedPercent, usedPercent > 0 ? 3 : 0)}%` }}
          />
        </div>

        <div className="storage-caption">
          <span>{formatFileSize(storageUsed)} used</span>
          <span>{formatFileSize(storageLimit)}</span>
        </div>

        {demoMode && (
          <p className="storage-note">Demo mode — no real S3 storage used</p>
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
