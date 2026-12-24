import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getBugs, restoreBug, permanentlyDeleteBug } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useAuth } from '../context/Authcontext.jsx';
import { isAdmin, isReporter, EDIT_BUG_REASON } from '../utils/permissions';
import { timeAgo } from '../utils/helpers';
import { PageHeader, PriorityChip, SeverityChip, StatusChip, EmptyState } from '../components/ui';
import ConfirmModal from '../components/ConfirmModal';
import toast from 'react-hot-toast';

export default function Trash() {
  const { user } = useAuth();
  const [bugs, setBugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchTrashed = useCallback(() => {
    setLoading(true);
    getBugs({ isDeleted: true, limit: 100 })
      .then(r => { setBugs(r.data.bugs || []); setError(''); })
      .catch(err => setError(apiErrorMessage(err, 'Failed to load trash')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchTrashed(); }, [fetchTrashed]);

  const canRestore = (bug) =>
    !bug.createdBy || isAdmin(user) || isReporter(user, bug);

  const handleRestore = async (bug) => {
    setPendingId(bug._id);
    try {
      await restoreBug(bug._id);
      setBugs(prev => prev.filter(b => b._id !== bug._id));
      toast.success('Bug restored');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Restore failed'));
    } finally {
      setPendingId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await permanentlyDeleteBug(deleteTarget._id);
      setBugs(prev => prev.filter(b => b._id !== deleteTarget._id));
      toast.success('Bug permanently deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Delete failed'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto" aria-busy={loading}>
      <div className="mb-4">
        <PageHeader
          title="Trash"
          subtitle="Soft-deleted bugs — restore them if they were removed by mistake"
          actions={!loading && (
            <span className="text-xs text-notion-muted" role="status">
              {bugs.length} item{bugs.length !== 1 ? 's' : ''}
            </span>
          )}
        />
      </div>

      {error && (
        <div role="alert" className="error-banner mb-4">
          <span>{error}</span>
          <button type="button" onClick={fetchTrashed} disabled={loading} className="btn-secondary btn-sm shrink-0">
            {loading ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-label="Loading trash" className="space-y-2">
          <span className="sr-only">Loading trash…</span>
          {[1, 2, 3, 4].map(i => (
            <div key={i} aria-hidden="true" className="card skeleton h-[68px]" />
          ))}
        </div>
      ) : bugs.length === 0 && !error ? (
        <EmptyState
          title="Trash is empty"
          message="Deleted bugs will appear here so you can restore them."
          action={<Link to="/projects" className="btn-secondary btn-sm">Browse projects</Link>}
        />
      ) : (
        <ul className="space-y-2" aria-label="Deleted bugs">
          {bugs.map((bug, i) => (
            <li
              key={bug._id}
              className="card card-hover flex flex-wrap items-center gap-3 animate-rise"
              style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
            >
              <div className="flex-1 min-w-[220px]">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="text-xs font-mono text-notion-muted">{bug.bugId}</span>
                  <PriorityChip priority={bug.priority} />
                  <SeverityChip severity={bug.severity} />
                  <StatusChip status={bug.status} />
                </div>
                <p className="text-sm font-medium text-notion-text truncate">{bug.title}</p>
                <p className="text-xs text-notion-muted mt-0.5">
                  Deleted {bug.deletedAt ? timeAgo(bug.deletedAt) : 'recently'}
                  {bug.project?.name ? ` · ${bug.project.name}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link to={`/bugs/${bug._id}`} className="btn-ghost btn-sm">View</Link>
                <button
                  type="button"
                  onClick={() => handleRestore(bug)}
                  disabled={pendingId === bug._id || !canRestore(bug)}
                  title={!canRestore(bug) ? EDIT_BUG_REASON : undefined}
                  className="btn-secondary btn-sm"
                >
                  {pendingId === bug._id ? (
                    <><span aria-hidden="true" className="spinner" /> Restoring…</>
                  ) : 'Restore'}
                </button>
                {(isAdmin(user) || bug.project?.owner === user?._id) && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(bug)}
                    className="btn-danger btn-sm"
                  >
                    Delete forever
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        title="Permanently delete bug?"
        message={deleteTarget
          ? `${deleteTarget.bugId} “${deleteTarget.title}” will be permanently deleted. This cannot be undone.`
          : ''}
        confirmLabel="Delete forever"
        loading={deleting}
        danger
      />
    </div>
  );
}
