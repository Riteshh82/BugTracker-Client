import { NavLink } from "react-router-dom";
import { useState, useEffect } from "react";
import { useAuth } from "../../context/Authcontext.jsx";
import { getProjects } from "../../api";
import { initials, avatarColor } from "../../utils/helpers";

const Icon = ({ path }) => (
  <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
  </svg>
);

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { to: "/projects", label: "Projects", icon: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" },
  { to: "/bugs/new", label: "Report Bug", icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" },
  { to: "/trash", label: "Trash", icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" },
  { to: "/profile", label: "Profile", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
];

export default function Sidebar({ open = false, onClose }) {
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState([]);
  const [projectsError, setProjectsError] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    getProjects()
      .then((r) => setProjects(r.data.projects || []))
      .catch(() => setProjectsError(true));
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const bg = avatarColor(user?.name || "");
  const ini = initials(user?.name || "");
  // Collapsed rail only applies on desktop; the mobile drawer is full width.
  const labelClass = collapsed ? "md:hidden" : "";

  return (
    <aside
      aria-label="Primary"
      className={`bg-notion-surface border-r border-notion-border flex flex-col overflow-hidden shrink-0 z-40
        fixed inset-y-0 left-0 w-60 transition-transform duration-200
        ${open ? 'translate-x-0' : '-translate-x-full'}
        md:static md:translate-x-0 ${collapsed ? 'md:w-16' : 'md:w-60'}`}
    >
      <div className="flex items-center gap-3 px-4 py-4 border-b border-notion-border">
        <div aria-hidden="true" className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        </div>
        <span className={`font-bold text-notion-text text-base tracking-tight ${labelClass}`}>BugTrackr</span>
        <button
          type="button"
          onClick={() => setCollapsed((p) => !p)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="icon-btn ml-auto hidden md:inline-flex"
        >
          <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={collapsed ? "M13 5l7 7-7 7M5 5l7 7-7 7" : "M11 19l-7-7 7-7m8 14l-7-7 7-7"} />
          </svg>
        </button>
        <button type="button" onClick={onClose} aria-label="Close navigation menu" className="icon-btn ml-auto md:hidden">
          <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            aria-label={item.label}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
          >
            <Icon path={item.icon} />
            <span className={labelClass}>{item.label}</span>
          </NavLink>
        ))}

        <div className={`pt-4 ${labelClass}`}>
          <p className="label px-3 mb-2">Projects</p>
          {projectsError ? (
            <p className="px-3 text-xs text-red-600 dark:text-red-400">Could not load projects.</p>
          ) : projects.length === 0 ? (
            <p className="px-3 text-xs text-notion-muted">No projects yet</p>
          ) : projects.map((p) => (
            <NavLink
              key={p._id}
              to={`/projects/${p._id}`}
              onClick={onClose}
              className={({ isActive }) => `sidebar-item ${isActive ? "active" : ""}`}
            >
              <span aria-hidden="true" className="w-4 h-4 rounded bg-notion-accent/30 flex items-center justify-center text-[9px] text-notion-accent font-bold shrink-0">
                {p.name?.[0]?.toUpperCase()}
              </span>
              <span className="truncate text-xs">{p.name}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="border-t border-notion-border p-3">
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ background: bg }}>
            {ini}
          </div>
          <div className={`flex-1 min-w-0 ${labelClass}`}>
            <p className="text-xs font-medium text-notion-text truncate">{user?.name}</p>
            <p className="text-[10px] text-notion-muted truncate">{user?.role}</p>
          </div>
          <button type="button" onClick={logout} aria-label="Log out" title="Log out" className="icon-btn hover:text-red-500">
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
