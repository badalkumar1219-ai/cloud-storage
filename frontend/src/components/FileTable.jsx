// ============================================
// FileTable – List & Grid File Explorer
// ============================================

import { formatFileSize, formatDate, getFileType } from "../utils/format";
import { useAuth } from "../context/AuthContext";
import FileBadge from "./FileBadge";
import {
  ShareIcon,
  DownloadIcon,
  TrashIcon,
  RestoreIcon,
  EyeIcon,
  FolderIcon,
  AlertIcon,
} from "./Icons";
import "./FileTable.css";

function FileTable({
  files,
  loading,
  viewMode = "list",
  onFolderOpen,
  onDownload,
  onMoveToTrash,
  onDelete,
  onRestore,
  onShare,
  activeNav,
}) {
  const { demoMode } = useAuth();

  if (loading) {
    return (
      <div className="file-table-wrapper">
        <div className="file-skeleton-list" aria-label="Loading files">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="skeleton-row">
              <div className="skeleton-icon" />
              <div className="skeleton-line wide" />
              <div className="skeleton-line short" />
              <div className="skeleton-line short" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="file-table-wrapper">
        <div className="file-empty">
          <div className="empty-badge">
            {activeNav === "trash" ? <TrashIcon size={26} /> : <FolderIcon size={26} filled />}
          </div>
          <h3>
            {activeNav === "trash"
              ? "Trash is empty"
              : activeNav === "shared"
              ? "Nothing shared yet"
              : "No files found"}
          </h3>
          <p>
            {activeNav === "trash"
              ? "Deleted items stay here until you restore or permanently remove them."
              : activeNav === "shared"
              ? "Files that teammates share with your email will appear here."
              : "Drop files above or create a new folder to start organizing your drive."}
          </p>
        </div>
      </div>
    );
  }

  const isSharedView = activeNav === "shared";

  function renderActions(file) {
    if (activeNav === "trash") {
      return (
        <>
          <button
            className="action-btn restore-btn"
            title="Restore"
            aria-label={`Restore ${file.name}`}
            onClick={() => onRestore?.(file)}
          >
            <RestoreIcon size={16} />
          </button>
          <button
            className="action-btn delete-btn"
            title="Delete permanently"
            aria-label={`Permanently delete ${file.name}`}
            onClick={() => onDelete?.(file)}
          >
            <TrashIcon size={16} />
          </button>
        </>
      );
    }

    if (isSharedView) {
      return (
        <>
          {file.permission === "download" && (
            <button
              className="action-btn download-btn"
              title="Download"
              aria-label={`Download ${file.name}`}
              onClick={() => onDownload?.(file)}
            >
              <DownloadIcon size={16} />
            </button>
          )}
          <span
            className={`permission-pill ${
              file.permission === "download" ? "download" : "view"
            }`}
            title={file.permission === "download" ? "Can download" : "View only"}
          >
            {file.permission === "download" ? (
              <>
                <DownloadIcon size={13} />
                <span>Download</span>
              </>
            ) : (
              <>
                <EyeIcon size={13} />
                <span>View only</span>
              </>
            )}
          </span>
        </>
      );
    }

    return (
      <>
        {!file.isFolder && (
          <button
            className="action-btn share-btn"
            title="Share"
            aria-label={`Share ${file.name}`}
            onClick={() => onShare?.(file)}
          >
            <ShareIcon size={16} />
          </button>
        )}
        {!file.isFolder && (
          <button
            className="action-btn download-btn"
            title="Download"
            aria-label={`Download ${file.name}`}
            onClick={() => onDownload?.(file)}
          >
            <DownloadIcon size={16} />
          </button>
        )}
        <button
          className="action-btn trash-btn"
          title="Move to trash"
          aria-label={`Move ${file.name} to trash`}
          onClick={() => onMoveToTrash?.(file)}
        >
          <TrashIcon size={16} />
        </button>
      </>
    );
  }

  return (
    <div className="file-table-wrapper">
      {/* Demo data banner */}
      {demoMode && activeNav !== "shared" && (
        <div className="demo-banner">
          <AlertIcon size={16} />
          <span>
            Showing <strong>demo files</strong>. Configure AWS S3 in{" "}
            <code>backend/.env</code> to enable live uploads and downloads.
          </span>
        </div>
      )}

      {viewMode === "grid" ? (
        <div className="file-grid">
          {files.map((file) => (
            <article
              key={file.id}
              className={`file-card ${file.isFolder ? "is-folder" : ""}`}
              onDoubleClick={() => file.isFolder && onFolderOpen?.(file)}
            >
              <div className="file-card-top">
                <FileBadge file={file} size="lg" />
                <div className="file-card-actions">{renderActions(file)}</div>
              </div>

              <div className="file-card-body">
                {file.isFolder ? (
                  <button
                    type="button"
                    className="file-card-name folder-link"
                    onClick={() => onFolderOpen?.(file)}
                    title={file.name}
                  >
                    {file.name}
                  </button>
                ) : (
                  <p className="file-card-name" title={file.name}>
                    {file.name}
                  </p>
                )}

                <p className="file-card-meta">
                  <span>{getFileType(file)}</span>
                  {!file.isFolder && <span>· {formatFileSize(file.size)}</span>}
                </p>

                {isSharedView && file.sharedBy && (
                  <p className="file-card-shared">Shared by {file.sharedBy}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="file-table-scroll">
          <table className="file-table">
            <thead>
              <tr>
                <th className="col-name-th">Name</th>
                {isSharedView && <th className="col-shared-by">Shared By</th>}
                <th className="col-type">Type</th>
                <th className="col-size">Size</th>
                <th className="col-modified">
                  {isSharedView ? "Shared On" : "Last Modified"}
                </th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr
                  key={file.id}
                  className="file-row"
                  onDoubleClick={() => file.isFolder && onFolderOpen?.(file)}
                >
                  <td className="col-name">
                    <FileBadge file={file} size="md" />
                    {file.isFolder ? (
                      <button
                        type="button"
                        className="file-name folder-name"
                        onClick={() => onFolderOpen?.(file)}
                      >
                        {file.name}
                      </button>
                    ) : (
                      <span className="file-name" title={file.name}>
                        {file.name}
                      </span>
                    )}
                  </td>

                  {isSharedView && (
                    <td className="col-shared-by">
                      <div className="shared-by-info">
                        {file.sharedByAvatar ? (
                          <img
                            src={file.sharedByAvatar}
                            alt=""
                            className="shared-by-avatar"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="shared-by-initial">
                            {file.sharedBy?.charAt(0)?.toUpperCase() || "U"}
                          </span>
                        )}
                        <span>{file.sharedBy}</span>
                      </div>
                    </td>
                  )}

                  <td className="col-type">
                    <span className="type-chip">{getFileType(file)}</span>
                  </td>
                  <td className="col-size">{formatFileSize(file.size)}</td>
                  <td className="col-modified">{formatDate(file.lastModified)}</td>
                  <td className="col-actions">
                    <div className="action-buttons">{renderActions(file)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default FileTable;
