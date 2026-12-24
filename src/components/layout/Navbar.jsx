import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { getNotifications, markAllRead, markRead } from "../../api";
import { apiErrorMessage } from "../../api/axios";
import { useTheme } from "../../context/ThemeContext";
import { useSocket } from "../../context/Socketcontext";
import { timeAgo } from "../../utils/helpers";

const TITLE_MAP = [
  [/^\/dashboard/, "Dashboard"],
  [/^\/projects\/[^/]+\/bugs/, "Bug Table"],
  [/^\/projects\/[^/]+\/kanban/, "Kanban Board"],
  [/^\/projects\/[^/]+/, "Project"],
  [/^\/projects/, "Projects"],
  [/^\/bugs\/new/, "Report Bug"],
  [/^\/bugs\/[^/]+\/edit/, "Edit Bug"],
  [/^\/bugs\//, "Bug Details"],
  [/^\/profile/, "Profile"],
  [/^\/trash/, "Trash"],
];

// Derive an internal destination from whatever shape the notification has.
function notificationTarget(n) {
  const raw = n.link || n.url || n.path;
  if (typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  const bugId = n.bug?._id || n.relatedBug?._id || (typeof n.bug === "string" ? n.bug : null) ||
    (n.entityType === "Bug" ? n.entityId : null);
  if (bugId) return `/bugs/${bugId}`;
  const projectId = n.project?._id || (typeof n.project === "string" ? n.project : null) ||
    (n.entityType === "Project" ? n.entityId : null);
  if (projectId) return `/projects/${projectId}`;
  return null;
}

export default function Navbar({ onMenuToggle, sidebarOpen }) {
  const { isDark, toggleTheme } = useTheme();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [notifError, setNotifError] = useState("");
  const [notifLoading, setNotifLoading] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [search, setSearch] = useState("");
  const notifRef = useRef();

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const r = await getNotifications();
      setNotifications(r.data.notifications || []);
      setUnread(r.data.unreadCount || 0);
      setNotifError("");
    } catch (err) {
      setNotifError(apiErrorMessage(err, "Could not load notifications"));
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications, location.pathname]);

  // Live updates: server emits 'notification' to the authenticated user.
  useEffect(() => {
    if (!socket) return undefined;
    const handler = (payload) => {
      fetchNotifications();
      const message = payload?.message || payload?.notification?.message;
      if (message) toast(message);
    };
    socket.on("notification", handler);
    return () => socket.off("notification", handler);
  }, [socket, fetchNotifications]);

  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setShowNotifs(false); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleMarkAll = async () => {
    try {
      await markAllRead();
      setUnread(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not mark notifications as read"));
    }
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      try {
        await markRead(n._id);
      } catch (err) {
        toast.error(apiErrorMessage(err, "Could not mark notification as read"));
        fetchNotifications();
      }
    }
    const target = notificationTarget(n);
    setShowNotifs(false);
    if (target) navigate(target);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/projects?search=${encodeURIComponent(q)}` : "/projects");
  };

  const pageTitle = TITLE_MAP.find(([re]) => re.test(location.pathname))?.[1] || "BugTrackr";

  return (
    <header className="bg-notion-surface border-b border-notion-border px-4 sm:px-6 py-3 flex items-center gap-2 sm:gap-4">
      <button
        type="button"
        onClick={onMenuToggle}
        aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={sidebarOpen}
        className="icon-btn md:hidden"
      >
        <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <p className="text-sm font-medium text-notion-muted hidden sm:block">{pageTitle}</p>

      <form onSubmit={handleSearch} role="search" className="flex-1 max-w-sm sm:ml-4">
        <label htmlFor="navbar-search" className="sr-only">Search projects</label>
        <div className="relative">
          <svg aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-notion-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />
          </svg>
          <input
            id="navbar-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects... (Enter)"
            className="input input-sm pl-8"
          />
        </div>
      </form>

      <div className="flex items-center gap-1 sm:gap-2 ml-auto">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          aria-pressed={isDark}
          className="icon-btn"
        >
          {isDark ? (
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ) : (
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          )}
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifs((p) => !p)}
            className="icon-btn relative"
            id="notifications-btn"
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            aria-expanded={showNotifs}
            aria-haspopup="true"
          >
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {unread > 0 && (
              <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-0.5 bg-notion-accent text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>

          <AnimatePresence>
            {showNotifs && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                role="region"
                aria-label="Notifications"
                className="absolute right-0 top-12 w-[min(20rem,90vw)] bg-notion-surface border border-notion-border rounded-xl shadow-2xl z-50 overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-notion-border">
                  <span className="text-sm font-semibold text-notion-text">Notifications</span>
                  {unread > 0 && (
                    <button type="button" onClick={handleMarkAll} className="text-xs text-notion-accent hover:underline min-h-[32px] px-1">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifLoading ? (
                    <p role="status" className="text-center text-notion-muted text-sm py-8">Loading notifications...</p>
                  ) : notifError ? (
                    <div className="px-4 py-6 text-center">
                      <p className="text-sm text-red-600 dark:text-red-400 mb-2">{notifError}</p>
                      <button type="button" onClick={fetchNotifications} className="btn-secondary btn-sm">Retry</button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <p className="text-center text-notion-muted text-sm py-8">No notifications</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n._id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`block w-full text-left px-4 py-3 border-b border-notion-border last:border-0 hover:bg-notion-hover transition-colors ${!n.isRead ? "bg-notion-accent/5" : ""}`}
                      >
                        <span className="block text-xs text-notion-text leading-relaxed">
                          {!n.isRead && <span className="sr-only">Unread: </span>}
                          {n.message}
                        </span>
                        <span className="block text-[10px] text-notion-muted mt-1">{timeAgo(n.createdAt)}</span>
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button type="button" onClick={() => navigate("/bugs/new")} className="btn-primary btn-sm" id="quick-add-bug">
          <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden sm:inline">New Bug</span>
          <span className="sm:hidden sr-only">New Bug</span>
        </button>
      </div>
    </header>
  );
}
