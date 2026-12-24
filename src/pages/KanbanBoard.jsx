import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  DndContext, DragOverlay, closestCenter, useSensor, useSensors,
  PointerSensor, KeyboardSensor, useDroppable,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getBugs, updateBug, getModules, getFeatures, getProject } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useFilters } from '../context/FilterContext';
import { useAuth } from '../context/Authcontext.jsx';
import FilterBar from '../components/FilterBar';
import { statusClass, timeAgo } from '../utils/helpers';
import { canChangeBugStatus, STATUS_REASON } from '../utils/permissions';
import toast from 'react-hot-toast';

const COLUMNS = [
  { key: 'Blocker', label: 'Blocker', dot: '#ef4444' },
  { key: 'High',    label: 'High',    dot: '#f97316' },
  { key: 'Medium',  label: 'Medium',  dot: '#eab308' },
  { key: 'Low',     label: 'Low',     dot: '#22c55e' },
];
const PRIORITIES = COLUMNS.map(c => c.key);

function BugCard({ bug, editable, onMove, isDragging }) {
  return (
    <div className={`card p-3 space-y-2 transition-all duration-150 ${isDragging ? 'opacity-50 scale-95' : 'hover:border-notion-accent/40'}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-mono text-notion-muted">{bug.bugId}</span>
        <span className={statusClass(bug.status)}>{bug.status}</span>
      </div>
      <Link to={`/bugs/${bug._id}`} className="block text-sm font-medium text-notion-text hover:text-notion-accent hover:underline line-clamp-2 leading-snug">
        {bug.title}
      </Link>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span aria-hidden="true" className="w-5 h-5 rounded-full bg-notion-accent/30 flex items-center justify-center text-[9px] text-notion-accent font-bold shrink-0">
            {bug.assignedTo?.name?.[0] || '?'}
          </span>
          <span className="text-[10px] text-notion-muted truncate">{bug.assignedTo?.name || 'Unassigned'}</span>
        </div>
        <span className="text-[10px] text-notion-muted shrink-0">{timeAgo(bug.createdAt)}</span>
      </div>
      {onMove && (
        <div>
          <label htmlFor={`move-${bug._id}`} className="sr-only">Move {bug.title} to priority</label>
          <select
            id={`move-${bug._id}`}
            className="input input-sm w-full"
            value={bug.priority}
            disabled={!editable}
            title={editable ? undefined : STATUS_REASON}
            onChange={e => onMove(bug, e.target.value)}
            onPointerDown={e => e.stopPropagation()}
          >
            {PRIORITIES.map(p => <option key={p} value={p}>Priority: {p}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}

function SortableBugCard({ bug, editable, onMove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: bug._id, disabled: !editable });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}
      aria-label={editable ? `${bug.title}. Press space to lift, arrow keys to move, space to drop.` : bug.title}>
      <BugCard bug={bug} editable={editable} onMove={onMove} isDragging={isDragging} />
    </div>
  );
}

function KanbanColumn({ col, bugs, user, project, onMove }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return (
    <section aria-label={`${col.label} priority, ${bugs.length} bugs`} ref={setNodeRef}
      className={`kanban-col transition-colors ${isOver ? 'border-notion-accent bg-notion-accent/5' : ''}`}>
      <div className="flex items-center justify-between mb-1">
        <h2 className="flex items-center gap-2 text-xs font-semibold text-notion-text">
          <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: col.dot }} />
          {col.label}
        </h2>
        <span className="text-xs bg-notion-border/60 text-notion-muted px-2 py-0.5 rounded-full">{bugs.length}</span>
      </div>
      <SortableContext items={bugs.map(b => b._id)} strategy={verticalListSortingStrategy}>
        {bugs.length === 0 ? (
          <div className={`text-center py-8 text-notion-muted text-xs border border-dashed rounded-lg ${isOver ? 'border-notion-accent' : 'border-notion-border'}`}>
            No bugs — drop here to set {col.label} priority
          </div>
        ) : bugs.map(bug => (
          <SortableBugCard key={bug._id} bug={bug} editable={canChangeBugStatus(user, bug, project)} onMove={onMove} />
        ))}
      </SortableContext>
    </section>
  );
}

export default function KanbanBoard() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { filters, setMany, toQueryParams } = useFilters();
  const [bugsByPriority, setBugsByPriority] = useState({ Blocker: [], High: [], Medium: [], Low: [] });
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeBug, setActiveBug] = useState(null);
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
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
    const params = toQueryParams({ project: projectId, limit: 500 });
    getBugs(params).then(r => {
      const grouped = { Blocker: [], High: [], Medium: [], Low: [] };
      (r.data.bugs || []).forEach(bug => { if (grouped[bug.priority]) grouped[bug.priority].push(bug); });
      setBugsByPriority(grouped);
      setError('');
    }).catch(err => setError(apiErrorMessage(err, 'Failed to load bugs')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, projectId]);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  const findBug = (id) => {
    for (const col of COLUMNS) {
      const bug = bugsByPriority[col.key].find(b => b._id === id);
      if (bug) return { bug, priority: col.key };
    }
    return null;
  };

  const moveBug = async (bug, targetPriority) => {
    const fromPriority = bug.priority;
    if (!targetPriority || fromPriority === targetPriority) return;
    setBugsByPriority(prev => ({
      ...prev,
      [fromPriority]: prev[fromPriority].filter(b => b._id !== bug._id),
      [targetPriority]: [...prev[targetPriority], { ...bug, priority: targetPriority }],
    }));
    try {
      await updateBug(bug._id, { priority: targetPriority });
      toast.success(`Moved to ${targetPriority}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to update priority'));
      fetchBugs();
    }
  };

  const handleDragStart = ({ active }) => {
    const found = findBug(active.id);
    if (found) setActiveBug(found.bug);
  };

  const handleDragEnd = ({ active, over }) => {
    setActiveBug(null);
    if (!over) return;
    const fromResult = findBug(active.id);
    if (!fromResult) return;
    // `over` may be an empty column (droppable id = priority) or another card.
    const targetPriority = COLUMNS.find(c => c.key === over.id)?.key || findBug(over.id)?.priority;
    moveBug(fromResult.bug, targetPriority);
  };

  const totalBugs = COLUMNS.reduce((s, c) => s + bugsByPriority[c.key].length, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-notion-text">Kanban Board{project?.name ? <span className="text-notion-muted font-medium"> — {project.name}</span> : null}</h1>
          <p className="text-xs text-notion-muted mt-1">Columns are priorities. Drag a card, use the keyboard, or use each card's priority menu.</p>
        </div>
        <button type="button" onClick={() => navigate(`/bugs/new?project=${projectId}`)} className="btn-primary btn-sm">
          <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Report Bug
        </button>
      </div>

      <FilterBar hideModule={false} modules={modules} features={features} bugCount={totalBugs} />

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchBugs} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-label="Loading board" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {COLUMNS.map(c => <div key={c.key} aria-hidden="true" className="kanban-col h-64 animate-pulse" />)}
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveBug(null)}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
            {COLUMNS.map(col => (
              <KanbanColumn key={col.key} col={col} bugs={bugsByPriority[col.key]} user={user} project={project} onMove={moveBug} />
            ))}
          </div>
          <DragOverlay>
            {activeBug && <div className="w-64 rotate-2 opacity-90"><BugCard bug={activeBug} editable={false} isDragging={false} /></div>}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}
