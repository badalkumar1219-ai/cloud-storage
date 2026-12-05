// ============================================
// UploadArea – Interactive Dropzone
// ============================================

import { useState, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { UploadIcon } from "./Icons";
import "./UploadArea.css";

function UploadArea({ onFilesSelected, uploading }) {
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const { demoMode } = useAuth();

  function handleDragOver(e) {
    e.preventDefault();
    setDragOver(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    setDragOver(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  }

  function handleClick() {
    fileInputRef.current?.click();
  }

  function handleFileChange(e) {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      onFilesSelected(files);
    }
    e.target.value = "";
  }

  return (
    <div
      className={`upload-area ${dragOver ? "drag-over" : ""} ${
        uploading ? "uploading" : ""
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="upload-hidden-input"
        onChange={handleFileChange}
      />

      {uploading ? (
        <div className="upload-inner">
          <div className="upload-spinner" />
          <div className="upload-copy">
            <h3 className="upload-title">Uploading to CloudBox…</h3>
            <p className="upload-subtitle">
              Encrypting and transferring your files to AWS S3
            </p>
          </div>
        </div>
      ) : (
        <div className="upload-inner">
          <div className="upload-icon-badge">
            <UploadIcon size={22} />
          </div>
          <div className="upload-copy">
            <h3 className="upload-title">
              Drop files here or <span className="upload-browse">browse computer</span>
            </h3>
            <p className="upload-subtitle">
              Upload up to 10 files at once (50 MB max per file)
            </p>
            {demoMode && (
              <p className="upload-note">
                Configure AWS S3 credentials in backend/.env to enable uploads
              </p>
            )}
          </div>
          <span className="upload-cta-pill">Select files</span>
        </div>
      )}
    </div>
  );
}

export default UploadArea;
