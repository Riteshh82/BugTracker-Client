import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import toast from 'react-hot-toast';
import { getBugs, getFeatures, getModules, getProject, updateBug } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useFilters } from '../context/FilterContext';
import { useAuth } from '../context/Authcontext.jsx';
import FilterBar from '../components/FilterBar';
import { Avatar, DueBadge, PageHeader, PriorityChip, RoleChip, SeverityChip } from '../components/ui';
import { STATUSES, STATUS_COLORS, allowedTransitions, statusOptions } from '../utils/constants';
import { loadProjectMembers } from '../utils/members';
import {
  CONTRIBUTE_REASON,
  STATUS_REASON,
  canChangeBugStatus,
  canWriteBugs,
  projectRole,
} from '../utils/permissions';

function BugCard({ bug, editable, myRole, onMove, isDragging }) {
  const moves = allowedTransitions(bug.status, myRole);
  return (
    <div
      className={`bg-notion-surface border border-notion-border rounded-md p-2.5 space-y-1.5 transition-colors ${
        isDragging ? 'opacity-50' : 'hover:border-notion-muted/60'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-notion-muted">{bug.bugId}</span>
        <span className="flex items-center gap-1">
          <SeverityChip severity={bug.severity} />
          <PriorityChip priority={bug.priority} />
        </span>
      </div>
      <Link
        to={`/bugs/${bug._id}`}
        className="block text-[13px] font-medium text-notion-text hover:underline line-clamp-2 leading-snug"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {bug.title}
      </Link>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 min-w-0 text-[11px] text-notion-muted">
          <Avatar user={bug.assignedTo} name={bug.assignedTo?.name || 'Unassigned'} size={18} />
          <span className="truncate">{bug.assignedTo?.name || 'Unassigned'}</span>
        </span>
        {bug.dueDate && <DueBadge bug={bug} />}
      </div>
      {onMove && (
        <div>
          <label htmlFor={`move-${bug._id}`} className="sr-only">
            Move {bug.title} to another status
          </label>
          <select
            id={`move-${bug._id}`}
            className="input input-sm w-full"
            value={bug.status}
            disabled={!editable || moves.length === 0}
            title={!editable ? STATUS_REASON : moves.length === 0 ? 'No status moves available for your role' : undefined}
            onChange={(e) => onMove(bug, e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {statusOptions(bug.status, myRole).map((s) => (
              <option key={s} value={s}>
                {s === bug.status ? `Status: ${s}` : `Move to ${s}`}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

function SortableBugCard({ bug, editable, myRole, onMove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: bug._id,
    disabled: !editable,
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      aria-label={
        editable
          ? `${bug.title}, status ${bug.status}. Press space to lift, arrow keys to move, space to drop.`
          : `${bug.title}, status ${bug.status}`
      }
    >
      <BugCard bug={bug} editable={editable} myRole={myRole} onMove={onMove} isDragging={isDragging} />
    </div>
  );
}

function KanbanColumn({ status, bugs, user, project, myRole, onMove, activeBug }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const dropAllowed =
    !activeBug || activeBug.status === status || allowedTransitions(activeBug.status, myRole).includes(status);
  return (
    <section
      aria-label={`${status}, ${bugs.length} bugs`}
      ref={setNodeRef}
      className={`kanban-col w-64 shrink-0 transition-colors ${
        isOver ? (dropAllowed ? 'border-blue-500 bg-blue-600/5' : 'border-red-500 bg-red-600/5') : ''
      }`}
    >
      <div className="flex items-center justify-between px-0.5">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold text-notion-text">
          <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[status] }} />
          {status}
        </h2>
        <span className="text-[11px] text-notion-muted bg-notion-surface border border-notion-border px-1.5 rounded">
          {bugs.length}
        </span>
      </div>
      <SortableContext items={bugs.map((b) => b._id)} strategy={verticalListSortingStrategy}>
        {bugs.length === 0 ? (
          <div
            className={`text-center py-6 text-notion-muted text-[11px] border border-dashed rounded-md ${
              isOver && !dropAllowed ? 'border-red-500 text-red-600 dark:text-red-400' : 'border-notion-border'
            }`}
          >
            {isOver && !dropAllowed ? `Cannot move here from ${activeBug?.status}` : 'No bugs'}
          </div>
        ) : (
          bugs.map((bug) => (
            <SortableBugCard
              key={bug._id}
              bug={bug}
              editable={canChangeBugStatus(user, bug, project)}
              myRole={myRole}
              onMove={onMove}
            />
          ))
        )}
      </SortableContext>
    </section>
  );
}

export default function KanbanBoard() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { filters, setMany, toQueryParams } = useFilters();
  const [bugs, setBugs] = useState([]);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeBug, setActiveBug] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);

  const myRole = projectRole(user, project);
  const canWrite = canWriteBugs(user, project);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    setMany({ project: projectId, module: '', feature: '' });
    getProject(projectId)
      .then((r) => {
        setProject(r.data.project);
        loadProjectMembers(projectId, r.data.project)
          .then((result) => {
            if (result.myRole || result.permissions) {
              setProject((prev) => ({
                ...prev,
                myRole: result.myRole || prev?.myRole,
                permissions: result.permissions || prev?.permissions,
              }));
            }
          })
          .catch(() => { /* role falls back to project payload */ });
      })
      .catch(() => setProject(null));
    getModules(projectId)
      .then((r) => setModules(r.data.modules || []))
      .catch((err) => toast.error(apiErrorMessage(err, 'Could not load modules')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    if (!filters.module) { setFeatures([]); return; }
    getFeatures(filters.module)
      .then((r) => setFeatures(r.data.features || []))
      .catch((err) => toast.error(apiErrorMessage(err, 'Could not load features')));
  }, [filters.module]);

  const fetchBugs = useCallback(() => {
    setLoading(true);
    const params = toQueryParams({ project: projectId, limit: 500 });
    getBugs(params)
      .then((r) => { setBugs(r.data.bugs || []); setError(''); })
      .catch((err) => setError(apiErrorMessage(err, 'Failed to load bugs')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, projectId]);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  const bugsByStatus = useMemo(() => {
    const grouped = Object.fromEntries(STATUSES.map((s) => [s, []]));
    bugs.forEach((bug) => {
      if (grouped[bug.status]) grouped[bug.status].push(bug);
      else grouped.Open.push(bug);
    });
    return grouped;
  }, [bugs]);

  const moveBug = async (bug, targetStatus) => {
    if (!targetStatus || bug.status === targetStatus) return;
    if (!allowedTransitions(bug.status, myRole).includes(targetStatus)) {
      const message = `Cannot move ${bug.bugId || 'bug'} from ${bug.status} to ${targetStatus}` +
        (['Verified', 'Closed'].includes(targetStatus) ? ' — only QA, admins and the owner can verify or close.' : '.');
      toast.error(message);
      setAnnouncement(message);
      return;
    }
    const previous = bugs;
    setBugs((prev) => prev.map((b) => (b._id === bug._id ? { ...b, status: targetStatus } : b)));
    try {
      await updateBug(bug._id, { status: targetStatus });
      const message = `${bug.bugId || 'Bug'} moved to ${targetStatus}`;
      toast.success(message);
      setAnnouncement(message);
    } catch (err) {
      setBugs(previous);
      const message = apiErrorMessage(err, 'Failed to update status');
      toast.error(message);
      setAnnouncement(`Move failed: ${message}`);
    }
  };

  const handleDragStart = ({ active }) => {
    setActiveBug(bugs.find((b) => b._id === active.id) || null);
  };

  const handleDragEnd = ({ active, over }) => {
    const bug = bugs.find((b) => b._id === active.id);
    setActiveBug(null);
    if (!over || !bug) return;
    // `over` may be a column (droppable id = status) or another card.
    const targetStatus = STATUSES.includes(over.id)
      ? over.id
      : bugs.find((b) => b._id === over.id)?.status;
    moveBug(bug, targetStatus);
  };

  return (
    <div className="space-y-3">
      <PageHeader
        title={
          <>
            Kanban Board
            {project?.name && <span className="text-notion-muted font-normal"> — {project.name}</span>}
          </>
        }
        subtitle="Columns follow the bug workflow, including Fixed → Ready for Retest → Verified. Drag a card, use the keyboard, or use each card's status menu."
        actions={
          <>
            {myRole && <RoleChip role={myRole} />}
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
          You have viewer access to this project — the board is read-only.
        </p>
      )}

      <FilterBar hideModule={false} modules={modules} features={features} bugCount={bugs.length} />

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchBugs} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">{announcement}</p>

      {loading ? (
        <div role="status" aria-label="Loading board" className="flex gap-3 overflow-x-auto pb-2">
          {STATUSES.slice(0, 5).map((s) => (
            <div key={s} aria-hidden="true" className="kanban-col w-64 shrink-0 h-64 animate-pulse" />
          ))}
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveBug(null)}
        >
          <div className="flex gap-3 items-start overflow-x-auto pb-3">
            {STATUSES.map((status) => (
              <KanbanColumn
                key={status}
                status={status}
                bugs={bugsByStatus[status]}
                user={user}
                project={project}
                myRole={myRole}
                onMove={moveBug}
                activeBug={activeBug}
              />
            ))}
          </div>
          <DragOverlay>
            {activeBug && (
              <div className="w-64 opacity-90 shadow-lg">
                <BugCard bug={activeBug} editable={false} myRole={myRole} isDragging={false} />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}
