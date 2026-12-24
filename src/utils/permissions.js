// Client-side permission gating mirrors the server RBAC rules so users are
// not offered actions that will fail. The server remains the security
// boundary. Preference order: backend `permissions[]`, then `myRole`, then
// a legacy fallback derived from owner/members + the global account role.
import { PROJECT_ROLES, VERIFY_CLOSE_ROLES, allowedTransitions } from './constants';

export const idOf = (value) => (value && typeof value === 'object' ? value._id : value) || null;

export const isAdmin = (user) => user?.role === 'Admin';

export const isProjectOwner = (user, project) =>
  Boolean(user && project && idOf(project.owner) === user._id);

/**
 * Normalize the many member shapes the API has used into
 * [{ user: {_id,name,email,avatar,role}, role, isOwner, joinedAt }].
 * Handles: members endpoint entries, legacy populated user objects, and
 * { user, role } subdocuments embedded on the project.
 */
export function normalizeMembers(project, membersPayload) {
  const raw = membersPayload || project?.members || [];
  const ownerId = idOf(project?.owner);
  const seen = new Set();
  const normalized = [];
  const push = (entry) => {
    if (!entry) return;
    const user = entry.user && typeof entry.user === 'object' ? entry.user : entry;
    const userId = idOf(user);
    if (!userId || seen.has(userId)) return;
    seen.add(userId);
    const role = PROJECT_ROLES.includes(entry.role)
      ? entry.role
      : userId === ownerId
        ? 'owner'
        : null;
    normalized.push({
      user: {
        _id: userId,
        name: user.name || 'Unknown user',
        email: user.email || '',
        avatar: user.avatar || '',
        role: user.role || '',
      },
      role,
      isOwner: Boolean(entry.isOwner) || userId === ownerId || role === 'owner',
      joinedAt: entry.joinedAt || null,
    });
  };
  // Owner first when we know them and they are not already in the list.
  if (project?.owner && typeof project.owner === 'object') {
    push({ user: project.owner, role: 'owner', isOwner: true });
  }
  (Array.isArray(raw) ? raw : []).forEach(push);
  return normalized;
}

export const isProjectMember = (user, project) =>
  Boolean(
    user &&
      project &&
      (isProjectOwner(user, project) ||
        normalizeMembers(project).some((m) => m.user._id === user._id) ||
        Boolean(project.myRole))
  );

/**
 * The caller's project role: backend `myRole` first, then an embedded
 * member role, then legacy derivation (owner > global Admin > global QA >
 * member-as-developer). Returns null when there is no relationship.
 */
export function projectRole(user, project) {
  if (!user || !project) return null;
  if (PROJECT_ROLES.includes(project.myRole)) return project.myRole;
  if (isProjectOwner(user, project)) return 'owner';
  const mine = normalizeMembers(project).find((m) => m.user._id === user._id);
  if (mine?.role) return mine.role;
  if (isAdmin(user)) return 'admin';
  if (mine) return user.role === 'QA' ? 'qa' : 'developer';
  return null;
}

// Backend permission strings are matched against aliases so a naming tweak
// server-side does not silently unlock or lock the whole UI.
const PERMISSION_ALIASES = {
  'project:update': ['project:update', 'project.edit', 'updateProject', 'project:write'],
  'project:delete': ['project:delete', 'project.delete', 'deleteProject'],
  'members:manage': ['members:manage', 'member:manage', 'members:write', 'project:members'],
  'module:write': ['module:write', 'modules:write', 'module:create', 'module:update'],
  'module:delete': ['module:delete', 'modules:delete'],
  'feature:write': ['feature:write', 'features:write', 'feature:create', 'feature:update'],
  'feature:delete': ['feature:delete', 'features:delete'],
  'bug:write': ['bug:write', 'bugs:write', 'bug:create', 'bug:update'],
  'bug:delete': ['bug:delete', 'bugs:delete'],
  'audit:view': ['audit:view', 'audit:read', 'project:audit'],
  'bug:export': ['bug:export', 'bugs:export', 'export'],
};

/** true/false when the backend sent permissions[], otherwise null (unknown). */
export function backendPermission(project, capability) {
  const list = project?.permissions;
  if (!Array.isArray(list) || list.length === 0) return null;
  if (list.includes('*')) return true;
  const aliases = PERMISSION_ALIASES[capability] || [capability];
  return aliases.some((alias) => list.includes(alias));
}

function gate(user, project, capability, roleFallback) {
  const fromBackend = backendPermission(project, capability);
  if (fromBackend !== null) return fromBackend;
  return roleFallback(projectRole(user, project));
}

const inRoles = (...roles) => (role) => roles.includes(role);
const nonViewer = (role) => Boolean(role) && role !== 'viewer';

export const canUpdateProject = (user, project) =>
  gate(user, project, 'project:update', inRoles('owner', 'admin'));

// Delete is owner-only once RBAC data exists; legacy global Admins keep
// their old ability only when the project carries no role/permission data.
export const canDeleteProject = (user, project) => {
  const fromBackend = backendPermission(project, 'project:delete');
  if (fromBackend !== null) return fromBackend;
  if (PROJECT_ROLES.includes(project?.myRole)) return project.myRole === 'owner';
  return isProjectOwner(user, project) || isAdmin(user);
};

export const canManageMembers = (user, project) =>
  gate(user, project, 'members:manage', inRoles('owner', 'admin'));

export const canWriteModules = (user, project) =>
  gate(user, project, 'module:write', nonViewer);
export const canDeleteModules = (user, project) =>
  gate(user, project, 'module:delete', inRoles('owner', 'admin'));
export const canWriteFeatures = (user, project) =>
  gate(user, project, 'feature:write', nonViewer);
export const canDeleteFeatures = (user, project) =>
  gate(user, project, 'feature:delete', inRoles('owner', 'admin'));

export const canWriteBugs = (user, project) =>
  gate(user, project, 'bug:write', nonViewer);
export const canViewAudit = (user, project) =>
  gate(user, project, 'audit:view', inRoles('owner', 'admin'));
export const canExportBugs = (user, project) =>
  gate(user, project, 'bug:export', nonViewer);

export const isReporter = (user, bug) => Boolean(user && bug && idOf(bug.createdBy) === user._id);
export const isAssignee = (user, bug) => Boolean(user && bug && idOf(bug.assignedTo) === user._id);
export const isWatcher = (user, bug) =>
  Boolean(user && bug && (bug.watchers || []).some((w) => idOf(w) === user._id));

// Bug delete: owner/admin, or the reporter (never a viewer).
export const canDeleteBug = (user, bug, project) => {
  const role = projectRole(user, project);
  if (role === 'viewer') return false;
  const fromBackend = backendPermission(project, 'bug:delete');
  if (fromBackend !== null) return fromBackend || isReporter(user, bug);
  if (role) return role === 'owner' || role === 'admin' || isReporter(user, bug);
  return isAdmin(user) || isReporter(user, bug);
};

// Full edit: any non-viewer project role. Without project data, fall back
// to the legacy reporter/assignee/admin rule.
export const canEditBug = (user, bug, project) => {
  if (project && (project.myRole || project.permissions)) return canWriteBugs(user, project);
  if (project && projectRole(user, project)) return canWriteBugs(user, project);
  return isAdmin(user) || isReporter(user, bug) || isAssignee(user, bug);
};

export const canChangeBugStatus = (user, bug, project) => canEditBug(user, bug, project);

/** Whether the UI may offer moving `bug` to `target` status. */
export function canTransition(user, bug, project, target) {
  if (!canChangeBugStatus(user, bug, project)) return false;
  return allowedTransitions(bug?.status, projectRole(user, project)).includes(target);
}

export const canVerifyOrClose = (user, project) =>
  VERIFY_CLOSE_ROLES.includes(projectRole(user, project));

// Backwards-compatible names used across the existing pages.
export const canManageProject = (user, project) =>
  canUpdateProject(user, project) || canManageMembers(user, project);
export const canContribute = (user, project) => canWriteBugs(user, project);

export const MANAGE_REASON = 'Only the project owner or an admin can do this';
export const DELETE_PROJECT_REASON = 'Only the project owner can delete this project';
export const CONTRIBUTE_REASON = 'Viewers have read-only access to this project';
export const EDIT_BUG_REASON = 'Viewers have read-only access; ask an admin for a working role';
export const DELETE_BUG_REASON = 'Only the reporter, project owner or an admin can delete this bug';
export const STATUS_REASON = 'Viewers have read-only access to this project';
export const EXPORT_REASON = 'Viewers cannot export bugs';
export const AUDIT_REASON = 'Only the project owner or an admin can view the audit log';

// Display matrix for Settings. Mirrors the gates above.
export const ROLE_MATRIX = [
  { capability: 'View project, bugs and comments', roles: ['owner', 'admin', 'qa', 'developer', 'viewer'] },
  { capability: 'Create / edit bugs, modules and features', roles: ['owner', 'admin', 'qa', 'developer'] },
  { capability: 'Verify or close bugs', roles: ['owner', 'admin', 'qa'] },
  { capability: 'Delete bugs (or reporter)', roles: ['owner', 'admin'] },
  { capability: 'Delete modules / features', roles: ['owner', 'admin'] },
  { capability: 'Export bugs to CSV', roles: ['owner', 'admin', 'qa', 'developer'] },
  { capability: 'Update project settings', roles: ['owner', 'admin'] },
  { capability: 'Manage members and roles', roles: ['owner', 'admin'] },
  { capability: 'View audit log', roles: ['owner', 'admin'] },
  { capability: 'Delete project', roles: ['owner'] },
];
