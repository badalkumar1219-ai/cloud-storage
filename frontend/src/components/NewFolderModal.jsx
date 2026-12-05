// ============================================
// NewFolderModal – Create a new folder
// ============================================

import { useState, useEffect } from "react";
import { FolderPlusIcon, CloseIcon } from "./Icons";
import "./NewFolderModal.css";

function NewFolderModal({ isOpen, onClose, onSubmit }) {
  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    function handleKey(e) {
      if (e.key === "Escape" && !loading) onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const name = folderName.trim();
    if (!name) return;

    setLoading(true);
    try {
      await onSubmit(name);
      setFolderName("");
      onClose();
    } catch {
      // Error is handled by parent
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-folder-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="modal-icon-badge">
              <FolderPlusIcon size={18} />
            </span>
            <div>
              <h2 id="new-folder-title" className="modal-title">
                Create New Folder
              </h2>
              <p className="modal-subtitle">
                Organize files inside your CloudBox workspace
              </p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="modal-field-label">
            Folder name
            <input
              type="text"
              className="modal-input"
              placeholder="e.g. Q4 Design Assets"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              maxLength={100}
              autoFocus
              disabled={loading}
            />
          </label>
          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn modal-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn-create"
              disabled={!folderName.trim() || loading}
            >
              {loading ? "Creating…" : "Create folder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default NewFolderModal;
