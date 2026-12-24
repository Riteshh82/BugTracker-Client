import { useEffect, useCallback, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getBugs, updateBug, getModules, getFeatures, getProject } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useFilters } from '../context/FilterContext';
import { useAuth } from '../context/Authcontext.jsx';
import FilterBar from '../components/FilterBar';
import ImportBugsModal from '../components/ImportBugsModal';
import { typeClass, timeAgo } from '../utils/helpers';
import { canChangeBugStatus, canContribute, STATUS_REASON, CONTRIBUTE_REASON } from '../utils/permissions';
import toast from 'react-hot-toast';

const PRIORITIES = ['Blocker', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'Reopened'];
const COLUMNS = [['bugId','ID'],['title','Title'],['priority','Priority'],['status','Status'],['type','Type'],['assignedTo','Assignee'],['createdAt','Reported']];

export default function BugTable() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { filters, setFilter, setMany, resetFilters, hasActiveFilters, toQueryParams } = useFilters();
  const [bugs, setBugs] = useState([]);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    // Scope filters to this project; clear module/feature from other projects.
    setMany({ project: projectId, module: '', feature: '' });
    getProject(projectId).then(r => setProject(r.data.project)).catch(() => setProject(null));
    getModules(projectId)
      .then(r => setModules(r.data.modules || []))
      .catch(err => toast.error(apiErrorMessage(err, 'Could not load modules')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    if (!filters.module) { setFeatures([]); return; }
    getFeatures(filters.module)
      .then(r => setFeatures(r.data.features || []))
      .catch(err => toast.error(apiErrorMessage(err, 'Could not load features')));
  }, [filters.module]);

  const fetchBugs = useCallback(() => {
    setLoading(true);
    const params = toQueryParams({ project: projectId });
    getBugs(params)
      .then(r => { setBugs(r.data.bugs || []); setError(''); })
      .catch(err => setError(apiErrorMessage(err, 'Failed to load bugs')))
      .finally(() => setLoading(false));
    // toQueryParams reads current filters; filters dep below drives refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, projectId]);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  const handleInlineEdit = async (bug, field, value) => {
    const previous = bug[field];
    setBugs(prev => prev.map(b => b._id === bug._id ? { ...b, [field]: value } : b));
    try {
      await updateBug(bug._id, { [field]: value });
    } catch (err) {
      setBugs(prev => prev.map(b => b._id === bug._id ? { ...b, [field]: previous } : b));
      toast.error(apiErrorMessage(err, 'Update failed'));
    }
  };

  const handleSort = (key) => {
    if (filters.sortBy === key) setFilter('sortDir', filters.sortDir === 'asc' ? 'desc' : 'asc');
    else { setFilter('sortBy', key); setFilter('sortDir', 'asc'); }
  };

  const canImport = canContribute(user, project);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-bold text-notion-text">Bug Table{project?.name ? <span className="text-notion-muted font-medium"> — {project.name}</span> : null}</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            disabled={!canImport}
            title={canImport ? undefined : CONTRIBUTE_REASON}
            className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 text-xs font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
            Import Excel
          </button>
          <button type="button" onClick={() => navigate(`/bugs/new?project=${projectId}`)} className="btn-primary btn-sm">
            <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Report Bug
          </button>
        </div>
      </div>

      <FilterBar hideModule={false} modules={modules} features={features} bugCount={bugs.length} />

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchBugs} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      <div className="card p-0 overflow-x-auto">
        <table className="w-full">
          <caption className="sr-only">Bugs in this project. Activate a column heading to sort.</caption>
          <thead>
            <tr className="border-b border-notion-border">
              {COLUMNS.map(([key, label]) => {
                const sorted = filters.sortBy === key;
                return (
                  <th key={key} scope="col" aria-sort={sorted ? (filters.sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className="table-header text-left px-4 py-2">
                    <button type="button" onClick={() => handleSort(key)}
                      aria-label={`Sort by ${label}${sorted ? `, currently ${filters.sortDir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
                      className="inline-flex items-center gap-1 min-h-[36px] uppercase tracking-wider hover:text-notion-text transition-colors">
                      {label}
                      <svg aria-hidden="true" className={`w-3 h-3 transition-transform ${sorted && filters.sortDir === 'desc' ? 'rotate-180' : ''} ${sorted ? 'text-notion-accent' : 'opacity-30'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
              <tr><td colSpan={7} className="px-4 py-10 text-center">
                <span role="status" className="text-sm text-notion-muted">Loading bugs...</span>
              </td></tr>
            ) : bugs.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-16 px-4">
                <p className="text-notion-muted mb-4">
                  {hasActiveFilters ? 'No bugs match the current filters.' : 'No bugs yet in this project.'}
                </p>
                {hasActiveFilters ? (
                  <button type="button" onClick={resetFilters} className="btn-secondary btn-sm">Clear filters</button>
                ) : (
                  <button type="button" onClick={() => navigate(`/bugs/new?project=${projectId}`)} className="btn-primary btn-sm">Report the first bug</button>
                )}
              </td></tr>
            ) : bugs.map((bug, i) => {
              const editable = canChangeBugStatus(user, bug, project);
              return (
                <motion.tr key={bug._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 10) * 0.02 }} className="table-row">
                  <td className="px-4 py-3 text-xs font-mono text-notion-muted">{bug.bugId}</td>
                  <td className="px-4 py-3 text-sm max-w-xs">
                    <Link to={`/bugs/${bug._id}`} className="font-medium text-notion-text hover:text-notion-accent hover:underline line-clamp-2">
                      {bug.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <label htmlFor={`priority-${bug._id}`} className="sr-only">Priority for {bug.title}</label>
                    <select id={`priority-${bug._id}`} className="input input-sm w-28" value={bug.priority}
                      disabled={!editable} title={editable ? undefined : STATUS_REASON}
                      onChange={e => handleInlineEdit(bug, 'priority', e.target.value)}>
                      {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <label htmlFor={`status-${bug._id}`} className="sr-only">Status for {bug.title}</label>
                    <select id={`status-${bug._id}`} className="input input-sm w-32" value={bug.status}
                      disabled={!editable} title={editable ? undefined : STATUS_REASON}
                      onChange={e => handleInlineEdit(bug, 'status', e.target.value)}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3"><span className={typeClass(bug.type)}>{bug.type}</span></td>
                  <td className="px-4 py-3 text-xs text-notion-muted">{bug.assignedTo?.name || <span className="italic">Unassigned</span>}</td>
                  <td className="px-4 py-3 text-xs text-notion-muted whitespace-nowrap">{timeAgo(bug.createdAt)}</td>
                </motion.tr>
              );
            })}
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
