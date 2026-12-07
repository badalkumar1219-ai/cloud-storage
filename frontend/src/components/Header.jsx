// ============================================
// Header – Glassmorphic Top Bar & Search
// ============================================

import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import {
  MenuIcon,
  SearchIcon,
  CloseIcon,
  LogOutIcon,
  ShieldLockIcon,
} from "./Icons";
import "./Header.css";

function Header({ onMenuToggle, searchQuery, onSearchChange }) {
  const {
    user,
    demoMode,
    canUpload,
    cognitoEnabled,
    authProvider,
    linkCognito,
    logout,
  } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close user menu on outside click or Escape
  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === "Escape") setMenuOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  async function handleLogoutClick() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setMenuOpen(false);
    }
  }

  return (
    <header className="header">
      {/* Hamburger for mobile */}
      <button
        className="menu-toggle"
        onClick={onMenuToggle}
        aria-label="Toggle navigation menu"
      >
        <MenuIcon size={20} />
      </button>

      {/* Search Bar */}
      <div className="search-wrapper">
        <span className="search-icon">
          <SearchIcon size={16} />
        </span>
        <input
          ref={searchInputRef}
          type="text"
          className="search-input"
          placeholder="Search files and folders…"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        {searchQuery ? (
          <button
            className="search-clear"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
          >
            <CloseIcon size={14} />
          </button>
        ) : (
          <kbd className="search-kbd">Ctrl K</kbd>
        )}
      </div>

      {/* Right actions */}
      <div className="header-actions">
        {demoMode ? (
          <span className="status-pill demo">
            <span className="status-dot" />
            Demo Mode
          </span>
        ) : (
          <span className="status-pill live">
            <span className="status-dot" />
            S3 Connected
          </span>
        )}

        {/* User avatar / profile */}
        {user && (
          <div className="user-menu" ref={menuRef}>
            <button
              type="button"
              className="user-trigger"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="avatar-img"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="avatar">
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </div>
              )}
              <span className="user-trigger-name">{user.name}</span>
            </button>

            {menuOpen && (
              <div className="user-dropdown" role="menu">
                <div className="user-dropdown-head">
                  <p className="user-name">{user.name}</p>
                  <p className="user-email">{user.email}</p>
                  <div className="user-role-row">
                    <span className={`user-role-tag ${canUpload ? "admin" : "viewer"}`}>
                      {canUpload ? "Upload Enabled" : "Standard Access"}
                    </span>
                    {authProvider === "cognito" && (
                      <span className="user-role-tag cognito">AWS Cognito</span>
                    )}
                  </div>
                </div>
                <hr className="user-divider" />
                {cognitoEnabled && authProvider === "local" && (
                  <button
                    type="button"
                    className="link-cognito-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      linkCognito();
                    }}
                  >
                    <ShieldLockIcon size={14} />
                    <span>Link AWS Cognito</span>
                  </button>
                )}
                <button
                  className="logout-btn"
                  onClick={handleLogoutClick}
                  disabled={loggingOut}
                >
                  <LogOutIcon size={15} />
                  <span>{loggingOut ? "Signing out…" : "Sign out"}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;
