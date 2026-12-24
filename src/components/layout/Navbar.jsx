import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getNotifications, markAllRead, markRead } from '../../api';
import { apiErrorMessage } from '../../api/axios';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/Socketcontext';
import { timeAgo, notificationTarget } from '../../utils/helpers';
import { openCommandPalette } from '../CommandPalette';

const TITLE_MAP = [
  [/^\/dashboard/, 'Dashboard'],
  [/^\/my-work/, 'My Work'],
  [/^\/inbox/, 'Inbox'],
  [/^\/settings/, 'Settings'],
  [/^\/projects\/[^/]+\/bugs/, 'Bug Table'],
  [/^\/projects\/[^/]+\/kanban/, 'Kanban Board'],
  [/^\/projects\/[^/]+/, 'Project'],
  [/^\/projects/, 'Projects'],
  [/^\/bugs\/new/, 'New Bug'],
  [/^\/bugs\/[^/]+\/edit/, 'Edit Bug'],
  [/^\/bugs\//, 'Bug Details'],
  [/^\/profile/, 'Profile'],
  [/^\/trash/, 'Trash'],
];

export const notifyNotificationsChanged = () =>
  window.dispatchEvent(new CustomEvent('bugtrackr:notifications-changed'));

export default function Navbar({ onMenuToggle, sidebarOpen }) {
  const { isDark, toggleTheme } = useTheme();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [notifError, setNotifError] = useState('');
  const [notifLoading, setNotifLoading] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifRef = useRef();

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const r = await getNotifications();
      setNotifications(r.data.notifications || []);
      setUnread(r.data.unreadCount || 0);
      setNotifError('');
    } catch (err) {
      setNotifError(apiErrorMessage(err, 'Could not load notifications'));
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications, location.pathname]);

  useEffect(() => {
    const refresh = () => fetchNotifications();
    window.addEventListener('bugtrackr:notifications-changed', refresh);
    return () => window.removeEventListener('bugtrackr:notifications-changed', refresh);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!socket) return undefined;
    const handler = (payload) => {
      fetchNotifications();
      notifyNotificationsChanged();
      const message = payload?.message || payload?.notification?.message;
      if (message) toast(message);
    };
    socket.on('notification', handler);
    return () => socket.off('notification', handler);
  }, [socket, fetchNotifications]);

  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setShowNotifs(false); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleMarkAll = async () => {
    try {
      await markAllRead();
      setUnread(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      notifyNotificationsChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not mark notifications as read'));
    }
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      try {
        await markRead(n._id);
        notifyNotificationsChanged();
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Could not mark notification as read'));
        fetchNotifications();
      }
    }
    const target = notificationTarget(n);
    setShowNotifs(false);
    if (target) navigate(target);
  };

  const pageTitle = TITLE_MAP.find(([re]) => re.test(location.pathname))?.[1] || 'BugTrackr';
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

  return (
    <header className="bg-notion-surface border-b border-notion-border px-3 sm:px-4 h-12 flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onMenuToggle}
        aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={sidebarOpen}
        className="icon-btn md:hidden"
      >
        <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <p className="text-[13px] font-medium text-notion-text hidden sm:block whitespace-nowrap">{pageTitle}</p>

      <button
        type="button"
        onClick={openCommandPalette}
        aria-label="Open command palette to search bugs, projects and actions"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        className="flex-1 max-w-sm sm:ml-3 flex items-center gap-2 px-2.5 h-8 rounded-md border border-notion-border bg-notion-bg text-xs text-notion-muted hover:text-notion-text hover:border-notion-muted/50 transition-colors"
      >
        <svg aria-hidden="true" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />
        </svg>
        <span className="flex-1 text-left truncate">Search bugs, projects…</span>
        <span className="kbd hidden sm:inline-flex" aria-hidden="true">{isMac ? '⌘K' : 'Ctrl K'}</span>
      </button>

      <div className="flex items-center gap-1 ml-auto">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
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
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
            aria-expanded={showNotifs}
            aria-haspopup="true"
          >
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {unread > 0 && (
              <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-0.5 bg-red-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>

          {showNotifs && (
            <div
              role="region"
              aria-label="Notifications"
              className="absolute right-0 top-10 w-[min(20rem,90vw)] bg-notion-surface border border-notion-border rounded-lg shadow-xl z-50 overflow-hidden"
            >
              <div className="flex items-center justify-between px-3 py-2 border-b border-notion-border">
                <span className="text-[13px] font-semibold text-notion-text">Notifications</span>
                <span className="flex items-center gap-2">
                  {unread > 0 && (
                    <button type="button" onClick={handleMarkAll} className="text-xs text-notion-accent hover:underline min-h-[28px] px-1">
                      Mark all read
                    </button>
                  )}
                  <Link to="/inbox" onClick={() => setShowNotifs(false)} className="text-xs text-notion-muted hover:text-notion-text hover:underline min-h-[28px] px-1 inline-flex items-center">
                    Open inbox
                  </Link>
                </span>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifLoading ? (
                  <p role="status" className="text-center text-notion-muted text-xs py-8">Loading notifications…</p>
                ) : notifError ? (
                  <div className="px-3 py-5 text-center">
                    <p className="text-xs text-red-600 dark:text-red-400 mb-2">{notifError}</p>
                    <button type="button" onClick={fetchNotifications} className="btn-secondary btn-sm">Retry</button>
                  </div>
                ) : notifications.length === 0 ? (
                  <p className="text-center text-notion-muted text-xs py-8">No notifications</p>
                ) : (
                  notifications.slice(0, 12).map((n) => (
                    <button
                      key={n._id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`block w-full text-left px-3 py-2 border-b border-notion-border last:border-0 hover:bg-notion-hover transition-colors ${!n.isRead ? 'bg-blue-600/5' : ''}`}
                    >
                      <span className="block text-xs text-notion-text leading-relaxed">
                        {!n.isRead && <span className="sr-only">Unread: </span>}
                        {n.message}
                      </span>
                      <span className="block text-[10px] text-notion-muted mt-0.5">{timeAgo(n.createdAt)}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button type="button" onClick={() => navigate('/bugs/new')} className="btn-primary btn-sm" id="quick-add-bug">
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
