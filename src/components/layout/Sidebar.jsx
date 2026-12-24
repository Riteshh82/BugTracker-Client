import { NavLink, useLocation } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/Authcontext.jsx';
import { useSocket } from '../../context/Socketcontext';
import { getProjects, getNotifications } from '../../api';
import { Avatar, RoleChip } from '../ui';

const Icon = ({ path }) => (
  <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={path} />
  </svg>
);

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'M4 5a1 1 0 011-1h4v6H5a1 1 0 01-1-1V5zm10-1h5a1 1 0 011 1v4h-6V4zM4 15a1 1 0 011-1h4v6H5a1 1 0 01-1-1v-4zm10-1h6v5a1 1 0 01-1 1h-5v-6z' },
  { to: '/my-work', label: 'My Work', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  { to: '/inbox', label: 'Inbox', icon: 'M3 8l7.9 5.3a2 2 0 002.2 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z', badge: 'unread' },
  { to: '/projects', label: 'Projects', icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z' },
  { to: '/trash', label: 'Trash', icon: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16' },
  { to: '/settings', label: 'Settings', icon: 'M10.3 4.3a1.7 1.7 0 013.4 0 1.7 1.7 0 002.6 1.1 1.7 1.7 0 012.4 2.4 1.7 1.7 0 001.1 2.6 1.7 1.7 0 010 3.4 1.7 1.7 0 00-1.1 2.6 1.7 1.7 0 01-2.4 2.4 1.7 1.7 0 00-2.6 1.1 1.7 1.7 0 01-3.4 0 1.7 1.7 0 00-2.6-1.1 1.7 1.7 0 01-2.4-2.4 1.7 1.7 0 00-1.1-2.6 1.7 1.7 0 010-3.4 1.7 1.7 0 001.1-2.6 1.7 1.7 0 012.4-2.4 1.7 1.7 0 002.6-1.1zM12 15a3 3 0 100-6 3 3 0 000 6z' },
];

export default function Sidebar({ open = false, onClose }) {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const location = useLocation();
  const [projects, setProjects] = useState([]);
  const [projectsError, setProjectsError] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    getProjects()
      .then((r) => { setProjects(r.data.projects || []); setProjectsError(false); })
      .catch(() => setProjectsError(true));
  }, [location.pathname]);

  const fetchUnread = useCallback(() => {
    getNotifications()
      .then((r) => setUnread(r.data.unreadCount || 0))
      .catch(() => { /* badge is best-effort */ });
  }, []);

  useEffect(() => { fetchUnread(); }, [fetchUnread, location.pathname]);

  useEffect(() => {
    const refresh = () => fetchUnread();
    window.addEventListener('bugtrackr:notifications-changed', refresh);
    socket?.on('notification', refresh);
    return () => {
      window.removeEventListener('bugtrackr:notifications-changed', refresh);
      socket?.off('notification', refresh);
    };
  }, [socket, fetchUnread]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const labelClass = collapsed ? 'md:hidden' : '';

  return (
    <aside
      aria-label="Primary"
      className={`bg-notion-surface border-r border-notion-border flex flex-col overflow-hidden shrink-0 z-40
        fixed inset-y-0 left-0 w-56 transition-transform duration-200
        ${open ? 'translate-x-0' : '-translate-x-full'}
        md:static md:translate-x-0 ${collapsed ? 'md:w-14' : 'md:w-56'}`}
    >
      <div className="flex items-center gap-2 px-3 h-12 border-b border-notion-border shrink-0">
        <span aria-hidden="true" className="w-6 h-6 rounded bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center shrink-0">
          <svg className="w-3.5 h-3.5 text-white dark:text-zinc-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
          </svg>
        </span>
        <span className={`font-semibold text-notion-text text-sm tracking-tight ${labelClass}`}>BugTrackr</span>
        <button
          type="button"
          onClick={() => setCollapsed((p) => !p)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="icon-btn ml-auto hidden md:inline-flex !w-7 !h-7"
        >
          <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={collapsed ? 'M13 5l7 7-7 7M5 5l7 7-7 7' : 'M11 19l-7-7 7-7m8 14l-7-7 7-7'} />
          </svg>
        </button>
        <button type="button" onClick={onClose} aria-label="Close navigation menu" className="icon-btn ml-auto md:hidden">
          <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            aria-label={item.badge === 'unread' && unread > 0 ? `${item.label}, ${unread} unread` : item.label}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
          >
            <Icon path={item.icon} />
            <span className={`flex-1 ${labelClass}`}>{item.label}</span>
            {item.badge === 'unread' && unread > 0 && (
              <span aria-hidden="true" className={`min-w-4 h-4 px-1 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-[10px] font-semibold flex items-center justify-center ${labelClass}`}>
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </NavLink>
        ))}

        <div className={`pt-4 ${labelClass}`}>
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-notion-muted">Projects</p>
          {projectsError ? (
            <p className="px-2.5 text-xs text-red-600 dark:text-red-400">Could not load projects.</p>
          ) : projects.length === 0 ? (
            <p className="px-2.5 text-xs text-notion-muted">No projects yet</p>
          ) : (
            projects.map((p) => (
              <NavLink
                key={p._id}
                to={`/projects/${p._id}`}
                onClick={onClose}
                className={({ isActive }) => `sidebar-item !min-h-[28px] ${isActive ? 'active' : ''}`}
              >
                <span aria-hidden="true" className="w-4 h-4 rounded-sm bg-notion-hover border border-notion-border flex items-center justify-center text-[9px] text-notion-muted font-semibold shrink-0">
                  {p.name?.[0]?.toUpperCase()}
                </span>
                <span className="truncate text-xs flex-1">{p.name}</span>
                {p.myRole === 'viewer' && <RoleChip role="viewer" />}
              </NavLink>
            ))
          )}
        </div>
      </nav>

      <div className="border-t border-notion-border p-2.5 shrink-0">
        <div className="flex items-center gap-2">
          <Avatar user={user} size={26} />
          <div className={`flex-1 min-w-0 ${labelClass}`}>
            <p className="text-xs font-medium text-notion-text truncate">{user?.name}</p>
            <p className="text-[10px] text-notion-muted truncate">{user?.email || user?.role}</p>
          </div>
          <button type="button" onClick={logout} aria-label="Log out" title="Log out" className="icon-btn !w-7 !h-7 hover:text-red-600">
            <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
