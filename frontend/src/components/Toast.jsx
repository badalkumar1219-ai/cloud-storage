// ============================================
// Toast – Floating Notification System
// ============================================

import { useState, useEffect, useRef } from "react";
import { CheckIcon, AlertIcon, CloseIcon } from "./Icons";
import "./Toast.css";

function Toast({ message, type = "info", onClose, duration = 4000 }) {
  const [visible, setVisible] = useState(true);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    let fadeTimer;
    const timer = setTimeout(() => {
      setVisible(false);
      fadeTimer = setTimeout(() => onCloseRef.current(), 300);
    }, duration);

    return () => {
      clearTimeout(timer);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [duration]);

  return (
    <div className={`toast toast-${type} ${visible ? "toast-enter" : "toast-exit"}`}>
      <span className={`toast-icon toast-icon-${type}`}>
        {type === "success" ? <CheckIcon size={15} /> : <AlertIcon size={16} />}
      </span>
      <span className="toast-message">{message}</span>
      <button className="toast-close" onClick={onClose} aria-label="Dismiss notification">
        <CloseIcon size={14} />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, setToasts }) {
  function removeToast(id) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}

export default Toast;
