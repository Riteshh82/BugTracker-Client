import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getProject, getModules, createModule, getFeatures, createFeature, deleteModule, deleteFeature, deleteProject } from '../api';
import ConfirmModal from '../components/ConfirmModal';
import { apiErrorMessage } from '../api/axios';
import { useAuth } from '../context/Authcontext.jsx';
import {
  canDeleteFeatures,
  canDeleteModules,
  canDeleteProject,
  canWriteBugs,
  canWriteFeatures,
  canWriteModules,
  normalizeMembers,
  projectRole,
  CONTRIBUTE_REASON,
  DELETE_PROJECT_REASON,
  MANAGE_REASON,
} from '../utils/permissions';
import { Avatar, Modal, RoleChip } from '../components/ui';
import { loadProjectMembers } from '../utils/members';
import toast from 'react-hot-toast';

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState({});
  const [expandedModule, setExpandedModule] = useState(null);
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [showFeatureModal, setShowFeatureModal] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  // Confirm modals state
  const [confirmProject, setConfirmProject] = useState(false);
  const [confirmModule, setConfirmModule] = useState(null); // module object
  const [confirmFeature, setConfirmFeature] = useState(null); // { moduleId, feature }
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [loadingProject, setLoadingProject] = useState(true);

  const loadProject = () => {
    setLoadingProject(true);
    getProject(id)
      .then(r => {
        setProject(r.data.project);
        setLoadError('');
        loadProjectMembers(id, r.data.project).then(result => {
          if (result.myRole || result.permissions) {
            setProject(prev => ({ ...prev, myRole: result.myRole || prev?.myRole, permissions: result.permissions || prev?.permissions }));
          }
        }).catch(() => { /* fall back to project payload */ });
      })
      .catch(err => setLoadError(apiErrorMessage(err, 'Project not found')))
      .finally(() => setLoadingProject(false));
    getModules(id)
      .then(r => setModules(r.data.modules || []))
      .catch(err => toast.error(apiErrorMessage(err, 'Could not load modules')));
  };

  useEffect(loadProject, [id]);

  const loadFeatures = async (moduleId) => {
    if (features[moduleId]) return;
    try {
      const r = await getFeatures(moduleId);
      setFeatures(prev => ({ ...prev, [moduleId]: r.data.features || [] }));
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load features'));
    }
  };

  const handleExpandModule = (moduleId) => {
    if (expandedModule === moduleId) return setExpandedModule(null);
    setExpandedModule(moduleId);
    loadFeatures(moduleId);
  };

  const handleCreateModule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await createModule(id, form);
      setModules(prev => [...prev, r.data.module]);
      toast.success('Module created!');
      setShowModuleModal(false);
      setForm({ name: '', description: '' });
    } catch (err) { toast.error(apiErrorMessage(err, 'Failed to create module')); }
    setSaving(false);
  };

  const handleCreateFeature = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await createFeature(showFeatureModal, form);
      setFeatures(prev => ({ ...prev, [showFeatureModal]: [...(prev[showFeatureModal] || []), r.data.feature] }));
      toast.success('Feature created!');
      setShowFeatureModal(null);
      setForm({ name: '', description: '' });
    } catch (err) { toast.error(apiErrorMessage(err, 'Failed to create feature')); }
    setSaving(false);
  };

  // Delete handlers
  const handleDeleteProject = async () => {
    setDeleting(true);
    try {
      await deleteProject(id);
      toast.success('Project deleted');
      navigate('/projects');
    } catch (err) { toast.error(apiErrorMessage(err, 'Failed to delete project')); }
    setDeleting(false);
    setConfirmProject(false);
  };

  const handleDeleteModule = async () => {
    if (!confirmModule) return;
    setDeleting(true);
    try {
      await deleteModule(id, confirmModule._id);
      setModules(prev => prev.filter(m => m._id !== confirmModule._id));
      if (expandedModule === confirmModule._id) setExpandedModule(null);
      toast.success('Module and all contents deleted');
    } catch (err) { toast.error(apiErrorMessage(err, 'Failed to delete module')); }
    setDeleting(false);
    setConfirmModule(null);
  };

  const handleDeleteFeature = async () => {
    if (!confirmFeature) return;
    setDeleting(true);
    try {
      await deleteFeature(confirmFeature.moduleId, confirmFeature.feature._id);
      setFeatures(prev => ({
        ...prev,
        [confirmFeature.moduleId]: (prev[confirmFeature.moduleId] || []).filter(f => f._id !== confirmFeature.feature._id)
      }));
      toast.success('Feature and all bugs deleted');
    } catch (err) { toast.error(apiErrorMessage(err, 'Failed to delete feature')); }
    setDeleting(false);
    setConfirmFeature(null);
  };

  if (loadingProject && !project) return (
    <div role="status" className="flex flex-col items-center justify-center h-64 gap-3">
      <div aria-hidden="true" className="w-6 h-6 border-2 border-notion-accent border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-notion-muted">Loading project...</p>
    </div>
  );
  if (!project) return (
    <div className="max-w-md mx-auto text-center py-20">
      <h1 className="text-lg font-semibold text-notion-text mb-2">Project unavailable</h1>
      <p role="alert" className="text-sm text-notion-muted mb-6">{loadError || 'Project not found'}</p>
      <div className="flex gap-3 justify-center">
        <button type="button" onClick={loadProject} className="btn-primary btn-sm">Retry</button>
        <Link to="/projects" className="btn-secondary btn-sm">Back to projects</Link>
      </div>
    </div>
  );

  const myRole = projectRole(user, project);
  const canDeleteProj = canDeleteProject(user, project);
  const canAddModule = canWriteModules(user, project);
  const canAddFeature = canWriteFeatures(user, project);
  const canDeleteMod = canDeleteModules(user, project);
  const canDeleteFeat = canDeleteFeatures(user, project);
  const canReport = canWriteBugs(user, project);
  const memberList = normalizeMembers(project);
  const memberCount = memberList.length;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-notion-muted mb-2">
            <Link to="/projects" className="hover:text-notion-accent">Projects</Link>
            <span>›</span>
            <span className="text-notion-text">{project.name}</span>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-notion-text flex items-center gap-2 flex-wrap">{project.name} {myRole && <RoleChip role={myRole} />}</h1>
          <p className="text-notion-muted text-[13px] mt-1">{project.description || 'No description'}</p>
          <div className="flex items-center gap-2 mt-3">
            <span className="flex -space-x-1.5">
              {memberList.slice(0, 6).map(m => (
                <Avatar key={m.user._id} user={m.user} size={24} className="ring-2 ring-notion-bg" />
              ))}
            </span>
            <span className="text-xs text-notion-muted">{memberCount} member{memberCount !== 1 ? 's' : ''} (including owner)</span>
            <Link to={`/settings?project=${id}`} className="text-xs text-notion-accent hover:underline">
              Manage members &amp; audit
            </Link>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          <button onClick={() => navigate(`/projects/${id}/bugs`)} className="btn-secondary btn-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18M10 6h4M10 18h4" /></svg>
            Table View
          </button>
          <button onClick={() => navigate(`/projects/${id}/kanban`)} className="btn-secondary btn-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" /></svg>
            Kanban
          </button>
          <button onClick={() => navigate(`/bugs/new?project=${id}`)} disabled={!canReport}
            title={canReport ? undefined : CONTRIBUTE_REASON} className="btn-primary btn-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Report Bug
          </button>
          <button type="button" onClick={() => setConfirmProject(true)} disabled={!canDeleteProj}
            title={canDeleteProj ? undefined : DELETE_PROJECT_REASON}
            className="btn-sm px-3 rounded-lg text-xs text-red-600 dark:text-red-400 border border-red-400/40 hover:bg-red-400/10 transition-all inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            Delete Project
          </button>
        </div>
      </div>

      {/* Module Tree */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-notion-text">Modules & Features</h2>
          <button id="add-module-btn" type="button" onClick={() => setShowModuleModal(true)} disabled={!canAddModule}
            title={canAddModule ? undefined : CONTRIBUTE_REASON} className="btn-secondary btn-sm">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add Module
          </button>
        </div>

        {modules.length === 0 ? (
          <div className="text-center py-10 text-notion-muted">
            <p className="text-[13px]">No modules yet. Create your first module.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {modules.map(mod => (
              <div key={mod._id} className="border border-notion-border rounded-xl overflow-hidden">
                <div className="w-full flex items-center gap-3 px-4 py-3 hover:bg-notion-hover transition-colors">
                  <button type="button" onClick={() => handleExpandModule(mod._id)} aria-expanded={expandedModule === mod._id}
                    aria-label={`${expandedModule === mod._id ? 'Collapse' : 'Expand'} module ${mod.name}`}
                    className="flex items-center gap-3 flex-1 text-left min-h-[40px]">
                    <svg className={`w-4 h-4 text-notion-muted transition-transform ${expandedModule === mod._id ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                    <div className="w-6 h-6 rounded bg-notion-hover border border-notion-border flex items-center justify-center text-notion-muted text-xs font-semibold">{mod.name[0]}</div>
                    <span className="text-sm font-medium text-notion-text">{mod.name}</span>
                    <span className="text-xs text-notion-muted">{mod.description}</span>
                  </button>
                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={() => navigate(`/bugs/new?project=${id}&module=${mod._id}`)}
                      disabled={!canReport}
                      aria-label={`Add bug to module ${mod.name}`}
                      title={canReport ? 'Add bug to this module' : CONTRIBUTE_REASON}
                      className="icon-btn hover:text-notion-text"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmModule(mod)}
                      disabled={!canDeleteMod}
                      aria-label={`Delete module ${mod.name}`}
                      title={canDeleteMod ? 'Delete module' : MANAGE_REASON}
                      className="icon-btn text-red-500/70 hover:text-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {expandedModule === mod._id && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-t border-notion-border">
                      <div className="bg-notion-bg/30 p-3 space-y-1.5">
                        {(features[mod._id] || []).map(feat => (
                          <div key={feat._id} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-notion-hover text-sm text-notion-muted group">
                            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>
                            <span className="flex-1">{feat.name}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => navigate(`/bugs/new?project=${id}&module=${mod._id}&feature=${feat._id}`)}
                                disabled={!canReport}
                                aria-label={`Add bug to feature ${feat.name}`}
                                title={canReport ? 'Add bug to this feature' : CONTRIBUTE_REASON}
                                className="icon-btn hover:text-notion-text"
                              >
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmFeature({ moduleId: mod._id, feature: feat })}
                                disabled={!canDeleteFeat}
                                aria-label={`Delete feature ${feat.name}`}
                                title={canDeleteFeat ? 'Delete feature' : MANAGE_REASON}
                                className="icon-btn text-red-500/70 hover:text-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => { setShowFeatureModal(mod._id); setForm({ name: '', description: '' }); }}
                          disabled={!canAddFeature}
                          title={canAddFeature ? undefined : CONTRIBUTE_REASON}
                          className="btn-ghost btn-sm w-full justify-start text-notion-muted"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                          Add Feature
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Module Modal */}
      <Modal open={showModuleModal} onClose={() => setShowModuleModal(false)} title="Add Module">
        <form onSubmit={handleCreateModule} className="space-y-4">
          <div><label htmlFor="module-name" className="label">Module Name</label><input id="module-name" data-autofocus className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Authentication" required /></div>
          <div><label htmlFor="module-description" className="label">Description</label><input id="module-description" className="input" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional" /></div>
          <div className="flex gap-3 justify-end"><button type="button" onClick={() => setShowModuleModal(false)} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Create'}</button></div>
        </form>
      </Modal>

      {/* Feature Modal */}
      <Modal open={!!showFeatureModal} onClose={() => setShowFeatureModal(null)} title="Add Feature">
        <form onSubmit={handleCreateFeature} className="space-y-4">
          <div><label htmlFor="feature-name" className="label">Feature Name</label><input id="feature-name" data-autofocus className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Login Flow" required /></div>
          <div><label htmlFor="feature-description" className="label">Description</label><input id="feature-description" className="input" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional" /></div>
          <div className="flex gap-3 justify-end"><button type="button" onClick={() => setShowFeatureModal(null)} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Create'}</button></div>
        </form>
      </Modal>

      {/* Confirm Delete Project */}
      <ConfirmModal
        open={confirmProject}
        onClose={() => setConfirmProject(false)}
        onConfirm={handleDeleteProject}
        loading={deleting}
        title="Delete Project"
        message={`Are you sure you want to delete "${project.name}"? This will permanently delete all modules, features, and bugs inside it.`}
        confirmLabel="Delete Project"
      />

      {/* Confirm Delete Module */}
      <ConfirmModal
        open={!!confirmModule}
        onClose={() => setConfirmModule(null)}
        onConfirm={handleDeleteModule}
        loading={deleting}
        title="Delete Module"
        message={`Delete "${confirmModule?.name}"? All features and bugs inside this module will also be deleted.`}
        confirmLabel="Delete Module"
      />

      {/* Confirm Delete Feature */}
      <ConfirmModal
        open={!!confirmFeature}
        onClose={() => setConfirmFeature(null)}
        onConfirm={handleDeleteFeature}
        loading={deleting}
        title="Delete Feature"
        message={`Delete "${confirmFeature?.feature?.name}"? All bugs inside this feature will also be deleted.`}
        confirmLabel="Delete Feature"
      />
    </div>
  );
}
