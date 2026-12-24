import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  bulkUpdateBugs,
  exportBugsCsv,
  getBugs,
  getFeatures,
  getModules,
  getProject,
  updateBug,
} from '../api';
import { apiErrorMessage } from '../api/axios';
import {
  filtersFromSearchParams,
  filtersToSearchParams,
  initialFilters,
  useFilters,
} from '../context/FilterContext';
import { useAuth } from '../context/Authcontext.jsx';
import FilterBar from '../components/FilterBar';
import ImportBugsModal from '../components/ImportBugsModal';
import { Avatar, DueBadge, PageHeader, RoleChip, SeverityChip } from '../components/ui';
import { timeAgo } from '../utils/helpers';
import { loadProjectMembers } from '../utils/members';
import {
  ENVIRONMENTS,
  PRIORITIES,
  SEVERITIES,
  allowedTransitions,
  dueState,
  statusOptions,
} from '../utils/constants';
import {
  CONTRIBUTE_REASON,
  EXPORT_REASON,
  STATUS_REASON,
  canChangeBugStatus,
  canExportBugs,
  canWriteBugs,
  projectRole,
} from '../utils/permissions';

const COLUMNS = [
  ['bugId', 'ID'],
  ['title', 'Title'],
  ['status', 'Status'],
  ['priority', 'Priority'],
  ['severity', 'Severity'],
  ['assignedTo', 'Assignee'],
  ['dueDate', 'Due'],
  ['createdAt', 'Reported'],
];

const savedViewsKey = (projectId) => `bugtrackr:savedViews:${projectId}`;

function loadSavedViews(projectId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(savedViewsKey(projectId)) || '[]');
    return Array.isArray(parsed) ? parsed.filter((v) => v?.name && v?.query !== undefined) : [];
  } catch {
    return [];
  }
}

export default function BugTable() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters, setFilter, setMany, resetFilters, hasActiveFilters, toQueryParams } = useFilters();
  const [bugs, setBugs] = useState([]);
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);
  const [showImport, setShowImport] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [bulk, setBulk] = useState({
    status: '', priority: '', severity: '', assignedTo: '', dueDate: '', environment: '', buildVersion: '',
  });
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFailures, setBulkFailures] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [savedViews, setSavedViews] = useState(() => loadSavedViews(projectId));
  const [viewName, setViewName] = useState('');
  const hydratedFor = useRef('');
  const lastWrittenParams = useRef('');

  const myRole = projectRole(user, project);
  const canWrite = canWriteBugs(user, project);
  const canExport = canExportBugs(user, project);

  // Hydrate filters from the URL once per project (shareable links), then
  // keep the URL in sync as filters change.
  useEffect(() => {
    if (hydratedFor.current === projectId) return;
    hydratedFor.current = projectId;
    lastWrittenParams.current = searchParams.toString();
    setMany({
      ...initialFilters,
      ...filtersFromSearchParams(searchParams),
      project: projectId,
    });
    setSavedViews(loadSavedViews(projectId));
    setSelected(new Set());
    getProject(projectId)
      .then((r) => {
        setProject(r.data.project);
        loadProjectMembers(projectId, r.data.project)
          .then((result) => {
            setMembers(result.members);
            if (result.myRole || result.permissions) {
              setProject((prev) => ({
                ...prev,
                myRole: result.myRole || prev?.myRole,
                permissions: result.permissions || prev?.permissions,
              }));
            }
          })
          .catch(() => setMembers([]));
      })
      .catch(() => setProject(null));
    getModules(projectId)
      .then((r) => setModules(r.data.modules || []))
      .catch((err) => toast.error(apiErrorMessage(err, 'Could not load modules')));
    // searchParams intentionally read once at hydration time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    if (hydratedFor.current !== projectId) return;
    const next = filtersToSearchParams(filters).toString();
    if (next !== searchParams.toString()) {
      lastWrittenParams.current = next;
      setSearchParams(next ? new URLSearchParams(next) : {}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, projectId]);

  // Back/forward or a pasted link: adopt URL filters we did not write.
  useEffect(() => {
    if (hydratedFor.current !== projectId) return;
    const current = searchParams.toString();
    if (current === lastWrittenParams.current) return;
    lastWrittenParams.current = current;
    setMany({
      ...initialFilters,
      ...filtersFromSearchParams(searchParams),
      project: projectId,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, projectId]);

  useEffect(() => {
    if (!filters.module) { setFeatures([]); return; }
    getFeatures(filters.module)
      .then((r) => setFeatures(r.data.features || []))
      .catch((err) => toast.error(apiErrorMessage(err, 'Could not load features')));
  }, [filters.module]);

  const fetchBugs = useCallback(() => {
    setLoading(true);
    const params = toQueryParams({ project: projectId });
    getBugs(params)
      .then((r) => { setBugs(r.data.bugs || []); setError(''); })
      .catch((err) => setError(apiErrorMessage(err, 'Failed to load bugs')))
      .finally(() => setLoading(false));
    // toQueryParams reads current filters; filters dep drives refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, projectId]);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  // Due window is relative, so it is applied client-side.
  const visibleBugs = useMemo(() => {
    if (!filters.due) return bugs;
    return bugs.filter((bug) => {
      if (filters.due === 'none') return !bug.dueDate;
      return dueState(bug) === filters.due;
    });
  }, [bugs, filters.due]);

  useEffect(() => {
    setSelected((prev) => {
      const visibleIds = new Set(visibleBugs.map((b) => b._id));
      const next = new Set([...prev].filter((id) => visibleIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [visibleBugs]);

  const handleInlineEdit = async (bug, field, value) => {
    const previous = bug[field];
    setBugs((prev) => prev.map((b) => (b._id === bug._id ? { ...b, [field]: value } : b)));
    try {
      await updateBug(bug._id, { [field]: value });
    } catch (err) {
      setBugs((prev) => prev.map((b) => (b._id === bug._id ? { ...b, [field]: previous } : b)));
      toast.error(apiErrorMessage(err, 'Update failed'));
    }
  };

  const handleSort = (key) => {
    if (filters.sortBy === key) setFilter('sortDir', filters.sortDir === 'asc' ? 'desc' : 'asc');
    else { setFilter('sortBy', key); setFilter('sortDir', 'asc'); }
  };

  const toggleSelected = (bugId) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(bugId)) next.delete(bugId);
      else next.add(bugId);
      return next;
    });

  const allVisibleSelected =
    visibleBugs.length > 0 && visibleBugs.every((b) => selected.has(b._id));
  const toggleSelectAll = () =>
    setSelected(allVisibleSelected ? new Set() : new Set(visibleBugs.map((b) => b._id)));

  const selectedBugs = visibleBugs.filter((b) => selected.has(b._id));

  // Status moves legal for every selected bug (workflow + role aware).
  const bulkStatusOptions = useMemo(() => {
    if (selectedBugs.length === 0) return [];
    let common = null;
    selectedBugs.forEach((bug) => {
      const allowed = new Set(allowedTransitions(bug.status, myRole));
      common = common === null ? allowed : new Set([...common].filter((s) => allowed.has(s)));
    });
    return [...(common || [])];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, visibleBugs, myRole]);

  const applyBulk = async () => {
    const updates = {};
    Object.entries(bulk).forEach(([field, value]) => {
      if (value === '__none') updates[field] = null;
      else if (value !== '') updates[field] = value;
    });
    if (Object.keys(updates).length === 0) {
      toast.error('Choose at least one field to update');
      return;
    }
    setBulkBusy(true);
    setBulkFailures([]);
    try {
      const res = await bulkUpdateBugs([...selected], updates);
      const failed = res.data.failed || [];
      const updatedCount = res.data.updated ?? selected.size - failed.length;
      if (updatedCount > 0) toast.success(`Updated ${updatedCount} bug${updatedCount !== 1 ? 's' : ''}`);
      if (failed.length > 0) {
        setBulkFailures(failed);
        toast.error(`${failed.length} bug${failed.length !== 1 ? 's' : ''} could not be updated`);
        setSelected(new Set(failed.map((f) => f.id)));
      } else {
        setSelected(new Set());
      }
      setBulk({ status: '', priority: '', severity: '', assignedTo: '', dueDate: '', environment: '', buildVersion: '' });
      fetchBugs();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Bulk update failed'));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = toQueryParams({ project: projectId });
      if (filters.due) params.due = filters.due;
      const res = await exportBugsCsv(params);
      const disposition = res.headers?.['content-disposition'] || '';
      const match = /filename="?([^";]+)"?/i.exec(disposition);
      const filename = match?.[1] || `bugs-${project?.name || projectId}.csv`.replace(/\s+/g, '-');
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('CSV export downloaded');
    } catch (err) {
      // Error bodies arrive as blobs too; try to read the JSON message.
      let message = 'CSV export failed';
      try {
        const text = await err?.response?.data?.text?.();
        if (text) message = JSON.parse(text)?.message || message;
      } catch { /* keep fallback */ }
      toast.error(message);
    } finally {
      setExporting(false);
    }
  };

  const persistViews = (views) => {
    setSavedViews(views);
    try { localStorage.setItem(savedViewsKey(projectId), JSON.stringify(views)); } catch { /* ignore */ }
  };

  const saveCurrentView = () => {
    const name = viewName.trim();
    if (!name) { toast.error('Name the view first'); return; }
    const query = filtersToSearchParams(filters).toString();
    persistViews([...savedViews.filter((v) => v.name !== name), { name, query }]);
    setViewName('');
    toast.success(`View “${name}” saved`);
  };

  const applyView = (query) => {
    setMany({
      ...initialFilters,
      ...filtersFromSearchParams(new URLSearchParams(query)),
      project: projectId,
    });
  };

  const builtInViews = [
    { name: 'All bugs', query: '' },
    { name: 'Assigned to me', query: user?._id ? `assignedTo=${user._id}` : '' },
    { name: 'Ready for retest', query: 'status=Ready+for+Retest' },
    { name: 'Critical severity', query: 'severity=Critical' },
    { name: 'Overdue', query: 'due=overdue' },
  ];

  const bugLabelById = (id) => bugs.find((b) => b._id === id)?.bugId || id;

  return (
    <div className="max-w-7xl mx-auto space-y-3">
      <PageHeader
        title={
          <>
            Bug Table
            {project?.name && <span className="text-notion-muted font-normal"> — {project.name}</span>}
          </>
        }
        subtitle={myRole ? undefined : 'Track, filter and bulk-update bugs in this project'}
        actions={
          <>
            {myRole && <RoleChip role={myRole} />}
            <button
              type="button"
              onClick={handleExport}
              disabled={!canExport || exporting}
              title={canExport ? 'Download the filtered bugs as CSV' : EXPORT_REASON}
              className="btn-secondary btn-sm"
            >
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              disabled={!canWrite}
              title={canWrite ? undefined : CONTRIBUTE_REASON}
              className="btn-secondary btn-sm"
            >
              Import Excel
            </button>
            <button
              type="button"
              onClick={() => navigate(`/bugs/new?project=${projectId}`)}
              disabled={!canWrite}
              title={canWrite ? undefined : CONTRIBUTE_REASON}
              className="btn-primary btn-sm"
            >
              New Bug
            </button>
          </>
        }
      />

      {myRole === 'viewer' && (
        <p role="status" className="notice-banner">
          You have viewer access to this project — everything here is read-only.
        </p>
      )}

      {/* Saved views */}
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Saved views">
        {builtInViews.map((view) => (
          <button key={view.name} type="button" onClick={() => applyView(view.query)} className="btn-ghost btn-sm border border-notion-border">
            {view.name}
          </button>
        ))}
        {savedViews.map((view) => (
          <span key={view.name} className="inline-flex items-center rounded-md border border-notion-border bg-notion-surface">
            <button type="button" onClick={() => applyView(view.query)} className="btn-ghost btn-sm">
              {view.name}
            </button>
            <button
              type="button"
              aria-label={`Delete saved view ${view.name}`}
              onClick={() => persistViews(savedViews.filter((v) => v.name !== view.name))}
              className="px-1.5 text-notion-muted hover:text-red-600"
            >
              ×
            </button>
          </span>
        ))}
        <span className="inline-flex items-center gap-1 ml-auto">
          <label htmlFor="save-view-name" className="sr-only">Name for the current view</label>
          <input
            id="save-view-name"
            className="input input-sm w-36"
            placeholder="Save current view…"
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') saveCurrentView(); }}
          />
          <button type="button" onClick={saveCurrentView} className="btn-secondary btn-sm">Save view</button>
        </span>
      </div>

      <FilterBar
        hideModule={false}
        modules={modules}
        features={features}
        members={members}
        showDue
        bugCount={visibleBugs.length}
      />

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchBugs} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      {bulkFailures.length > 0 && (
        <div role="alert" className="error-banner !items-start">
          <div>
            <p className="font-medium">Some bugs were not updated:</p>
            <ul className="list-disc pl-4 mt-1 space-y-0.5 text-xs">
              {bulkFailures.map((failure) => (
                <li key={failure.id}>
                  <span className="font-mono">{bugLabelById(failure.id)}</span> — {failure.message}
                </li>
              ))}
            </ul>
          </div>
          <button type="button" onClick={() => setBulkFailures([])} className="btn-secondary btn-sm shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="sticky top-0 z-20 card !py-2.5 flex flex-wrap items-end gap-2 shadow-md"
        >
          <p className="text-[13px] font-medium text-notion-text pb-1.5" role="status">
            {selected.size} selected
          </p>
          <div>
            <label htmlFor="bulk-status" className="label">Status</label>
            <select
              id="bulk-status"
              className="input input-sm w-36"
              value={bulk.status}
              disabled={!canWrite || bulkStatusOptions.length === 0}
              title={bulkStatusOptions.length === 0 ? 'No single status move is legal for every selected bug' : undefined}
              onChange={(e) => setBulk((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="">No change</option>
              {bulkStatusOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bulk-priority" className="label">Priority</label>
            <select id="bulk-priority" className="input input-sm w-28" value={bulk.priority} disabled={!canWrite}
              onChange={(e) => setBulk((p) => ({ ...p, priority: e.target.value }))}>
              <option value="">No change</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bulk-severity" className="label">Severity</label>
            <select id="bulk-severity" className="input input-sm w-28" value={bulk.severity} disabled={!canWrite}
              onChange={(e) => setBulk((p) => ({ ...p, severity: e.target.value }))}>
              <option value="">No change</option>
              {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bulk-assignee" className="label">Assignee</label>
            <select id="bulk-assignee" className="input input-sm w-36" value={bulk.assignedTo} disabled={!canWrite}
              onChange={(e) => setBulk((p) => ({ ...p, assignedTo: e.target.value }))}>
              <option value="">No change</option>
              <option value="__none">Unassign</option>
              {members.map(({ user: member }) => (
                <option key={member._id} value={member._id}>{member.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bulk-environment" className="label">Environment</label>
            <select id="bulk-environment" className="input input-sm w-32" value={bulk.environment} disabled={!canWrite}
              onChange={(e) => setBulk((p) => ({ ...p, environment: e.target.value }))}>
              <option value="">No change</option>
              {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bulk-due" className="label">Due date</label>
            <input id="bulk-due" type="date" className="input input-sm w-36" value={bulk.dueDate} disabled={!canWrite}
              onChange={(e) => setBulk((p) => ({ ...p, dueDate: e.target.value }))} />
          </div>
          <div>
            <label htmlFor="bulk-build" className="label">Build</label>
            <input id="bulk-build" className="input input-sm w-28" placeholder="No change" value={bulk.buildVersion} disabled={!canWrite}
              onChange={(e) => setBulk((p) => ({ ...p, buildVersion: e.target.value }))} />
          </div>
          <div className="flex gap-1.5 pb-0.5">
            <button type="button" onClick={applyBulk} disabled={!canWrite || bulkBusy} className="btn-primary btn-sm"
              title={canWrite ? undefined : CONTRIBUTE_REASON}>
              {bulkBusy ? 'Updating…' : 'Apply'}
            </button>
            <button type="button" onClick={() => setSelected(new Set())} className="btn-ghost btn-sm">
              Clear
            </button>
          </div>
          {bulkStatusOptions.length === 0 && (
            <p className="w-full text-[11px] text-notion-muted">
              No single status move is legal for every selected bug, so status is disabled for this selection.
            </p>
          )}
        </div>
      )}

      <div className="card p-0 overflow-x-auto">
        <table className="w-full">
          <caption className="sr-only">Bugs in this project. Activate a column heading to sort.</caption>
          <thead>
            <tr className="border-b border-notion-border bg-notion-hover/50">
              <th scope="col" className="px-3 py-2 w-8">
                <label className="sr-only" htmlFor="select-all-bugs">Select all visible bugs</label>
                <input
                  id="select-all-bugs"
                  type="checkbox"
                  className="accent-zinc-900 dark:accent-zinc-100"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  disabled={visibleBugs.length === 0}
                />
              </th>
              {COLUMNS.map(([key, label]) => {
                const sorted = filters.sortBy === key;
                return (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={sorted ? (filters.sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className="table-header text-left px-3 py-1"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(key)}
                      aria-label={`Sort by ${label}${sorted ? `, currently ${filters.sortDir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
                      className="inline-flex items-center gap-1 min-h-[28px] uppercase tracking-wide hover:text-notion-text transition-colors"
                    >
                      {label}
                      <svg aria-hidden="true" className={`w-3 h-3 transition-transform ${sorted && filters.sortDir === 'desc' ? 'rotate-180' : ''} ${sorted ? 'text-notion-text' : 'opacity-30'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="px-3 py-10 text-center">
                  <span role="status" className="text-xs text-notion-muted">Loading bugs…</span>
                </td>
              </tr>
            ) : visibleBugs.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-14 px-4">
                  <p className="text-notion-muted text-[13px] mb-3">
                    {hasActiveFilters ? 'No bugs match the current filters.' : 'No bugs yet in this project.'}
                  </p>
                  {hasActiveFilters ? (
                    <button type="button" onClick={resetFilters} className="btn-secondary btn-sm">Clear filters</button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate(`/bugs/new?project=${projectId}`)}
                      disabled={!canWrite}
                      title={canWrite ? undefined : CONTRIBUTE_REASON}
                      className="btn-primary btn-sm"
                    >
                      Report the first bug
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              visibleBugs.map((bug) => {
                const editable = canChangeBugStatus(user, bug, project);
                const isSelected = selected.has(bug._id);
                return (
                  <tr key={bug._id} className={`table-row ${isSelected ? 'bg-blue-600/5' : ''}`}>
                    <td className="px-3 py-2">
                      <label className="sr-only" htmlFor={`select-${bug._id}`}>
                        Select {bug.bugId} {bug.title}
                      </label>
                      <input
                        id={`select-${bug._id}`}
                        type="checkbox"
                        className="accent-zinc-900 dark:accent-zinc-100"
                        checked={isSelected}
                        onChange={() => toggleSelected(bug._id)}
                      />
                    </td>
                    <td className="px-3 py-2 text-xs font-mono text-notion-muted whitespace-nowrap">{bug.bugId}</td>
                    <td className="px-3 py-2 text-[13px] max-w-xs">
                      <Link to={`/bugs/${bug._id}`} className="font-medium text-notion-text hover:underline line-clamp-2">
                        {bug.title}
                      </Link>
                      <span className="block text-[11px] text-notion-muted">
                        {bug.type}
                        {bug.environment ? ` · ${bug.environment}` : ''}
                        {bug.buildVersion ? ` · ${bug.buildVersion}` : ''}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <label htmlFor={`status-${bug._id}`} className="sr-only">Status for {bug.title}</label>
                      <select
                        id={`status-${bug._id}`}
                        className="input input-sm w-36"
                        value={bug.status}
                        disabled={!editable}
                        title={editable ? undefined : STATUS_REASON}
                        onChange={(e) => handleInlineEdit(bug, 'status', e.target.value)}
                      >
                        {statusOptions(bug.status, myRole).map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <label htmlFor={`priority-${bug._id}`} className="sr-only">Priority for {bug.title}</label>
                      <select
                        id={`priority-${bug._id}`}
                        className="input input-sm w-24"
                        value={bug.priority}
                        disabled={!editable}
                        title={editable ? undefined : STATUS_REASON}
                        onChange={(e) => handleInlineEdit(bug, 'priority', e.target.value)}
                      >
                        {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      {bug.severity ? <SeverityChip severity={bug.severity} /> : <span className="text-notion-muted text-xs">—</span>}
                    </td>
                    <td className="px-3 py-2">
                      {bug.assignedTo?.name ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-notion-muted">
                          <Avatar user={bug.assignedTo} size={20} />
                          <span className="truncate max-w-[7rem]">{bug.assignedTo.name}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-notion-muted italic">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap"><DueBadge bug={bug} /></td>
                    <td className="px-3 py-2 text-xs text-notion-muted whitespace-nowrap">{timeAgo(bug.createdAt)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ImportBugsModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={fetchBugs}
        projectId={projectId}
        projectName={project?.name}
      />
    </div>
  );
}
