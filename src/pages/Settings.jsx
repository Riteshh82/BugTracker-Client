import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  addMember,
  getProjectAudit,
  getProjects,
  removeMember,
  updateMemberRole,
} from '../api';
import { apiErrorMessage } from '../api/axios';
import { useAuth, normalizeEmail } from '../context/Authcontext.jsx';
import { useTheme } from '../context/ThemeContext';
import { ASSIGNABLE_ROLES, PROJECT_ROLES, ROLE_LABELS } from '../utils/constants';
import { loadProjectMembers } from '../utils/members';
import {
  AUDIT_REASON,
  MANAGE_REASON,
  ROLE_MATRIX,
  canManageMembers,
  canViewAudit,
  normalizeMembers,
  projectRole,
} from '../utils/permissions';
import { timeAgo } from '../utils/helpers';
import { Avatar, Chip, PageHeader, RoleChip } from '../components/ui';
import ConfirmModal from '../components/ConfirmModal';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUDIT_PAGE_SIZE = 20;

function Section({ title, description, children }) {
  return (
    <section className="card space-y-3" aria-label={title}>
      <div>
        <h2 className="text-sm font-semibold text-notion-text">{title}</h2>
        {description && <p className="text-xs text-notion-muted mt-0.5">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export default function Settings() {
  const { user, updateProfile, logout } = useAuth();
  const { isDark, toggleTheme, density, setDensity } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  // Profile
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', avatar: user?.avatar || '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Project admin
  const [projects, setProjects] = useState([]);
  const [projectsError, setProjectsError] = useState('');
  const requestedId = searchParams.get('project') || '';
  const selectedId =
    projects.length === 0
      ? requestedId
      : projects.some((p) => p._id === requestedId)
        ? requestedId
        : projects[0]._id;
  const project = useMemo(
    () => projects.find((p) => p._id === selectedId) || null,
    [projects, selectedId]
  );
  const [members, setMembers] = useState([]);
  const [membersMeta, setMembersMeta] = useState({ myRole: null, permissions: null });
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('developer');
  const [inviting, setInviting] = useState(false);
  const [roleBusyId, setRoleBusyId] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  // Audit
  const [audit, setAudit] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');

  useEffect(() => {
    getProjects()
      .then((r) => { setProjects(r.data.projects || []); setProjectsError(''); })
      .catch((err) => setProjectsError(apiErrorMessage(err, 'Could not load projects')));
  }, []);

  // Effective project = list entry enriched with members-endpoint meta.
  const effectiveProject = useMemo(() => {
    if (!project) return null;
    return {
      ...project,
      myRole: membersMeta.myRole || project.myRole,
      permissions: membersMeta.permissions || project.permissions,
    };
  }, [project, membersMeta]);

  const myRole = projectRole(user, effectiveProject);
  const canManage = canManageMembers(user, effectiveProject);
  const canAudit = canViewAudit(user, effectiveProject);

  const loadMembers = useCallback(async () => {
    if (!selectedId) return;
    setMembersLoading(true);
    try {
      const result = await loadProjectMembers(selectedId, project);
      setMembers(result.members);
      setMembersMeta({ myRole: result.myRole, permissions: result.permissions });
      setMembersError('');
    } catch (err) {
      // Fall back to whatever the project list already told us.
      setMembers(normalizeMembers(project));
      setMembersError(apiErrorMessage(err, 'Could not load project members'));
    } finally {
      setMembersLoading(false);
    }
    // project identity changes with the list; selectedId is the real key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => { loadMembers(); }, [loadMembers]);

  const loadAudit = useCallback(
    async (page, append = false) => {
      if (!selectedId) return;
      setAuditLoading(true);
      try {
        const r = await getProjectAudit(selectedId, { limit: AUDIT_PAGE_SIZE, page });
        const events = r.data.events || [];
        setAudit((prev) => (append ? [...prev, ...events] : events));
        setAuditTotal(r.data.total ?? events.length);
        setAuditPage(r.data.page || page);
        setAuditError('');
      } catch (err) {
        if (!append) setAudit([]);
        setAuditError(
          err?.response?.status === 403
            ? AUDIT_REASON
            : apiErrorMessage(err, 'Could not load the audit log')
        );
      } finally {
        setAuditLoading(false);
      }
    },
    [selectedId]
  );

  useEffect(() => {
    setAudit([]);
    setAuditTotal(0);
    if (selectedId && canAudit) loadAudit(1);
    else setAuditError('');
    // canAudit settles once members meta loads; refetch then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, canAudit]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    const name = profileForm.name.trim();
    if (!name) { setProfileError('Display name is required'); return; }
    setProfileError('');
    setProfileSaving(true);
    try {
      await updateProfile({ ...profileForm, name });
      toast.success('Profile updated');
    } catch (err) {
      setProfileError(apiErrorMessage(err, 'Update failed. Please try again.'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    const email = normalizeEmail(inviteEmail);
    if (!EMAIL_RE.test(email)) {
      toast.error('Enter the exact email address of the person to add');
      return;
    }
    setInviting(true);
    try {
      await addMember(selectedId, { email, role: inviteRole });
      toast.success(`Added ${email} as ${ROLE_LABELS[inviteRole]}`);
      setInviteEmail('');
      await loadMembers();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to add member'));
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member, role) => {
    setRoleBusyId(member.user._id);
    const previous = members;
    setMembers((prev) =>
      prev.map((m) => (m.user._id === member.user._id ? { ...m, role } : m))
    );
    try {
      await updateMemberRole(selectedId, member.user._id, role);
      toast.success(`${member.user.name} is now ${ROLE_LABELS[role]}`);
      await loadMembers();
    } catch (err) {
      setMembers(previous);
      toast.error(apiErrorMessage(err, 'Failed to change role'));
    } finally {
      setRoleBusyId('');
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeMember(selectedId, removeTarget.user._id);
      toast.success(`${removeTarget.user.name} removed from the project`);
      setRemoveTarget(null);
      await loadMembers();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to remove member'));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <PageHeader title="Settings" subtitle="Profile, preferences, project members, roles and audit log" />

      <Section title="Profile" description="How you appear to teammates. Email and account role are managed by the server.">
        <form onSubmit={handleProfileSubmit} noValidate className="space-y-3">
          {profileError && <p role="alert" className="error-banner">{profileError}</p>}
          <div className="flex items-center gap-3">
            <Avatar user={user} size={40} />
            <div className="min-w-0">
              <p className="text-sm font-medium text-notion-text truncate">{user?.name}</p>
              <p className="text-xs text-notion-muted truncate">{user?.email} · {user?.role}</p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="settings-name" className="label">Display name</label>
              <input
                id="settings-name"
                className="input"
                autoComplete="name"
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="settings-email" className="label">Email</label>
              <input id="settings-email" className="input" type="email" value={user?.email || ''} disabled />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={profileSaving} className="btn-primary btn-sm">
              {profileSaving ? 'Saving…' : 'Save profile'}
            </button>
            <button type="button" onClick={logout} className="btn-danger btn-sm">Sign out</button>
          </div>
        </form>
      </Section>

      <Section title="Preferences" description="Stored on this device.">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <span className="label" id="settings-theme-label">Theme</span>
            <div className="flex rounded-md border border-notion-border overflow-hidden w-fit" role="group" aria-labelledby="settings-theme-label">
              {[['Light', false], ['Dark', true]].map(([label, dark]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isDark === dark}
                  onClick={() => { if (isDark !== dark) toggleTheme(); }}
                  className={`px-3 py-1.5 text-xs min-h-[30px] ${
                    isDark === dark
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                      : 'bg-notion-surface text-notion-muted hover:text-notion-text'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="settings-density" className="label">Density</label>
            <select
              id="settings-density"
              className="input w-44"
              value={density}
              onChange={(e) => setDensity(e.target.value)}
            >
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </div>
        </div>
      </Section>

      <Section
        title="Project members & roles"
        description="Project roles control what each person can do. Viewers are read-only; only QA, admins and the owner can verify or close bugs."
      >
        {projectsError && <p role="alert" className="error-banner">{projectsError}</p>}
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="settings-project" className="label">Project</label>
            <select
              id="settings-project"
              className="input w-64 max-w-full"
              value={selectedId}
              onChange={(e) => setSearchParams(e.target.value ? { project: e.target.value } : {})}
            >
              {projects.length === 0 && <option value="">No projects</option>}
              {projects.map((p) => (
                <option key={p._id} value={p._id}>{p.name}</option>
              ))}
            </select>
          </div>
          {myRole && (
            <p className="text-xs text-notion-muted flex items-center gap-1.5 pb-1.5">
              Your role <RoleChip role={myRole} />
            </p>
          )}
        </div>

        {effectiveProject?.permissions?.length > 0 && (
          <div className="flex flex-wrap gap-1" aria-label="Your permissions in this project">
            {effectiveProject.permissions.map((perm) => (
              <Chip key={perm}>{perm}</Chip>
            ))}
          </div>
        )}

        {membersError && (
          <div role="alert" className="error-banner">
            <span>{membersError}</span>
            <button type="button" onClick={loadMembers} className="btn-secondary btn-sm shrink-0">Retry</button>
          </div>
        )}

        {membersLoading ? (
          <p role="status" className="text-xs text-notion-muted py-4">Loading members…</p>
        ) : (
          <div className="border border-notion-border rounded-lg overflow-x-auto">
            <table className="w-full">
              <caption className="sr-only">Project members and roles</caption>
              <thead>
                <tr className="border-b border-notion-border bg-notion-hover/50">
                  {['Member', 'Role', 'Joined', ''].map((label, i) => (
                    <th key={i} scope="col" className="table-header text-left px-3 py-2">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const isSelf = member.user._id === user?._id;
                  const locked = member.isOwner || !canManage;
                  return (
                    <tr key={member.user._id} className="table-row">
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-2 min-w-0">
                          <Avatar user={member.user} size={24} />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-medium text-notion-text truncate">
                              {member.user.name}{isSelf ? ' (you)' : ''}
                            </span>
                            <span className="block text-[11px] text-notion-muted truncate">{member.user.email}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {locked ? (
                          <RoleChip role={member.role || (member.isOwner ? 'owner' : 'developer')} />
                        ) : (
                          <>
                            <label htmlFor={`role-${member.user._id}`} className="sr-only">
                              Role for {member.user.name}
                            </label>
                            <select
                              id={`role-${member.user._id}`}
                              className="input input-sm w-32"
                              value={member.role || 'developer'}
                              disabled={roleBusyId === member.user._id}
                              onChange={(e) => handleRoleChange(member, e.target.value)}
                            >
                              {ASSIGNABLE_ROLES.map((role) => (
                                <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                              ))}
                            </select>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs text-notion-muted whitespace-nowrap">
                        {member.joinedAt ? timeAgo(member.joinedAt) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {canManage && !member.isOwner && (
                          <button
                            type="button"
                            onClick={() => setRemoveTarget(member)}
                            className="btn-ghost btn-sm text-red-600 dark:text-red-400"
                            aria-label={`Remove ${member.user.name} from project`}
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {members.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-xs text-notion-muted">
                      No members found for this project.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {canManage ? (
          <form onSubmit={handleInvite} className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[12rem]">
              <label htmlFor="settings-invite-email" className="label">Add member by exact email</label>
              <input
                id="settings-invite-email"
                type="email"
                autoComplete="off"
                className="input"
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="settings-invite-role" className="label">Role</label>
              <select
                id="settings-invite-role"
                className="input w-32"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
              >
                {ASSIGNABLE_ROLES.map((role) => (
                  <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={inviting || !selectedId} className="btn-primary btn-sm">
              {inviting ? 'Adding…' : 'Add member'}
            </button>
          </form>
        ) : (
          selectedId && <p className="text-xs text-notion-muted">{MANAGE_REASON}.</p>
        )}

        <details className="border border-notion-border rounded-lg">
          <summary className="px-3 py-2 text-[13px] font-medium text-notion-text cursor-pointer">
            What each role can do
          </summary>
          <div className="overflow-x-auto border-t border-notion-border">
            <table className="w-full">
              <caption className="sr-only">Role permission matrix</caption>
              <thead>
                <tr className="border-b border-notion-border">
                  <th scope="col" className="table-header text-left px-3 py-2">Capability</th>
                  {PROJECT_ROLES.map((role) => (
                    <th key={role} scope="col" className="table-header text-center px-2 py-2">{ROLE_LABELS[role]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROLE_MATRIX.map((row) => (
                  <tr key={row.capability} className="table-row">
                    <td className="px-3 py-1.5 text-xs text-notion-text">{row.capability}</td>
                    {PROJECT_ROLES.map((role) => (
                      <td key={role} className="px-2 py-1.5 text-center text-xs">
                        {row.roles.includes(role) ? (
                          <span aria-label="allowed" className="text-emerald-600 dark:text-emerald-400 font-semibold">✓</span>
                        ) : (
                          <span aria-label="not allowed" className="text-notion-muted">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Section>

      <Section title="Audit log" description="Project activity recorded by the server. Owner and admins only.">
        {!selectedId ? (
          <p className="text-xs text-notion-muted">Select a project to view its audit log.</p>
        ) : !canAudit ? (
          <p className="text-xs text-notion-muted">{AUDIT_REASON}.</p>
        ) : (
          <>
            {auditError && (
              <div role="alert" className="error-banner">
                <span>{auditError}</span>
                <button type="button" onClick={() => loadAudit(1)} className="btn-secondary btn-sm shrink-0">Retry</button>
              </div>
            )}
            {auditLoading && audit.length === 0 ? (
              <p role="status" className="text-xs text-notion-muted py-4">Loading audit log…</p>
            ) : audit.length === 0 && !auditError ? (
              <p className="text-xs text-notion-muted py-2">No audit events yet.</p>
            ) : (
              <ol className="divide-y divide-notion-border border border-notion-border rounded-lg overflow-hidden">
                {audit.map((event) => (
                  <li key={event._id} className="flex items-start gap-2.5 px-3 py-2">
                    <Avatar user={event.actor} name={event.actor?.name} size={22} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] text-notion-text leading-snug">
                        <span className="font-medium">{event.actor?.name || 'Someone'}</span>{' '}
                        {event.summary || String(event.action || '').replaceAll('_', ' ')}
                      </p>
                      <p className="text-[11px] text-notion-muted">
                        {event.entityType ? `${event.entityType} · ` : ''}
                        {event.createdAt ? new Date(event.createdAt).toLocaleString() : ''}
                        {event.createdAt ? ` (${timeAgo(event.createdAt)})` : ''}
                      </p>
                    </div>
                    {event.action && <Chip>{String(event.action).replaceAll('_', ' ')}</Chip>}
                  </li>
                ))}
              </ol>
            )}
            {audit.length < auditTotal && (
              <button
                type="button"
                disabled={auditLoading}
                onClick={() => loadAudit(auditPage + 1, true)}
                className="btn-secondary btn-sm"
              >
                {auditLoading ? 'Loading…' : `Load more (${audit.length} of ${auditTotal})`}
              </button>
            )}
          </>
        )}
      </Section>

      <ConfirmModal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemove}
        loading={removing}
        title="Remove member?"
        message={`${removeTarget?.user?.name || 'This member'} will lose access to this project. Bugs they reported or are assigned to are kept.`}
        confirmLabel="Remove member"
      />
    </div>
  );
}
