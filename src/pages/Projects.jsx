import { useState, useEffect, useId } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getProjects, createProject, deleteProject, addMember, removeMember, searchUserByEmail, updateMemberRole } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useAuth, normalizeEmail } from '../context/Authcontext';
import { timeAgo } from '../utils/helpers';
import { Avatar, RoleChip } from '../components/ui';
import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../utils/constants';
import { canDeleteProject, canManageMembers, normalizeMembers, MANAGE_REASON } from '../utils/permissions';
import useModalA11y from '../hooks/useModalA11y';
import toast from 'react-hot-toast';

const Modal = ({ open, onClose, title, children }) => {
  const titleId = useId();
  const dialogRef = useModalA11y(open, onClose);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            className="bg-notion-surface border border-notion-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden text-notion-text max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <h2 id={titleId} className="sr-only">{title}</h2>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Projects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = (searchParams.get('search') || '').trim().toLowerCase();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', description: '' });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const [inviteProject, setInviteProject] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searched, setSearched] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteRole, setInviteRole] = useState('developer');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const r = await getProjects();
      setProjects(r.data.projects || []);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load projects'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  // Invite lookup: debounced, exact-email only. We never preload all users.
  useEffect(() => {
    const email = normalizeEmail(userSearch);
    setSearched(false);
    setSearchError('');
    if (!inviteProject || !EMAIL_RE.test(email)) {
      setSearchResults([]);
      setSearching(false);
      return undefined;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const r = await searchUserByEmail(email);
        setSearchResults(r.data.users || []);
        setSearched(true);
      } catch (err) {
        setSearchResults([]);
        setSearchError(apiErrorMessage(err, 'User search failed'));
        setSearched(true);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [userSearch, inviteProject]);

  const handleCreate = async e => {
    e.preventDefault();
    const name = createForm.name.trim();
    if (!name) { setCreateError('Project name is required'); return; }
    setCreateError('');
    setCreating(true);
    try {
      const r = await createProject({ name, description: createForm.description.trim() });
      toast.success('Project created!');
      setShowCreate(false);
      setCreateForm({ name: '', description: '' });
      const created = r.data.project;
      if (created?._id) navigate(`/projects/${created._id}`);
      else fetchProjects();
    } catch (err) {
      setCreateError(apiErrorMessage(err, 'Failed to create project'));
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (userId) => {
    if (!inviteProject) return;
    if (normalizeMembers(inviteProject).some(m => m.user._id === userId)) return toast.error('User is already a member');
    setInviting(true);
    try {
      await addMember(inviteProject._id, { userId, role: inviteRole });
      setSearchResults([]);
      setUserSearch('');
      toast.success(`Member added as ${ROLE_LABELS[inviteRole]}`);
      await fetchProjects();
      setInviteProject(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to add member'));
    } finally {
      setInviting(false);
    }
  };

  const handleMemberRole = async (member, role) => {
    if (!inviteProject) return;
    try {
      await updateMemberRole(inviteProject._id, member.user._id, role);
      toast.success(`${member.user.name} is now ${ROLE_LABELS[role]}`);
      await fetchProjects();
      setInviteProject(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to change role'));
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!inviteProject) return;
    try {
      await removeMember(inviteProject._id, userId);
      toast.success('Member removed');
      await fetchProjects();
      setInviteProject(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to remove member'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProject(deleteTarget._id);
      toast.success('Project deleted');
      setDeleteTarget(null);
      fetchProjects();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to delete project'));
    } finally {
      setDeleting(false);
    }
  };

  const visibleProjects = searchQuery
    ? projects.filter(p =>
        p.name?.toLowerCase().includes(searchQuery) ||
        p.description?.toLowerCase().includes(searchQuery))
    : projects;

  const inviteMembers = inviteProject ? normalizeMembers(inviteProject) : [];
  const inviteCandidates = searchResults.filter(u =>
    u._id !== user?._id && !inviteMembers.some(m => m.user._id === u._id)
  );
  const canManageInvite = inviteProject ? canManageMembers(user, inviteProject) : false;

  return (
    <div className="max-w-6xl mx-auto px-2">
      <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
        <div>
          <p className="text-xs text-notion-muted uppercase tracking-widest mb-1 font-medium">Workspace</p>
          <h1 className="text-lg font-semibold tracking-tight text-notion-text">Projects</h1>
        </div>
        <button id="create-project-btn" type="button" onClick={() => setShowCreate(true)} className="btn-primary btn-sm">
          <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Project
        </button>
      </div>

      {searchQuery && (
        <div className="flex items-center gap-3 mb-5 text-sm text-notion-muted" role="status">
          <span>{visibleProjects.length} project{visibleProjects.length !== 1 ? 's' : ''} matching “{searchParams.get('search')}”</span>
          <button type="button" onClick={() => setSearchParams({})} className="btn-secondary btn-sm">Clear search</button>
        </div>
      )}

      {error && (
        <div role="alert" className="error-banner mb-5">
          <span>{error}</span>
          <button type="button" onClick={fetchProjects} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-label="Loading projects" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => (
            <div key={i} aria-hidden="true" className="h-44 rounded-lg skeleton border border-notion-border" />
          ))}
        </div>
      ) : visibleProjects.length === 0 ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center justify-center py-32 text-center">
          <div aria-hidden="true" className="w-16 h-16 rounded-2xl bg-notion-surface border border-notion-border flex items-center justify-center mb-4">
            <svg className="w-7 h-7 text-notion-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          </div>
          <h2 className="text-base font-semibold text-notion-text mb-1">
            {searchQuery ? 'No projects match your search' : 'No projects yet'}
          </h2>
          <p className="text-sm text-notion-muted mb-5">
            {searchQuery ? 'Try a different search term.' : 'Create a project to start tracking bugs'}
          </p>
          {searchQuery
            ? <button type="button" onClick={() => setSearchParams({})} className="btn-secondary btn-sm">Clear search</button>
            : <button type="button" onClick={() => setShowCreate(true)} className="btn-primary btn-sm">Create Project</button>}
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleProjects.map((project, i) => (
            <motion.article
              key={project._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 10) * 0.05 }}
              className="group relative bg-notion-surface border border-notion-border rounded-lg overflow-hidden cursor-pointer hover:border-notion-muted/60 hover:shadow-md hover:-translate-y-px focus-within:border-notion-accent focus-within:ring-2 focus-within:ring-notion-accent/25 transition duration-150"
            >
              <div className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div aria-hidden="true" className="w-8 h-8 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center font-semibold text-sm shrink-0">
                    {project.name?.[0]?.toUpperCase()}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Manage members of ${project.name}`}
                      title="Manage members"
                      onClick={() => { setInviteProject(project); setUserSearch(''); setSearchResults([]); }}
                      className="icon-btn relative z-10"
                    >
                      <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                      </svg>
                    </button>
                    {canDeleteProject(user, project) && (
                      <button
                        type="button"
                        aria-label={`Delete project ${project.name}`}
                        title="Delete project"
                        onClick={() => setDeleteTarget(project)}
                        className="icon-btn relative z-10 hover:text-red-500"
                      >
                        <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="font-semibold text-sm leading-snug mb-1 line-clamp-1">
                  <Link
                    to={`/projects/${project._id}`}
                    aria-label={`Open project ${project.name}`}
                    className="text-notion-text group-hover:text-notion-accent after:absolute after:inset-0 after:content-[''] focus:outline-none"
                  >
                    {project.name}
                  </Link>
                </h2>
                <p className="text-xs text-notion-muted line-clamp-2 leading-relaxed min-h-[2.5rem]">
                  {project.description || 'No description'}
                </p>

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-notion-border">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5" aria-hidden="true">
                      {normalizeMembers(project).slice(0, 4).map(m => (
                        <Avatar key={m.user._id} user={m.user} size={22} className="ring-2 ring-notion-surface" />
                      ))}
                      {normalizeMembers(project).length > 4 && (
                        <span className="w-[22px] h-[22px] rounded-full ring-2 ring-notion-surface bg-notion-hover flex items-center justify-center text-notion-muted text-[9px]">
                          +{normalizeMembers(project).length - 4}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-notion-muted">
                      {normalizeMembers(project).length} member{normalizeMembers(project).length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {project.myRole && <RoleChip role={project.myRole} />}
                    <span className="text-[10px] text-notion-muted">{timeAgo(project.createdAt)}</span>
                  </div>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      <Modal open={showCreate} onClose={() => !creating && setShowCreate(false)} title="New Project">
        <div className="px-6 pt-6 pb-2 border-b border-notion-border flex items-center justify-between">
          <p aria-hidden="true" className="text-base font-semibold text-notion-text">New Project</p>
          <button type="button" onClick={() => setShowCreate(false)} aria-label="Close new project dialog" className="icon-btn">
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleCreate} noValidate className="p-6 space-y-4">
          {createError && <p role="alert" className="error-banner">{createError}</p>}
          <div>
            <label htmlFor="create-project-name" className="label">Project Name <span aria-hidden="true" className="text-red-500">*</span></label>
            <input
              id="create-project-name" data-autofocus className="input"
              placeholder="e.g. E-Commerce App"
              value={createForm.name}
              onChange={e => setCreateForm(p => ({ ...p, name: e.target.value }))}
              aria-invalid={Boolean(createError)}
              required
            />
          </div>
          <div>
            <label htmlFor="create-project-description" className="label">Description</label>
            <textarea
              id="create-project-description" className="input resize-none" rows={3}
              placeholder="What is this project about?"
              value={createForm.description}
              onChange={e => setCreateForm(p => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="flex gap-3 justify-end pt-1">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button id="create-project-submit" type="submit" disabled={creating} className="btn-primary">
              {creating
                ? <span className="flex items-center gap-2"><span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating…</span>
                : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!inviteProject} onClose={() => setInviteProject(null)} title="Team Members">
        <div className="px-6 pt-6 pb-3 border-b border-notion-border flex items-center justify-between">
          <div>
            <p aria-hidden="true" className="text-base font-semibold text-notion-text">Team Members</p>
            <p className="text-xs text-notion-muted mt-0.5 line-clamp-1">{inviteProject?.name}</p>
          </div>
          <button type="button" onClick={() => setInviteProject(null)} aria-label="Close team members dialog" className="icon-btn">
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <p className="label mb-2">Current Members</p>
            <div className="space-y-1.5">
              {inviteMembers.length === 0 && (
                <p className="text-xs text-notion-muted text-center py-3 italic">No members yet</p>
              )}
              {inviteMembers.map(member => (
                <div key={member.user._id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-notion-hover/50">
                  <Avatar user={member.user} size={28} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-notion-text truncate">{member.user.name}</p>
                    <p className="text-[11px] text-notion-muted truncate">{member.user.email}</p>
                  </div>
                  {member.isOwner || !canManageInvite ? (
                    <RoleChip role={member.role || (member.isOwner ? 'owner' : 'developer')} />
                  ) : (
                    <>
                      <label htmlFor={`invite-role-${member.user._id}`} className="sr-only">
                        Role for {member.user.name}
                      </label>
                      <select
                        id={`invite-role-${member.user._id}`}
                        className="input input-sm w-28"
                        value={member.role || 'developer'}
                        onChange={e => handleMemberRole(member, e.target.value)}
                      >
                        {ASSIGNABLE_ROLES.map(role => (
                          <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                        ))}
                      </select>
                    </>
                  )}
                  {canManageInvite && !member.isOwner && (
                    <button type="button" onClick={() => handleRemoveMember(member.user._id)}
                      aria-label={`Remove ${member.user.name} from project`} title="Remove member" className="icon-btn hover:text-red-600">
                      <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="label mb-2">Add a Member</p>
            {canManageInvite ? (
              <>
                <label htmlFor="invite-email" className="sr-only">Exact email address of the person to add</label>
                <div className="relative mb-2">
                  <svg aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-notion-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0" />
                  </svg>
                  <input
                    id="invite-email" type="email" autoComplete="off" data-autofocus
                    className="input input-sm pl-8"
                    placeholder="Enter their exact email address…"
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    aria-describedby="invite-email-hint"
                  />
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <label htmlFor="invite-role" className="text-xs text-notion-muted">Role for new member</label>
                  <select id="invite-role" className="input input-sm w-32" value={inviteRole}
                    onChange={e => setInviteRole(e.target.value)}>
                    {ASSIGNABLE_ROLES.map(role => (
                      <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                    ))}
                  </select>
                </div>
                <p id="invite-email-hint" className="field-hint mb-3">
                  For privacy, people can only be found by their full email address. Manage roles and the audit log any time in Settings.
                </p>
                <div className="space-y-1.5" role="status" aria-live="polite">
                  {searching ? (
                    <p className="text-xs text-notion-muted text-center py-4">Searching…</p>
                  ) : searchError ? (
                    <p className="text-xs text-red-600 dark:text-red-400 text-center py-4">{searchError}</p>
                  ) : searched && inviteCandidates.length === 0 ? (
                    <p className="text-xs text-notion-muted text-center py-4 italic">
                      No available user found with that exact email (they may already be a member).
                    </p>
                  ) : inviteCandidates.map(u => (
                    <div key={u._id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-notion-hover transition-colors">
                      <Avatar user={u} size={26} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-notion-text truncate">{u.name}</p>
                        <p className="text-[10px] text-notion-muted truncate">{u.email}</p>
                      </div>
                      <button type="button" disabled={inviting} onClick={() => handleInvite(u._id)}
                        aria-label={`Add ${u.name} to project`} className="btn-secondary btn-sm shrink-0">
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-notion-muted">{MANAGE_REASON}.</p>
            )}
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)} title="Delete Project">
        <div className="p-6">
          <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center mb-4">
            <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p aria-hidden="true" className="text-base font-semibold text-notion-text mb-1">Delete Project?</p>
          <p className="text-sm text-notion-muted mb-5">
            <span className="font-medium text-notion-text">"{deleteTarget?.name}"</span> and all its modules, features and bugs will be deleted. This cannot be undone.
          </p>
          <div className="flex gap-3 justify-end">
            <button type="button" data-autofocus onClick={() => setDeleteTarget(null)} disabled={deleting} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handleDelete} disabled={deleting} className="btn-danger">
              {deleting
                ? <span className="flex items-center gap-2"><span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-red-300/30 border-t-red-300 rounded-full animate-spin" />Deleting…</span>
                : 'Delete Project'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
