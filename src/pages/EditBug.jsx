import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { getBug, updateBug, getModules, getFeatures, getProject } from "../api";
import { apiErrorMessage } from "../api/axios";
import { canEditBug, idOf, projectRole } from "../utils/permissions";
import { PRIORITIES, BUG_TYPES as TYPES, PRIORITY_COLORS, statusOptions, toDateInputValue } from "../utils/constants";
import { BugMetaFields, WatchersPicker } from "../components/BugMetaFields";
import { loadProjectMembers } from "../utils/members";
import toast from "react-hot-toast";
import { useAuth } from "../context/Authcontext.jsx";

export default function EditBug() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState(null);
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);
  const [members, setMembers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [originalBug, setOriginalBug] = useState(null);
  const [project, setProject] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    getBug(id).then(r => {
      const bug = r.data.bug;
      setOriginalBug(bug);
      setForm({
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
      const projectId = bug.project?._id || bug.project;
      if (projectId) {
        getModules(projectId).then(mr => setModules(mr.data.modules || []))
          .catch(err => toast.error(apiErrorMessage(err, "Could not load modules")));
        getProject(projectId).then(r => {
          setProject(r.data.project);
          // Assignees/watchers are scoped to this project's members + roles.
          loadProjectMembers(projectId, r.data.project).then(result => {
            const scoped = [...result.members];
            if (bug.assignedTo?._id && !scoped.some(m => m.user._id === bug.assignedTo._id)) {
              scoped.push({ user: bug.assignedTo, role: null, isOwner: false });
            }
            setMembers(scoped);
            if (result.myRole || result.permissions) {
              setProject(prev => ({ ...prev, myRole: result.myRole || prev?.myRole, permissions: result.permissions || prev?.permissions }));
            }
          }).catch(err => toast.error(apiErrorMessage(err, "Could not load project members")));
        }).catch(() => setProject(null));
      }
      if (bug.module?._id) {
        getFeatures(bug.module._id).then(fr => setFeatures(fr.data.features || []))
          .catch(err => toast.error(apiErrorMessage(err, "Could not load features")));
      }
    }).catch(err => setLoadError(apiErrorMessage(err, "Bug not found")));
  }, [id]);

  const set = (field) => (e) => setForm(p => ({ ...p, [field]: e.target.value }));

  const handleModuleChange = async (e) => {
    const moduleId = e.target.value;
    setForm(p => ({ ...p, module: moduleId, feature: "" }));
    if (!moduleId) { setFeatures([]); return; }
    try {
      const fr = await getFeatures(moduleId);
      setFeatures(fr.data.features);
    } catch { setFeatures([]); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      payload.tags = form.tags ? form.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
      if (!payload.module) payload.module = null;
      if (!payload.feature) payload.feature = null;
      if (!payload.assignedTo) payload.assignedTo = null;
      if (!payload.dueDate) payload.dueDate = null;
      if (!payload.environment) payload.environment = null;
      await updateBug(id, payload);
      toast.success("Bug updated!");
      navigate(`/bugs/${id}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Update failed"));
    } finally {
      setSaving(false);
    }
  };

  if (!form && loadError) return (
    <div className="max-w-lg mx-auto text-center py-20">
      <h1 className="text-lg font-semibold text-notion-text mb-2">Bug unavailable</h1>
      <p role="alert" className="text-notion-muted text-sm mb-6">{loadError}</p>
      <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Go Back</button>
    </div>
  );

  if (!form) return (
    <div role="status" className="flex flex-col items-center justify-center h-64 gap-3">
      <div aria-hidden="true" className="w-6 h-6 border-2 border-notion-accent border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-notion-muted">Loading bug...</p>
    </div>
  );

  // Any non-viewer project role can edit (server enforces this too).
  if (originalBug && project && !canEditBug(user, originalBug, project)) {
    return (
      <div className="max-w-lg mx-auto text-center py-20">
        <h1 className="text-lg font-semibold text-notion-text mb-2">Read-only access</h1>
        <p className="text-notion-muted text-sm mb-6">Viewers cannot edit bugs. Ask a project admin for a working role.</p>
        <button type="button" onClick={() => navigate(`/bugs/${id}`)} className="btn-secondary">View Bug</button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        {/* Compact header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-notion-muted mb-1">
              <button onClick={() => navigate(-1)} className="hover:text-notion-accent">← Back</button>
              <span>·</span>
              <span className="font-mono">{originalBug?.bugId}</span>
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-notion-text">Edit Bug</h1>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary btn-sm">Discard</button>
            <button form="edit-bug-form" type="submit" disabled={saving} className="btn-primary btn-sm">
              {saving ? (
                <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Save Changes
                </>
              )}
            </button>
          </div>
        </div>

        <form id="edit-bug-form" onSubmit={handleSubmit}>
          {/* Two-column layout: main left, meta right */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* LEFT — bug text content */}
            <div className="lg:col-span-2 space-y-4">
              <div className="card space-y-4">
                <div>
                  <label htmlFor="editbug-title" className="label">Title *</label>
                  <input id="editbug-title" className="input" value={form.title} onChange={set("title")} required placeholder="Short description of the bug" />
                </div>
                <div>
                  <label htmlFor="editbug-description" className="label">Description</label>
                  <textarea id="editbug-description" className="input resize-none" rows={4} value={form.description} onChange={set("description")} placeholder="Describe the bug in detail..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="editbug-steps" className="label">Steps to Reproduce</label>
                    <textarea id="editbug-steps" className="input resize-none" rows={4} value={form.stepsToReproduce} onChange={set("stepsToReproduce")} placeholder={"1. Go to...\n2. Click on...\n3. See error"} />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="editbug-expected" className="label">Expected Result</label>
                      <textarea id="editbug-expected" className="input resize-none" rows={1} value={form.expectedResult} onChange={set("expectedResult")} placeholder="What should happen?" />
                    </div>
                    <div>
                      <label htmlFor="editbug-actual" className="label">Actual Result</label>
                      <textarea id="editbug-actual" className="input resize-none" rows={1} value={form.actualResult} onChange={set("actualResult")} placeholder="What actually happens?" />
                    </div>
                    <div>
                      <label htmlFor="editbug-tags" className="label">Tags (comma-separated)</label>
                      <input id="editbug-tags" className="input" value={form.tags} onChange={set("tags")} placeholder="ui, critical, auth" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT — meta sidebar */}
            <div className="space-y-4">
              {/* Classification */}
              <div className="card space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-notion-muted">Classification</h3>
                <div>
                  <label className="label">Priority</label>
                  <div className="space-y-1.5">
                    {PRIORITIES.map(p => (
                      <label key={p} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border cursor-pointer transition-all ${form.priority === p ? "border-notion-accent bg-notion-accent/10" : "border-notion-border hover:border-notion-accent/40"}`}>
                        <input type="radio" name="editbug-priority" className="sr-only" value={p} checked={form.priority === p} onChange={set("priority")} />
                        <span className="w-2 h-2 rounded-full" style={{ background: PRIORITY_COLORS[p] }} />
                        <span className="text-xs text-notion-text">{p}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="editbug-type" className="label">Type</label>
                  <select id="editbug-type" className="input" value={form.type} onChange={set("type")}>
                    {TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="editbug-status" className="label">Status</label>
                  <select id="editbug-status" className="input" value={form.status} onChange={set("status")}>
                    {statusOptions(originalBug?.status || form.status, projectRole(user, project)).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <p className="field-hint">Only workflow moves from {originalBug?.status} are offered.</p>
                </div>
              </div>

              {/* Assignment & Location */}
              <div className="card space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-notion-muted">Assignment</h3>
                <div>
                  <label htmlFor="editbug-assigned" className="label">Assigned To</label>
                  <select id="editbug-assigned" className="input" value={form.assignedTo} onChange={set("assignedTo")}>
                    <option value="">Unassigned</option>
                    {members.map(({ user: member }) => <option key={member._id} value={member._id}>{member.name}</option>)}
                  </select>
                </div>
                {modules.length > 0 && (
                  <div>
                    <label htmlFor="editbug-module" className="label">Module</label>
                    <select id="editbug-module" className="input" value={form.module} onChange={handleModuleChange}>
                      <option value="">None</option>
                      {modules.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                    </select>
                  </div>
                )}
                {features.length > 0 && (
                  <div>
                    <label htmlFor="editbug-feature" className="label">Feature</label>
                    <select id="editbug-feature" className="input" value={form.feature} onChange={set("feature")}>
                      <option value="">None</option>
                      {features.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
                    </select>
                  </div>
                )}
                {/* Read-only project */}
                <div>
                  <label className="label">Project</label>
                  <p className="text-sm text-notion-text bg-notion-hover px-3 py-2 rounded-md">{originalBug?.project?.name || "—"}</p>
                </div>
              </div>

              <div className="card space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-notion-muted">Severity &amp; Release</h3>
                <BugMetaFields form={form} set={set} idPrefix="editbug" />
                <WatchersPicker
                  watchers={form.watchers}
                  onChange={watchers => setForm(p => ({ ...p, watchers }))}
                  members={members}
                />
              </div>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
