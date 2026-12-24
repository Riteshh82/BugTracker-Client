import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getBugs } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useAuth } from '../context/Authcontext.jsx';
import { idOf, isAssignee, isReporter, isWatcher } from '../utils/permissions';
import { PRIORITY_WEIGHT, TERMINAL_STATUSES, dueState } from '../utils/constants';
import { Avatar, DueBadge, EmptyState, PageHeader, PriorityChip, SeverityChip, StatusChip } from '../components/ui';

const TABS = [
  { key: 'assigned', label: 'Assigned to me' },
  { key: 'reported', label: 'Reported by me' },
  { key: 'watching', label: 'Watching' },
  { key: 'soon', label: 'Due soon' },
  { key: 'overdue', label: 'Overdue' },
];

function sortBugs(bugs) {
  return [...bugs].sort((a, b) => {
    const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
    const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
    if (aDue !== bDue) return aDue - bDue;
    const byPriority = (PRIORITY_WEIGHT[a.priority] ?? 9) - (PRIORITY_WEIGHT[b.priority] ?? 9);
    if (byPriority !== 0) return byPriority;
    return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
  });
}

export default function MyWork() {
  const { user } = useAuth();
  const [bugs, setBugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('assigned');

  const fetchBugs = useCallback(() => {
    setLoading(true);
    // The API scopes results to projects the caller can access; the
    // assigned/reported/watching split is derived client-side so it works
    // regardless of which convenience filters the server supports.
    getBugs({ limit: 500, sortBy: 'updatedAt', sortDir: 'desc' })
      .then((r) => { setBugs(r.data.bugs || []); setError(''); })
      .catch((err) => setError(apiErrorMessage(err, 'Could not load your work')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  const groups = useMemo(() => {
    const mine = (bug) => isAssignee(user, bug) || isReporter(user, bug) || isWatcher(user, bug);
    return {
      assigned: sortBugs(bugs.filter((b) => isAssignee(user, b))),
      reported: sortBugs(bugs.filter((b) => isReporter(user, b))),
      watching: sortBugs(bugs.filter((b) => isWatcher(user, b))),
      soon: sortBugs(bugs.filter((b) => mine(b) && dueState(b) === 'soon')),
      overdue: sortBugs(bugs.filter((b) => mine(b) && dueState(b) === 'overdue')),
    };
  }, [bugs, user]);

  const visible = groups[tab] || [];
  const openAssigned = groups.assigned.filter((b) => !TERMINAL_STATUSES.includes(b.status)).length;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <PageHeader
        title="My Work"
        subtitle={`${openAssigned} open bug${openAssigned !== 1 ? 's' : ''} assigned to you · ${groups.overdue.length} overdue`}
        actions={<Link to="/bugs/new" className="btn-primary btn-sm">New Bug</Link>}
      />

      <div role="tablist" aria-label="My work queues" className="flex flex-wrap gap-1 border-b border-notion-border">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`px-2.5 py-1.5 text-[13px] border-b-2 -mb-px transition-colors ${
              tab === key
                ? 'border-zinc-900 dark:border-zinc-100 text-notion-text font-medium'
                : 'border-transparent text-notion-muted hover:text-notion-text'
            }`}
          >
            {label}
            <span className="ml-1.5 text-[11px] text-notion-muted">{groups[key].length}</span>
            {key === 'overdue' && groups.overdue.length > 0 && (
              <span aria-hidden="true" className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-red-600 align-middle" />
            )}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchBugs} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-label="Loading your work" className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} aria-hidden="true" className="card h-12 animate-pulse bg-notion-hover" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title="Nothing here"
          message={
            tab === 'assigned'
              ? 'No bugs are assigned to you right now.'
              : tab === 'watching'
                ? 'You are not watching any bugs. Open a bug and choose Watch to follow it.'
                : tab === 'overdue'
                  ? 'Nothing overdue. Nice.'
                  : 'No bugs in this queue.'
          }
        />
      ) : (
        <div className="card p-0 overflow-x-auto">
          <table className="w-full">
            <caption className="sr-only">{TABS.find((t) => t.key === tab)?.label}</caption>
            <thead>
              <tr className="border-b border-notion-border">
                {['ID', 'Title', 'Project', 'Status', 'Priority', 'Severity', 'Assignee', 'Due'].map((label) => (
                  <th key={label} scope="col" className="table-header text-left px-3 py-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((bug) => (
                <tr key={bug._id} className="table-row">
                  <td className="px-3 py-2 text-xs font-mono text-notion-muted whitespace-nowrap">{bug.bugId}</td>
                  <td className="px-3 py-2 text-[13px] max-w-md">
                    <Link to={`/bugs/${bug._id}`} className="font-medium text-notion-text hover:underline line-clamp-1">
                      {bug.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-xs text-notion-muted whitespace-nowrap">
                    {bug.project?.name || (idOf(bug.project) ? 'Project' : '—')}
                  </td>
                  <td className="px-3 py-2"><StatusChip status={bug.status} /></td>
                  <td className="px-3 py-2"><PriorityChip priority={bug.priority} /></td>
                  <td className="px-3 py-2"><SeverityChip severity={bug.severity} /></td>
                  <td className="px-3 py-2">
                    {bug.assignedTo?.name ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-notion-muted">
                        <Avatar user={bug.assignedTo} size={20} />
                        <span className="truncate max-w-[8rem]">{bug.assignedTo.name}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-notion-muted italic">Unassigned</span>
                    )}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap"><DueBadge bug={bug} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
