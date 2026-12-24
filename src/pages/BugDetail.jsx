import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  getBug,
  updateBug,
  deleteBug,
  getComments,
  addComment,
  getBugActivity,
  getModules,
  getFeatures,
  getProject,
} from "../api";
import { apiErrorMessage } from "../api/axios";
import ConfirmModal from "../components/ConfirmModal";
import {
  canEditBug,
  canChangeBugStatus,
  canDeleteBug,
  idOf,
  isWatcher,
  projectRole,
  DELETE_BUG_REASON,
  EDIT_BUG_REASON,
  STATUS_REASON,
} from "../utils/permissions";
import { timeAgo, safeScreenshotUrl } from "../utils/helpers";
import {
  PRIORITIES,
  SEVERITIES,
  BUG_TYPES as TYPES,
  PRIORITY_COLORS,
  formatDueDate,
  statusOptions,
  toDateInputValue,
} from "../utils/constants";
import { Avatar, Chip, DueBadge, PriorityChip, RoleChip, SeverityChip, StatusChip, TypeChip } from "../components/ui";
import { BugMetaFields, WatchersPicker } from "../components/BugMetaFields";
import { loadProjectMembers } from "../utils/members";
import toast from "react-hot-toast";
import { useAuth } from "../context/Authcontext.jsx";

export default function BugDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bug, setBug] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [comment, setComment] = useState("");
  const [tab, setTab] = useState("comments");
  const [saving, setSaving] = useState(false);

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);
  const [members, setMembers] = useState([]);
  const [editSaving, setEditSaving] = useState(false);
  const [project, setProject] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [loadingBug, setLoadingBug] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [watchBusy, setWatchBusy] = useState(false);

  const fetchAll = async () => {
    setLoadingBug(true);
    try {
      const bugRes = await getBug(id);
      const loaded = bugRes.data.bug;
      setBug(loaded);
      setLoadError("");
      // Comments/activity/project failures should not hide the bug itself.
      getComments(id).then(r => setComments(r.data.comments || []))
        .catch(err => toast.error(apiErrorMessage(err, "Could not load comments")));
      getBugActivity(id).then(r => setActivity(r.data.activity || []))
        .catch(err => toast.error(apiErrorMessage(err, "Could not load activity")));
      const projectId = loaded.project?._id || loaded.project;
      if (projectId) {
        getProject(projectId).then(r => {
          setProject(r.data.project);
          loadProjectMembers(projectId, r.data.project).then(result => {
            setMembers(result.members);
            if (result.myRole || result.permissions) {
              setProject(prev => ({ ...prev, myRole: result.myRole || prev?.myRole, permissions: result.permissions || prev?.permissions }));
            }
          }).catch(() => setMembers([]));
        }).catch(() => setProject(null));
      }
    } catch (err) {
      setLoadError(apiErrorMessage(err, "Bug not found"));
    } finally {
      setLoadingBug(false);
    }
  };

  useEffect(() => { fetchAll(); }, [id]);

  const handleUpdate = async (field, value) => {
    try {
      const res = await updateBug(id, { [field]: value });
      setBug(res.data.bug);
      toast.success("Updated!");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Update failed"));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSaving(true);
    try {
      const res = await addComment(id, { content: comment });
      setComments((prev) => [...prev, res.data.comment]);
      setComment("");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Failed to post comment"));
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteBug(id);
      toast.success("Moved to trash");
      setConfirmDelete(false);
      navigate(-1);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not move bug to trash"));
    } finally {
      setDeleting(false);
    }
  };

  const watching = isWatcher(user, bug);
  const handleToggleWatch = async () => {
    if (!bug || !user) return;
    const current = (bug.watchers || []).map(w => idOf(w)).filter(Boolean);
    const next = watching ? current.filter(id => id !== user._id) : [...current, user._id];
    setWatchBusy(true);
    try {
      const res = await updateBug(id, { watchers: next });
      setBug(res.data.bug);
      toast.success(watching ? "Stopped watching this bug" : "Watching this bug");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not update watchers"));
    } finally {
      setWatchBusy(false);
    }
  };

  // Start editing — pre-fill form and load dropdown data
  const startEdit = async () => {
    setEditForm({
      title: bug.title || "",
      description: bug.description || "",
      stepsToReproduce: bug.stepsToReproduce || "",
      expectedResult: bug.expectedResult || "",
      actualResult: bug.actualResult || "",
      priority: bug.priority || "Medium",
      type: bug.type || "Bug",
      status: bug.status || "Open",
      tags: bug.tags?.join(", ") || "",
      module: bug.module?._id || "",
      feature: bug.feature?._id || "",
      assignedTo: bug.assignedTo?._id || "",
      severity: bug.severity || "Major",
      environment: bug.environment || "",
      buildVersion: bug.buildVersion || "",
      dueDate: toDateInputValue(bug.dueDate),
      watchers: (bug.watchers || []).map(w => idOf(w)).filter(Boolean),
    });
    // Load contextual data; assignees are scoped to this project's people.
    const projectId = bug.project?._id || bug.project;
    if (projectId) {
      getModules(projectId).then(r => setModules(r.data.modules || []))
        .catch(err => toast.error(apiErrorMessage(err, "Could not load modules")));
      if (members.length === 0) {
        loadProjectMembers(projectId, project).then(result => setMembers(result.members))
          .catch(err => toast.error(apiErrorMessage(err, "Could not load project members")));
      }
    }
    if (bug.module?._id) {
      getFeatures(bug.module._id).then(r => setFeatures(r.data.features || []))
        .catch(err => toast.error(apiErrorMessage(err, "Could not load features")));
    }
    setEditing(true);
  };

  const handleModuleChange = async (e) => {
    const moduleId = e.target.value;
    setEditForm(p => ({ ...p, module: moduleId, feature: "" }));
    if (!moduleId) { setFeatures([]); return; }
    getFeatures(moduleId).then(r => setFeatures(r.data.features || []))
      .catch(err => { setFeatures([]); toast.error(apiErrorMessage(err, "Could not load features")); });
  };

  const handleSaveEdit = async () => {
    setEditSaving(true);
    try {
      const payload = { ...editForm };
      payload.tags = editForm.tags ? editForm.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
      if (!payload.module) payload.module = null;
      if (!payload.feature) payload.feature = null;
      if (!payload.assignedTo) payload.assignedTo = null;
      if (!payload.dueDate) payload.dueDate = null;
      if (!payload.environment) payload.environment = null;
      const res = await updateBug(id, payload);
      setBug(res.data.bug);
      setEditing(false);
      toast.success("Bug updated!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
    }
    setEditSaving(false);
  };

  const setEdit = (field) => (e) => setEditForm(p => ({ ...p, [field]: e.target.value }));

  if (loadingBug && !bug)
    return (
      <div role="status" className="flex flex-col items-center justify-center h-64 gap-3">
        <div aria-hidden="true" className="w-6 h-6 border-2 border-notion-accent border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-notion-muted">Loading bug...</p>
      </div>
    );

  if (!bug)
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <h1 className="text-lg font-semibold text-notion-text mb-2">Bug unavailable</h1>
        <p role="alert" className="text-sm text-notion-muted mb-6">{loadError || "Bug not found"}</p>
        <div className="flex gap-3 justify-center">
          <button type="button" onClick={fetchAll} className="btn-primary btn-sm">Retry</button>
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary btn-sm">Go back</button>
        </div>
      </div>
    );

  const canEdit = canEditBug(user, bug, project);
  const canChangeStatus = canChangeBugStatus(user, bug, project);
  const canDelete = canDeleteBug(user, bug, project);
  const myRole = projectRole(user, project);
  const watcherUsers = (bug.watchers || []).map(w => {
    if (w && typeof w === "object" && w.name) return w;
    return members.find(m => m.user._id === idOf(w))?.user || { _id: idOf(w), name: "Watcher" };
  });
  const isReporter = user?._id === bug.createdBy?._id;

  return (
    <div className="max-w-5xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-mono text-notion-muted bg-notion-hover px-2 py-0.5 rounded">{bug.bugId}</span>
              <TypeChip type={bug.type} />
              <PriorityChip priority={bug.priority} />
              <SeverityChip severity={bug.severity} />
              <StatusChip status={bug.status} />
              {bug.environment && <Chip>{bug.environment}</Chip>}
              {bug.buildVersion && <Chip>Build {bug.buildVersion}</Chip>}
              {myRole && <RoleChip role={myRole} />}
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-notion-text">{bug.title}</h1>
            <p className="text-xs text-notion-muted mt-1">
              Reported by <span className="text-notion-text">{bug.createdBy?.name}</span> · {timeAgo(bug.createdAt)}
            </p>
          </div>
          <div className="flex gap-2 shrink-0 flex-wrap justify-end">
            {!editing && (
              <button type="button" onClick={handleToggleWatch} disabled={!canEdit || watchBusy}
                aria-pressed={watching}
                title={canEdit ? undefined : EDIT_BUG_REASON} className="btn-secondary btn-sm">
                {watchBusy ? "Updating…" : watching ? "Watching" : "Watch"}
                {watcherUsers.length > 0 ? ` (${watcherUsers.length})` : ""}
              </button>
            )}
            {!editing && (
              <button type="button" onClick={startEdit} disabled={!canEdit}
                title={canEdit ? undefined : EDIT_BUG_REASON} className="btn-secondary btn-sm">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit Bug
              </button>
            )}
            {editing && (
              <>
                <button onClick={() => setEditing(false)} className="btn-secondary btn-sm">Discard</button>
                <button onClick={handleSaveEdit} disabled={editSaving} className="btn-primary btn-sm">
                  {editSaving
                    ? <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
                    : <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Save Changes</>
                  }
                </button>
              </>
            )}
            {!editing && (
              <button type="button" onClick={() => setConfirmDelete(true)} disabled={!canDelete}
                title={canDelete ? undefined : DELETE_BUG_REASON} className="btn-danger btn-sm">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Trash
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            <AnimatePresence mode="wait">
              {editing ? (
                /* ── EDIT MODE ── */
                <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-notion-border">
                    <div className="w-2 h-2 rounded-full bg-notion-accent animate-pulse" />
                    <span className="text-xs font-semibold text-notion-accent">Editing</span>
                  </div>
                  <div>
                    <label htmlFor="edit-title" className="label">Title *</label>
                    <input id="edit-title" className="input" value={editForm.title} onChange={setEdit("title")} required />
                  </div>
                  <div>
                    <label htmlFor="edit-description" className="label">Description</label>
                    <textarea id="edit-description" className="input resize-none" rows={3} value={editForm.description} onChange={setEdit("description")} placeholder="Describe the bug..." />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="edit-steps" className="label">Steps to Reproduce</label>
                      <textarea id="edit-steps" className="input resize-none" rows={4} value={editForm.stepsToReproduce} onChange={setEdit("stepsToReproduce")} placeholder={"1. Go to...\n2. Click...\n3. See error"} />
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="edit-expected" className="label">Expected Result</label>
                        <textarea id="edit-expected" className="input resize-none" rows={1} value={editForm.expectedResult} onChange={setEdit("expectedResult")} />
                      </div>
                      <div>
                        <label htmlFor="edit-actual" className="label">Actual Result</label>
                        <textarea id="edit-actual" className="input resize-none" rows={1} value={editForm.actualResult} onChange={setEdit("actualResult")} />
                      </div>
                      <div>
                        <label htmlFor="edit-tags" className="label">Tags (comma-separated)</label>
                        <input id="edit-tags" className="input" value={editForm.tags} onChange={setEdit("tags")} placeholder="ui, critical, auth" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                /* ── VIEW MODE ── */
                <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card space-y-4">
                  <h2 className="text-sm font-semibold text-notion-text">Details</h2>
                  {bug.description && (
                    <div>
                      <label className="label">Description</label>
                      <p className="text-sm text-notion-text/80 leading-relaxed whitespace-pre-wrap">{bug.description}</p>
                    </div>
                  )}
                  {bug.stepsToReproduce && (
                    <div>
                      <label className="label">Steps to Reproduce</label>
                      <p className="text-sm text-notion-text/80 whitespace-pre-wrap leading-relaxed">{bug.stepsToReproduce}</p>
                    </div>
                  )}
                  {bug.expectedResult && (
                    <div>
                      <label className="label">Expected Result</label>
                      <p className="text-sm text-notion-text/80">{bug.expectedResult}</p>
                    </div>
                  )}
                  {bug.actualResult && (
                    <div>
                      <label className="label">Actual Result</label>
                      <p className="text-sm text-notion-text/80">{bug.actualResult}</p>
                    </div>
                  )}
                  {!bug.description && !bug.stepsToReproduce && !bug.expectedResult && !bug.actualResult && (
                    <p className="text-xs text-notion-muted italic">No details added yet.{isReporter && " Click \"Edit Bug\" to add them."}</p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Screenshots */}
            {bug.screenshots?.length > 0 && (
              <div className="card">
                <h2 className="text-sm font-semibold text-notion-text mb-3">Screenshots</h2>
                <div className="flex flex-wrap gap-3">
                  {bug.screenshots.map((s, i) => {
                    const safeUrl = safeScreenshotUrl(s.url);
                    if (!safeUrl) {
                      return (
                        <span key={i} className="w-32 h-24 flex items-center justify-center text-center text-[10px] text-notion-muted border border-dashed border-notion-border rounded-lg px-2">
                          Attachment {i + 1} unavailable (untrusted URL)
                        </span>
                      );
                    }
                    const isPdf = /\.pdf(\?|$)/i.test(s.filename || safeUrl);
                    return (
                      <a key={i} href={safeUrl} target="_blank" rel="noopener noreferrer"
                        aria-label={`Open attachment ${i + 1} for ${bug.title} in a new tab`}>
                        {isPdf ? (
                          <span className="w-32 h-24 flex flex-col items-center justify-center gap-1 text-xs text-notion-muted border border-notion-border rounded-lg hover:border-notion-accent transition-colors">
                            <span aria-hidden="true" className="font-bold text-red-500">PDF</span>
                            <span className="max-w-[7rem] truncate">{s.filename || `Attachment ${i + 1}`}</span>
                          </span>
                        ) : (
                          <img src={safeUrl} loading="lazy" width={128} height={96}
                            alt={`Screenshot ${i + 1} attached to bug ${bug.bugId || ""}: ${bug.title}`}
                            className="w-32 h-24 object-cover rounded-lg border border-notion-border hover:border-notion-accent transition-colors" />
                        )}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Comments / Activity / History tabs */}
            {!editing && (
              <div className="card">
                <div className="flex gap-4 border-b border-notion-border mb-4 -mx-5 px-5">
                  {["comments", "activity", "history"].map((t) => (
                    <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
                      className={`pb-3 text-xs font-medium capitalize transition-colors border-b-2 -mb-px ${tab === t ? "text-notion-accent border-notion-accent" : "text-notion-muted border-transparent hover:text-notion-text"}`}>
                      {t} {t === "comments" ? `(${comments.length})` : t === "activity" ? `(${activity.length})` : ""}
                    </button>
                  ))}
                </div>

                {tab === "comments" && (
                  <div className="space-y-4">
                    {comments.length === 0 && <p className="text-xs text-notion-muted text-center py-4">No comments yet</p>}
                    {comments.map((c) => (
                      <div key={c._id} className="flex gap-3">
                        <Avatar user={c.author} size={28} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-notion-text">{c.author?.name}</span>
                            <span className="text-[10px] text-notion-muted">{timeAgo(c.createdAt)}</span>
                            {c.isEdited && <span className="text-[10px] text-notion-muted italic">(edited)</span>}
                          </div>
                          <p className="text-sm text-notion-text/80 leading-relaxed">{c.content}</p>
                        </div>
                      </div>
                    ))}
                    {!canEdit && (
                      <p className="text-xs text-notion-muted pt-2 border-t border-notion-border">
                        Viewers can read comments but cannot post.
                      </p>
                    )}
                    <form onSubmit={handleAddComment} className="flex gap-3 pt-2 border-t border-notion-border">
                      <Avatar user={user} size={28} />
                      <div className="flex-1 flex gap-2">
                        <label htmlFor="bug-comment" className="sr-only">Add a comment</label>
                        <input id="bug-comment" value={comment} onChange={e => setComment(e.target.value)} placeholder="Add a comment..." className="input flex-1" disabled={!canEdit} />
                        <button type="submit" disabled={saving || !comment.trim() || !canEdit} className="btn-primary btn-sm">Post</button>
                      </div>
                    </form>
                  </div>
                )}

                {tab === "activity" && (
                  <div className="space-y-3">
                    {activity.length === 0 && <p className="text-xs text-notion-muted text-center py-4">No activity yet</p>}
                    {activity.map((a) => (
                      <div key={a._id} className="flex items-center gap-3 text-xs">
                        <div className="w-1.5 h-1.5 rounded-full bg-notion-accent shrink-0" />
                        <Avatar user={a.performedBy} size={20} />
                        <span className="text-notion-text">{a.performedBy?.name}</span>
                        <span className="text-notion-muted">{a.action?.replaceAll("_", " ")}</span>
                        {a.metadata?.fields && <span className="text-notion-muted">({a.metadata.fields})</span>}
                        <span className="ml-auto text-notion-muted">{timeAgo(a.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "history" && (
                  <div className="space-y-3">
                    {(!bug.history || bug.history.length === 0) && <p className="text-xs text-notion-muted text-center py-4">No history yet</p>}
                    {(bug.history || []).map((h, i) => (
                      <div key={i} className="text-xs bg-notion-bg/50 rounded-lg px-3 py-2 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-notion-text capitalize">{h.field}</span>
                          <span className="text-notion-muted">changed by</span>
                          <span className="text-notion-accent">{h.changedBy?.name || "Unknown"}</span>
                          <span className="ml-auto text-notion-muted">{timeAgo(h.changedAt)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-red-400 line-through">{String(h.oldValue)}</span>
                          <svg className="w-3 h-3 text-notion-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                          <span className="text-emerald-400">{String(h.newValue)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <div className="card space-y-4">
              <h3 className="text-xs font-semibold text-notion-text uppercase tracking-wide">Properties</h3>

              {editing ? (
                /* Edit mode sidebar */
                <>
                  <div>
                    <label className="label">Priority</label>
                    <div className="space-y-1.5">
                      {PRIORITIES.map(p => (
                        <label key={p} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border cursor-pointer transition-all ${editForm.priority === p ? "border-notion-accent bg-notion-accent/10" : "border-notion-border hover:border-notion-accent/40"}`}>
                          <input type="radio" name="edit-priority" className="sr-only" value={p} checked={editForm.priority === p} onChange={setEdit("priority")} />
                          <span className="w-2 h-2 rounded-full" style={{ background: PRIORITY_COLORS[p] }} />
                          <span className="text-xs text-notion-text">{p}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="edit-type" className="label">Type</label>
                    <select id="edit-type" className="input" value={editForm.type} onChange={setEdit("type")}>
                      {TYPES.map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-status" className="label">Status</label>
                    <select id="edit-status" className="input" value={editForm.status} onChange={setEdit("status")}>
                      {statusOptions(bug.status, myRole).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-assigned" className="label">Assigned To</label>
                    <select id="edit-assigned" className="input" value={editForm.assignedTo} onChange={setEdit("assignedTo")}>
                      <option value="">Unassigned</option>
                      {members.map(({ user: member }) => <option key={member._id} value={member._id}>{member.name}</option>)}
                    </select>
                  </div>
                  {modules.length > 0 && (
                    <div>
                      <label htmlFor="edit-module" className="label">Module</label>
                      <select id="edit-module" className="input" value={editForm.module} onChange={handleModuleChange}>
                        <option value="">None</option>
                        {modules.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                      </select>
                    </div>
                  )}
                  {features.length > 0 && (
                    <div>
                      <label htmlFor="edit-feature" className="label">Feature</label>
                      <select id="edit-feature" className="input" value={editForm.feature} onChange={setEdit("feature")}>
                        <option value="">None</option>
                        {features.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
                      </select>
                    </div>
                  )}
                  <BugMetaFields form={editForm} set={setEdit} idPrefix="edit" />
                  <WatchersPicker
                    watchers={editForm.watchers || []}
                    onChange={watchers => setEditForm(p => ({ ...p, watchers }))}
                    members={members}
                  />
                </>
              ) : (
                /* View mode sidebar */
                <>
                  <div>
                    <label htmlFor="bug-status" className="label">Status</label>
                    <select id="bug-status" className="input" value={bug.status} disabled={!canChangeStatus}
                      title={canChangeStatus ? undefined : STATUS_REASON}
                      aria-describedby={!canChangeStatus ? "bug-status-reason" : undefined}
                      onChange={e => handleUpdate("status", e.target.value)}>
                      {statusOptions(bug.status, myRole).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {!canChangeStatus && <p id="bug-status-reason" className="field-hint">{STATUS_REASON}.</p>}
                  </div>
                  <div>
                    <label htmlFor="bug-priority" className="label">Priority</label>
                    <select id="bug-priority" className="input" value={bug.priority} disabled={!canChangeStatus}
                      title={canChangeStatus ? undefined : STATUS_REASON}
                      onChange={e => handleUpdate("priority", e.target.value)}>
                      {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bug-severity" className="label">Severity</label>
                    <select id="bug-severity" className="input" value={bug.severity || "Major"} disabled={!canChangeStatus}
                      title={canChangeStatus ? undefined : STATUS_REASON}
                      onChange={e => handleUpdate("severity", e.target.value)}>
                      {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bug-assigned" className="label">Assigned To</label>
                    <select id="bug-assigned" className="input" value={bug.assignedTo?._id || ""} disabled={!canChangeStatus || members.length === 0}
                      title={canChangeStatus ? undefined : STATUS_REASON}
                      onChange={e => handleUpdate("assignedTo", e.target.value || null)}>
                      <option value="">Unassigned</option>
                      {members.map(({ user: member }) => (
                        <option key={member._id} value={member._id}>{member.name}</option>
                      ))}
                      {bug.assignedTo?._id && !members.some(m => m.user._id === bug.assignedTo._id) && (
                        <option value={bug.assignedTo._id}>{bug.assignedTo.name}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <span className="label">Due date</span>
                    {bug.dueDate ? (
                      <p className="flex items-center gap-2 text-sm text-notion-text">
                        {formatDueDate(bug.dueDate)} <DueBadge bug={bug} showDate={false} />
                      </p>
                    ) : (
                      <p className="text-sm text-notion-muted italic">No due date</p>
                    )}
                  </div>
                  {(bug.environment || bug.buildVersion) && (
                    <div>
                      <span className="label">Environment / Build</span>
                      <p className="text-sm text-notion-text">
                        {[bug.environment, bug.buildVersion && `Build ${bug.buildVersion}`].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  )}
                  <div>
                    <span className="label">Watchers</span>
                    {watcherUsers.length > 0 ? (
                      <ul className="space-y-1">
                        {watcherUsers.map(w => (
                          <li key={w._id} className="flex items-center gap-1.5 text-xs text-notion-muted">
                            <Avatar user={w} size={18} /> {w.name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-notion-muted italic">No watchers</p>
                    )}
                  </div>
                  <div>
                    <label className="label">Project</label>
                    <p className="text-sm text-notion-text">{bug.project?.name}</p>
                  </div>
                  {bug.module && (
                    <div>
                      <label className="label">Module</label>
                      <p className="text-sm text-notion-text">{bug.module?.name}</p>
                    </div>
                  )}
                  {bug.feature && (
                    <div>
                      <label className="label">Feature</label>
                      <p className="text-sm text-notion-text">{bug.feature?.name}</p>
                    </div>
                  )}
                  {bug.tags?.length > 0 && (
                    <div>
                      <label className="label">Tags</label>
                      <div className="flex flex-wrap gap-1.5">
                        {bug.tags.map(t => (
                          <span key={t} className="badge bg-notion-hover text-notion-muted border border-notion-border">{t}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Move bug to trash?"
        message={`"${bug.title}" will be moved to trash. It can be restored from the Trash page.`}
        confirmLabel="Move to Trash"
      />
    </div>
  );
}
