// ============================================
// ShareModal – Share a file by email or link
// ============================================

import { useState, useEffect, useCallback } from "react";
import {
  shareFile,
  createShareLink,
  getFileShares,
  removeShare,
  deleteShareLink,
  getPublicShareLinkUrl,
} from "../services/api";
import {
  ShareIcon,
  CloseIcon,
  LinkIcon,
  CopyIcon,
  CheckIcon,
  TrashIcon,
} from "./Icons";
import "./ShareModal.css";

function ShareModal({ isOpen, file, onClose, onToast }) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState("download");
  const [loading, setLoading] = useState(false);

  const [shares, setShares] = useState([]);
  const [links, setLinks] = useState([]);
  const [shareLink, setShareLink] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const loadFileShares = useCallback(async () => {
    if (!file) return;
    try {
      const data = await getFileShares(file.key);
      setShares(data.shares || []);
      setLinks(data.links || []);
    } catch (err) {
      console.error("Failed to load shares:", err);
    }
  }, [file]);

  useEffect(() => {
    if (isOpen && file) {
      loadFileShares();
      setEmail("");
      setShareLink("");
      setCopiedId("");
    } else {
      setShares([]);
      setLinks([]);
    }
  }, [isOpen, file, loadFileShares]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  async function handleShareByEmail(e) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setLoading(true);
    try {
      await shareFile({
        fileKey: file.key,
        fileName: file.name,
        fileSize: file.size,
        recipientEmail: trimmed,
        permission,
      });
      onToast(`Shared "${file.name}" with ${trimmed}`, "success");
      setEmail("");
      loadFileShares();
    } catch (err) {
      onToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateLink() {
    setLoading(true);
    try {
      const data = await createShareLink({
        fileKey: file.key,
        fileName: file.name,
        fileSize: file.size,
        permission,
      });
      setShareLink(data.url);
      loadFileShares();
      onToast("Share link created!", "success");
    } catch (err) {
      onToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyText(text, id) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 2000);
      onToast("Link copied to clipboard!", "success");
    } catch {
      onToast("Failed to copy link", "error");
    }
  }

  async function handleRemoveShare(shareId, recipientEmail) {
    try {
      await removeShare(shareId);
      onToast(`Removed access for ${recipientEmail}`, "success");
      loadFileShares();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleDeleteLink(linkId) {
    try {
      await deleteShareLink(linkId);
      onToast("Share link deleted", "success");
      setShareLink("");
      loadFileShares();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  if (!isOpen || !file) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="share-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="share-header">
          <div className="share-title-group">
            <span className="modal-icon-badge">
              <ShareIcon size={17} />
            </span>
            <div>
              <h2 id="share-modal-title">Share File</h2>
              <p className="share-file-subtitle" title={file.name}>
                {file.name}
              </p>
            </div>
          </div>
          <button
            className="share-close"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Share by email */}
        <div className="share-section">
          <h3>Invite people</h3>
          <form className="share-email-form" onSubmit={handleShareByEmail}>
            <input
              type="email"
              className="share-email-input"
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
            <select
              className="share-permission"
              value={permission}
              onChange={(e) => setPermission(e.target.value)}
            >
              <option value="download">Can download</option>
              <option value="view">View only</option>
            </select>
            <button
              type="submit"
              className="share-send-btn"
              disabled={!email.trim() || loading}
            >
              {loading ? "…" : "Invite"}
            </button>
          </form>
        </div>

        {/* People with access */}
        {shares.length > 0 && (
          <div className="share-section share-people-section">
            <h3>People with access</h3>
            <ul className="share-people-list">
              {shares.map((s) => (
                <li key={s.id} className="share-person">
                  <div className="share-person-info">
                    <span className="share-person-avatar">
                      {s.sharedWithEmail?.charAt(0)?.toUpperCase() || "U"}
                    </span>
                    <div>
                      <p className="share-person-email">{s.sharedWithEmail}</p>
                      <p className="share-person-perm">
                        {s.permission === "download" ? "Can download" : "View only"}
                      </p>
                    </div>
                  </div>
                  <button
                    className="share-remove-btn"
                    onClick={() => handleRemoveShare(s.id, s.sharedWithEmail)}
                    title="Remove access"
                    aria-label={`Remove ${s.sharedWithEmail}`}
                  >
                    <CloseIcon size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <hr className="share-divider" />

        {/* Share link */}
        <div className="share-section">
          <h3>Shareable link</h3>

          {links.length > 0 ? (
            <div className="share-existing-links">
              {links.map((l) => {
                const url = getPublicShareLinkUrl(l.linkId);
                const isCopied = copiedId === l.linkId;
                return (
                  <div key={l.linkId} className="share-link-row">
                    <input
                      type="text"
                      className="share-link-display"
                      value={url}
                      readOnly
                      onClick={(e) => e.target.select()}
                    />
                    <button
                      type="button"
                      className={`share-copy-btn ${isCopied ? "copied" : ""}`}
                      onClick={() => handleCopyText(url, l.linkId)}
                      title="Copy link"
                      aria-label="Copy share link"
                    >
                      {isCopied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                    </button>
                    <button
                      type="button"
                      className="share-delete-link-btn"
                      onClick={() => handleDeleteLink(l.linkId)}
                      title="Delete link"
                      aria-label="Delete share link"
                    >
                      <TrashIcon size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : shareLink ? (
            <div className="share-link-row">
              <input
                type="text"
                className="share-link-display"
                value={shareLink}
                readOnly
                onClick={(e) => e.target.select()}
              />
              <button
                type="button"
                className={`share-copy-btn ${copiedId === "new" ? "copied" : ""}`}
                onClick={() => handleCopyText(shareLink, "new")}
                title="Copy link"
              >
                {copiedId === "new" ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="share-create-link-btn"
              onClick={handleCreateLink}
              disabled={loading}
            >
              <LinkIcon size={16} />
              <span>Create shareable link</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ShareModal;
