import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBugs, getProjects } from '../api';
import useModalA11y from '../hooks/useModalA11y';
import { StatusChip } from './ui';

export const OPEN_PALETTE_EVENT = 'bugtrackr:open-command-palette';
export const openCommandPalette = () =>
  window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT));

const ACTIONS = [
  { id: 'action-new-bug', label: 'New bug', hint: 'Report a bug', to: '/bugs/new' },
  { id: 'action-dashboard', label: 'Go to Dashboard', hint: 'Overview and analytics', to: '/dashboard' },
  { id: 'action-my-work', label: 'Go to My Work', hint: 'Assigned, reported, watching', to: '/my-work' },
  { id: 'action-inbox', label: 'Go to Inbox', hint: 'Notifications', to: '/inbox' },
  { id: 'action-projects', label: 'Go to Projects', hint: 'All projects', to: '/projects' },
  { id: 'action-trash', label: 'Go to Trash', hint: 'Deleted bugs', to: '/trash' },
  { id: 'action-settings', label: 'Go to Settings', hint: 'Profile, members, audit', to: '/settings' },
];

/**
 * ⌘K / Ctrl+K palette: search projects and bugs (by id or title via the
 * bugs search API) plus quick navigation actions. Full keyboard support
 * with a listbox pattern.
 */
export default function CommandPalette() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const [bugs, setBugs] = useState([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef(null);
  const dialogRef = useModalA11y(open, () => setOpen(false));

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setBugs([]);
    setActiveIndex(0);
    getProjects()
      .then((r) => setProjects(r.data.projects || []))
      .catch(() => setProjects([]));
  }, [open]);

  // Debounced bug search by id/title.
  useEffect(() => {
    if (!open) return undefined;
    const q = query.trim();
    if (q.length < 2) {
      setBugs([]);
      setSearching(false);
      return undefined;
    }
    setSearching(true);
    let cancelled = false;
    const t = setTimeout(() => {
      getBugs({ search: q, limit: 8 })
        .then((r) => { if (!cancelled) setBugs(r.data.bugs || []); })
        .catch(() => { if (!cancelled) setBugs([]); })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, query]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const actionItems = ACTIONS.filter(
      (a) => !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
    ).map((a) => ({ ...a, group: 'Actions' }));
    const projectItems = projects
      .filter((p) => !q || p.name?.toLowerCase().includes(q))
      .slice(0, q ? 6 : 5)
      .map((p) => ({
        id: `project-${p._id}`,
        label: p.name,
        hint: p.myRole ? `Project · ${p.myRole}` : 'Project',
        to: `/projects/${p._id}`,
        group: 'Projects',
      }));
    const bugItems = bugs.map((bug) => ({
      id: `bug-${bug._id}`,
      label: bug.title,
      hint: `${bug.bugId || ''}${bug.project?.name ? ` · ${bug.project.name}` : ''}`,
      to: `/bugs/${bug._id}`,
      group: 'Bugs',
      status: bug.status,
    }));
    return [...bugItems, ...projectItems, ...actionItems];
  }, [query, projects, bugs]);

  useEffect(() => { setActiveIndex(0); }, [items.length, query]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const choose = useCallback(
    (item) => {
      if (!item) return;
      setOpen(false);
      navigate(item.to);
    },
    [navigate]
  );

  const onInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(items[activeIndex]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(items.length - 1);
    }
  };

  if (!open) return null;

  let lastGroup = null;
  return (
    <div className="modal-overlay !items-start pt-[12vh]" onClick={() => setOpen(false)}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        tabIndex={-1}
        className="modal-box max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 border-b border-notion-border">
          <svg aria-hidden="true" className="w-4 h-4 text-notion-muted shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />
          </svg>
          <label htmlFor="command-palette-input" className="sr-only">
            Search projects, bugs and actions
          </label>
          <input
            id="command-palette-input"
            data-autofocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={items[activeIndex] ? `palette-${items[activeIndex].id}` : undefined}
            autoComplete="off"
            placeholder="Search bugs by ID or title, projects, actions…"
            className="flex-1 bg-transparent py-3 text-sm text-notion-text placeholder-notion-muted focus:outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
          />
          <span className="kbd" aria-hidden="true">esc</span>
        </div>

        <div
          ref={listRef}
          id="command-palette-list"
          role="listbox"
          aria-label="Results"
          className="max-h-[50vh] overflow-y-auto py-1.5"
        >
          {searching && (
            <p role="status" className="px-3 py-2 text-xs text-notion-muted">Searching bugs…</p>
          )}
          {!searching && items.length === 0 && (
            <p role="status" className="px-3 py-6 text-center text-xs text-notion-muted">
              No results for “{query}”.
            </p>
          )}
          {items.map((item, index) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            const active = index === activeIndex;
            return (
              <div key={item.id}>
                {showGroup && (
                  <p aria-hidden="true" className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-notion-muted">
                    {item.group}
                  </p>
                )}
                <button
                  type="button"
                  id={`palette-${item.id}`}
                  data-index={index}
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(item)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] ${
                    active ? 'bg-notion-hover text-notion-text' : 'text-notion-muted'
                  }`}
                >
                  <span className="flex-1 min-w-0 truncate">
                    <span className={active ? 'font-medium' : ''}>{item.label}</span>
                    {item.hint && <span className="text-notion-muted"> · {item.hint}</span>}
                  </span>
                  {item.status && <StatusChip status={item.status} />}
                </button>
              </div>
            );
          })}
        </div>
        <p className="px-3 py-2 border-t border-notion-border text-[11px] text-notion-muted">
          <span className="kbd">↑</span> <span className="kbd">↓</span> navigate ·{' '}
          <span className="kbd">Enter</span> open
        </p>
      </div>
    </div>
  );
}
