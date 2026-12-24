import { getProjectMembers, getProjectUsers } from '../api';
import { normalizeMembers } from './permissions';

/**
 * Load normalized project members ([{ user, role, isOwner, joinedAt }]).
 * Prefers the Phase 1 members endpoint (which also returns myRole +
 * permissions); falls back to the legacy scoped user lookup so pickers
 * keep working against an older API.
 * Returns { members, myRole, permissions }.
 */
export async function loadProjectMembers(projectId, project = null) {
  try {
    const res = await getProjectMembers(projectId);
    return {
      members: normalizeMembers(project, res.data.members || []),
      myRole: res.data.myRole || project?.myRole || null,
      permissions: res.data.permissions || project?.permissions || null,
    };
  } catch (err) {
    // 403/404 from a not-yet-deployed endpoint: try the legacy lookup.
    if (![403, 404, 501].includes(err?.response?.status)) throw err;
    const res = await getProjectUsers(projectId);
    return {
      members: normalizeMembers(project, res.data.users || []),
      myRole: project?.myRole || null,
      permissions: project?.permissions || null,
    };
  }
}
