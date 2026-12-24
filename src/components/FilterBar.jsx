import { useState, useRef, useEffect, useId } from 'react';
import { useFilters } from '../context/FilterContext';
import {
  PRIORITIES,
  STATUSES,
  BUG_TYPES,
  SEVERITIES,
  ENVIRONMENTS,
  SORT_OPTIONS,
  PRIORITY_COLORS,
  STATUS_COLORS,
  SEVERITY_COLORS,
} from '../utils/constants';

function useDismiss(ref, open, handler) {
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) handler(); };
    const onKey = (e) => { if (e.key === 'Escape') handler(); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, handler]);
}

function MultiSelect({ label, options, selected, onChange, colorMap }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuId = useId();
  useDismiss(ref, open, () => setOpen(false));
  const toggle = (val) =>
    onChange(selected.includes(val) ? selected.filter((v) => v !== val) : [...selected, val]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        className={`flex items-center gap-1.5 px-2.5 py-1 min-h-[28px] rounded-md border text-xs transition-colors ${
          selected.length > 0
            ? 'border-zinc-900 dark:border-zinc-100 bg-notion-hover text-notion-text font-medium'
            : 'border-notion-border bg-notion-surface text-notion-muted hover:text-notion-text'
        }`}
      >
        {label}
        {selected.length > 0 && (
          <span className="bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded px-1 text-[10px] font-bold">
            {selected.length}
          </span>
        )}
        <svg aria-hidden="true" className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          role="group"
          aria-label={`${label} filter`}
          className="absolute top-full mt-1 left-0 z-50 bg-notion-surface border border-notion-border rounded-lg shadow-lg min-w-[170px] py-1 max-h-72 overflow-y-auto"
        >
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={selected.includes(opt)}
              onClick={() => toggle(opt)}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 min-h-[28px] text-xs hover:bg-notion-hover transition-colors ${
                selected.includes(opt) ? 'text-notion-text font-medium' : 'text-notion-muted'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 ${
                  selected.includes(opt)
                    ? 'bg-zinc-900 border-zinc-900 dark:bg-zinc-100 dark:border-zinc-100'
                    : 'border-notion-border'
                }`}
              >
                {selected.includes(opt) && (
                  <svg className="w-2 h-2 text-white dark:text-zinc-900" fill="none" stroke="currentColor" viewBox="0 0 12 12">
                    <path d="M1 6l3.5 3.5L11 2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              {colorMap?.[opt] && (
                <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: colorMap[opt] }} />
              )}
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FilterBar({
  hideModule,
  hideFeature,
  bugCount,
  modules = [],
  features = [],
  members = [],
  showDue = false,
}) {
  const { filters, setFilter, resetFilters, hasActiveFilters } = useFilters();
  const searchId = useId();
  const moduleId = useId();
  const featureId = useId();
  const assigneeId = useId();
  const dueId = useId();
  const sortId = useId();

  // Local input value, debounced into the shared filter.
  const [searchInput, setSearchInput] = useState(filters.search);
  useEffect(() => { setSearchInput(filters.search); }, [filters.search]);
  useEffect(() => {
    if (searchInput === filters.search) return undefined;
    const t = setTimeout(() => setFilter('search', searchInput), 350);
    return () => clearTimeout(t);
  }, [searchInput, filters.search, setFilter]);

  const chips = [
    ...filters.priority.map((v) => ({ key: 'priority', val: v, label: v, color: PRIORITY_COLORS[v] })),
    ...filters.status.map((v) => ({ key: 'status', val: v, label: v, color: STATUS_COLORS[v] })),
    ...filters.severity.map((v) => ({ key: 'severity', val: v, label: v, color: SEVERITY_COLORS[v] })),
    ...filters.environment.map((v) => ({ key: 'environment', val: v, label: v })),
    ...filters.type.map((v) => ({ key: 'type', val: v, label: v })),
    ...filters.tags.map((v) => ({ key: 'tags', val: v, label: `#${v}` })),
  ];
  const removeChip = (key, val) => setFilter(key, filters[key].filter((v) => v !== val));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">Search bugs</label>
          <svg aria-hidden="true" className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-notion-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />
          </svg>
          <input
            id={searchId}
            type="search"
            className="input input-sm pl-7 w-48 max-w-[70vw]"
            placeholder="Search bugs…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <MultiSelect label="Status" options={STATUSES} selected={filters.status} onChange={(v) => setFilter('status', v)} colorMap={STATUS_COLORS} />
        <MultiSelect label="Priority" options={PRIORITIES} selected={filters.priority} onChange={(v) => setFilter('priority', v)} colorMap={PRIORITY_COLORS} />
        <MultiSelect label="Severity" options={SEVERITIES} selected={filters.severity} onChange={(v) => setFilter('severity', v)} colorMap={SEVERITY_COLORS} />
        <MultiSelect label="Environment" options={ENVIRONMENTS} selected={filters.environment} onChange={(v) => setFilter('environment', v)} />
        <MultiSelect label="Type" options={BUG_TYPES} selected={filters.type} onChange={(v) => setFilter('type', v)} />

        {members.length > 0 && (
          <>
            <label htmlFor={assigneeId} className="sr-only">Filter by assignee</label>
            <select id={assigneeId} className="input input-sm w-36" value={filters.assignedTo} onChange={(e) => setFilter('assignedTo', e.target.value)}>
              <option value="">All assignees</option>
              {members.map(({ user }) => (
                <option key={user._id} value={user._id}>{user.name}</option>
              ))}
            </select>
          </>
        )}

        {showDue && (
          <>
            <label htmlFor={dueId} className="sr-only">Filter by due date</label>
            <select id={dueId} className="input input-sm w-32" value={filters.due} onChange={(e) => setFilter('due', e.target.value)}>
              <option value="">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="soon">Due in 7 days</option>
              <option value="none">No due date</option>
            </select>
          </>
        )}

        {!hideModule && modules.length > 0 && (
          <>
            <label htmlFor={moduleId} className="sr-only">Filter by module</label>
            <select
              id={moduleId}
              className="input input-sm w-36"
              value={filters.module}
              onChange={(e) => { setFilter('module', e.target.value); setFilter('feature', ''); }}
            >
              <option value="">All modules</option>
              {modules.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
            </select>
          </>
        )}

        {!hideFeature && features.length > 0 && (
          <>
            <label htmlFor={featureId} className="sr-only">Filter by feature</label>
            <select id={featureId} className="input input-sm w-36" value={filters.feature} onChange={(e) => setFilter('feature', e.target.value)}>
              <option value="">All features</option>
              {features.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
            </select>
          </>
        )}

        <div className="ml-auto flex items-center gap-1.5 flex-wrap">
          <label htmlFor={sortId} className="sr-only">Sort bugs</label>
          <select id={sortId} className="input input-sm w-36" value={filters.sortBy} onChange={(e) => setFilter('sortBy', e.target.value)}>
            {SORT_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setFilter('sortDir', filters.sortDir === 'asc' ? 'desc' : 'asc')}
            aria-label={filters.sortDir === 'asc' ? 'Sort ascending, switch to descending' : 'Sort descending, switch to ascending'}
            className="btn-secondary btn-sm px-2"
          >
            <span aria-hidden="true">{filters.sortDir === 'asc' ? '↑' : '↓'}</span>
          </button>
          {bugCount !== undefined && (
            <span className="text-xs text-notion-muted whitespace-nowrap" role="status">
              {bugCount} bug{bugCount !== 1 ? 's' : ''}
            </span>
          )}
          {hasActiveFilters && (
            <button type="button" onClick={resetFilters} className="btn-ghost btn-sm text-red-600 dark:text-red-400">
              Reset
            </button>
          )}
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {chips.map((chip) => (
            <span
              key={`${chip.key}-${chip.val}`}
              className="inline-flex items-center gap-1 pl-1.5 pr-0.5 py-px rounded border border-notion-border bg-notion-hover text-[11px] text-notion-text"
            >
              {chip.color && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full" style={{ background: chip.color }} />}
              {chip.label}
              <button type="button" aria-label={`Remove ${chip.label} filter`} onClick={() => removeChip(chip.key, chip.val)} className="p-0.5 rounded hover:opacity-60">
                <svg aria-hidden="true" className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
