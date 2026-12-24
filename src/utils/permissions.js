// Client-side permission gating mirrors the server rules so users are not
// offered actions that will fail. The server remains the security boundary.
export const idOf = (value) => (value && typeof value === 'object' ? value._id : value) || null;

export const isAdmin = (user) => user?.role === 'Admin';

export const isProjectOwner = (user, project) =>
  Boolean(user && project && idOf(project.owner) === user._id);

export const isProjectMember = (user, project) =>
  Boolean(
    user &&
      project &&
      (isProjectOwner(user, project) ||
        (project.members || []).some((m) => idOf(m) === user._id))
  );

// Owner or Admin: delete project/module/feature, manage members.
export const canManageProject = (user, project) =>
  isAdmin(user) || isProjectOwner(user, project);

// Owner, Admin or member: create modules/features/bugs, import.
export const canContribute = (user, project) =>
  isAdmin(user) || isProjectMember(user, project);

export const isReporter = (user, bug) => Boolean(user && bug && idOf(bug.createdBy) === user._id);
export const isAssignee = (user, bug) => Boolean(user && bug && idOf(bug.assignedTo) === user._id);

// Full edit / trash: reporter, project owner, or Admin.
export const canEditBug = (user, bug, project) =>
  isAdmin(user) || isReporter(user, bug) || isProjectOwner(user, project);

// Status/priority changes: reporter, assignee, project member/owner, or Admin.
// If project membership data is unavailable, fall back to reporter/assignee/admin.
export const canChangeBugStatus = (user, bug, project) =>
  isAdmin(user) ||
  isReporter(user, bug) ||
  isAssignee(user, bug) ||
  (project ? isProjectMember(user, project) : false);

export const MANAGE_REASON = 'Only the project owner or an Admin can do this';
export const CONTRIBUTE_REASON = 'Only project members can do this';
export const EDIT_BUG_REASON = 'Only the reporter, project owner or an Admin can do this';
export const STATUS_REASON = 'Only the reporter, assignee, project members or an Admin can change this';
