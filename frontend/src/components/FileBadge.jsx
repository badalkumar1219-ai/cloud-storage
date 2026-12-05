// ============================================
// FileBadge – Color-coded SVG File/Folder Emblem
// ============================================

import { getFileCategory } from "../utils/format";
import {
  FolderIcon,
  FileIcon,
  ImageIcon,
  VideoIcon,
  CodeIcon,
  ArchiveIcon,
} from "./Icons";
import "./FileBadge.css";

function FileBadge({ file, size = "md" }) {
  const { key, tone } = getFileCategory(file);
  const iconSize = size === "lg" ? 24 : size === "sm" ? 16 : 18;

  let IconComponent = FileIcon;
  if (key === "folder") IconComponent = FolderIcon;
  else if (key === "image") IconComponent = ImageIcon;
  else if (key === "video") IconComponent = VideoIcon;
  else if (key === "code") IconComponent = CodeIcon;
  else if (key === "archive") IconComponent = ArchiveIcon;

  return (
    <span className={`file-badge file-badge-${size} tone-${tone}`} aria-hidden="true">
      {key === "folder" ? (
        <IconComponent size={iconSize} filled />
      ) : (
        <IconComponent size={iconSize} />
      )}
    </span>
  );
}

export default FileBadge;
