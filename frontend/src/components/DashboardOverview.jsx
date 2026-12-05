// ============================================
// DashboardOverview – 3-Card Bento Analytics
// ============================================

import { formatDate, formatFileSize } from "../utils/format";
import { HardDriveIcon, FolderIcon, ClockIcon, ChevronRightIcon } from "./Icons";
import FileBadge from "./FileBadge";
import "./DashboardOverview.css";

function DashboardOverview({
  files,
  storageUsed,
  storageLimit,
  onViewRecent,
}) {
  const usedPercent =
    storageLimit > 0 ? Math.min((storageUsed / storageLimit) * 100, 100) : 0;
  const availableBytes = Math.max(storageLimit - storageUsed, 0);

  const folderCount = files.filter((file) => file.isFolder).length;
  const fileCount = files.filter((file) => !file.isFolder).length;

  const recentFiles = [...files]
    .filter((file) => !file.isFolder)
    .sort(
      (a, b) =>
        new Date(b.lastModified || 0).getTime() -
        new Date(a.lastModified || 0).getTime()
    )
    .slice(0, 3);

  return (
    <section className="dashboard-overview" aria-label="Workspace overview">
      {/* Storage Space Card */}
      <article className="overview-card storage-summary">
        <div className="overview-card-heading">
          <div className="overview-icon indigo">
            <HardDriveIcon size={18} />
          </div>
          <div>
            <h2>Storage Quota</h2>
            <p>CloudBox S3 capacity</p>
          </div>
          <span className="overview-pill">{Math.round(usedPercent)}% used</span>
        </div>

        <div className="storage-summary-total">
          <strong>{formatFileSize(storageUsed)}</strong>
          <span>of {formatFileSize(storageLimit)}</span>
        </div>

        <div
          className="overview-progress"
          role="progressbar"
          aria-label="Storage used"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={Math.round(usedPercent)}
        >
          <span style={{ width: `${Math.max(usedPercent, usedPercent > 0 ? 3 : 0)}%` }} />
        </div>

        <p className="storage-summary-note">
          {availableBytes > 0
            ? `${formatFileSize(availableBytes)} available in your vault`
            : "Storage limit reached"}
        </p>
      </article>

      {/* Library Snapshot Card */}
      <article className="overview-card library-snapshot">
        <div className="overview-card-heading">
          <div className="overview-icon sky">
            <FolderIcon size={18} filled />
          </div>
          <div>
            <h2>Library Snapshot</h2>
            <p>Current folder contents</p>
          </div>
        </div>

        <div className="snapshot-metrics">
          <div className="snapshot-metric">
            <span className="snapshot-value">{fileCount}</span>
            <span className="snapshot-label">
              {fileCount === 1 ? "File" : "Files"}
            </span>
          </div>
          <div className="snapshot-divider" aria-hidden="true" />
          <div className="snapshot-metric">
            <span className="snapshot-value">{folderCount}</span>
            <span className="snapshot-label">
              {folderCount === 1 ? "Folder" : "Folders"}
            </span>
          </div>
        </div>

        <p className="snapshot-foot">
          Organized with instant search, folder nesting, and link sharing.
        </p>
      </article>

      {/* Recent Activity Card */}
      <article className="overview-card recent-activity">
        <div className="recent-activity-heading">
          <div className="overview-card-heading">
            <div className="overview-icon emerald">
              <ClockIcon size={18} />
            </div>
            <div>
              <h2>Recent Activity</h2>
              <p>Latest modified files</p>
            </div>
          </div>
          <button type="button" className="view-all-btn" onClick={onViewRecent}>
            <span>View all</span>
            <ChevronRightIcon size={14} />
          </button>
        </div>

        {recentFiles.length > 0 ? (
          <ul className="recent-activity-list">
            {recentFiles.map((file) => (
              <li key={file.id}>
                <FileBadge file={file} size="sm" />
                <div className="recent-file-details">
                  <span className="recent-file-name" title={file.name}>
                    {file.name}
                  </span>
                  <span className="recent-file-meta">
                    {formatDate(file.lastModified)} · {formatFileSize(file.size)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="recent-activity-empty">
            No files in this location yet.
          </p>
        )}
      </article>
    </section>
  );
}

export default DashboardOverview;
