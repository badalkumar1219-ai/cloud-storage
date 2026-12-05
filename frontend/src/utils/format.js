// ============================================
// Format Utilities
// ============================================
// Helper functions for displaying file sizes,
// dates, file types, and visual categories.
// ============================================

/**
 * Convert bytes to a human-readable size string.
 */
export function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return "—";

  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let size = bytes;

  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }

  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Format a date string to a short readable format.
 */
export function formatDate(dateString) {
  if (!dateString) return "—";

  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Get a display-friendly file type from a filename.
 */
export function getFileType(file) {
  if (file.isFolder) return "Folder";

  const ext = file.name?.split(".").pop()?.toLowerCase() || "";
  const typeMap = {
    pdf: "PDF",
    doc: "Document",
    docx: "Document",
    xls: "Spreadsheet",
    xlsx: "Spreadsheet",
    csv: "Spreadsheet",
    ppt: "Presentation",
    pptx: "Presentation",
    jpg: "Image",
    jpeg: "Image",
    png: "Image",
    gif: "Image",
    svg: "Image",
    webp: "Image",
    mp4: "Video",
    mov: "Video",
    avi: "Video",
    mkv: "Video",
    mp3: "Audio",
    wav: "Audio",
    zip: "Archive",
    rar: "Archive",
    "7z": "Archive",
    tar: "Archive",
    gz: "Archive",
    txt: "Text",
    md: "Markdown",
    js: "JavaScript",
    jsx: "JavaScript",
    ts: "TypeScript",
    tsx: "TypeScript",
    css: "Stylesheet",
    html: "HTML",
    json: "JSON",
    fig: "Design",
    sketch: "Design",
    psd: "Photoshop",
    ai: "Illustrator",
  };

  return typeMap[ext] || "File";
}

/**
 * Get visual badge tone and icon category for a file or folder.
 */
export function getFileCategory(file) {
  if (file.isFolder) {
    return { key: "folder", tone: "folder", label: "Folder" };
  }

  const type = getFileType(file);
  if (type === "PDF") return { key: "pdf", tone: "rose", label: "PDF" };
  if (type === "Document" || type === "Text" || type === "Markdown") {
    return { key: "doc", tone: "blue", label: type };
  }
  if (type === "Spreadsheet") {
    return { key: "sheet", tone: "emerald", label: type };
  }
  if (type === "Presentation") {
    return { key: "slide", tone: "amber", label: type };
  }
  if (type === "Image" || type === "Design" || type === "Photoshop" || type === "Illustrator") {
    return { key: "image", tone: "violet", label: type };
  }
  if (type === "Video" || type === "Audio") {
    return { key: "video", tone: "pink", label: type };
  }
  if (type === "Archive") {
    return { key: "archive", tone: "slate", label: type };
  }
  if (["JavaScript", "TypeScript", "Stylesheet", "HTML", "JSON"].includes(type)) {
    return { key: "code", tone: "indigo", label: type };
  }
  return { key: "file", tone: "slate", label: type };
}

/**
 * Legacy emoji helper retained for compatibility.
 */
export function getFileIcon(file) {
  if (file.isFolder) return "📁";
  const type = getFileType(file);
  const iconMap = {
    PDF: "📄",
    Document: "📝",
    Spreadsheet: "📊",
    Presentation: "📽️",
    Image: "🖼️",
    Video: "🎬",
    Audio: "🎵",
    Archive: "📦",
    Text: "📄",
    Markdown: "📄",
    JavaScript: "⚡",
    TypeScript: "⚡",
    Stylesheet: "🎨",
    HTML: "🌐",
    JSON: "📋",
    Design: "🎨",
    Photoshop: "🎨",
    Illustrator: "🎨",
  };
  return iconMap[type] || "📄";
}
