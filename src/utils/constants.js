// Shared domain vocabulary for BugTrackr. Keep every enum, colour and the
// status workflow in one place so table / Kanban / forms / dashboard agree.

export const STATUSES = [
  'Open',
  'Assigned',
  'In Progress',
  'Fixed',
  'Ready for Retest',
  'Verified',
  'Resolved',
  'Closed',
  'Reopened',
];

export const PRIORITIES = ['Blocker', 'High', 'Medium', 'Low'];
export const SEVERITIES = ['Critical', 'Major', 'Minor', 'Trivial'];
export const BUG_TYPES = ['Bug', 'Suggestion', 'Improvement'];
export const ENVIRONMENTS = ['Production', 'Staging', 'QA', 'Development', 'Local', 'Other'];

// Project-scoped roles (Phase 1 RBAC). Global account roles (Admin/QA/
// Developer) are legacy and only used as a fallback in permissions.js.
export const PROJECT_ROLES = ['owner', 'admin', 'qa', 'developer', 'viewer'];
export const ASSIGNABLE_ROLES = ['admin', 'qa', 'developer', 'viewer'];
export const ROLE_LABELS = {
  owner: 'Owner',
  admin: 'Admin',
  qa: 'QA',
  developer: 'Developer',
  viewer: 'Viewer',
};

// Allowed status workflow. The server enforces the same graph; the UI only
// offers these moves so users are not set up to fail.
export const STATUS_TRANSITIONS = {
  Open: ['Assigned', 'In Progress', 'Closed'],
  Assigned: ['Open', 'In Progress', 'Closed'],
  'In Progress': ['Assigned', 'Fixed', 'Resolved', 'Closed', 'Open'],
  Fixed: ['Ready for Retest', 'Reopened', 'Closed'],
  'Ready for Retest': ['Verified', 'Reopened', 'In Progress'],
  Verified: ['Closed', 'Reopened'],
  Resolved: ['Ready for Retest', 'Verified', 'Reopened', 'Closed'],
  Reopened: ['Assigned', 'In Progress', 'Closed'],
  Closed: ['Reopened'],
};

// Only these project roles may verify or close a bug.
export const VERIFY_CLOSE_ROLES = ['owner', 'admin', 'qa'];
export const TERMINAL_STATUSES = ['Verified', 'Closed'];

/**
 * Next statuses the UI may offer from `current` for `myRole`, excluding the
 * current status itself. Verified/Closed are hidden for non-QA roles; when
 * the role is unknown they are hidden too (fail closed, server decides).
 */
export function allowedTransitions(current, myRole) {
  const next = STATUS_TRANSITIONS[current] || [];
  return next.filter((status) => {
    if (status === 'Verified' || status === 'Closed') {
      return VERIFY_CLOSE_ROLES.includes(myRole);
    }
    return true;
  });
}

/** Options for a status <select>: current value first, then legal moves. */
export function statusOptions(current, myRole) {
  if (!current) return [...STATUSES];
  return [current, ...allowedTransitions(current, myRole).filter((s) => s !== current)];
}

export function canTransitionTo(current, target, myRole) {
  if (current === target) return true;
  return allowedTransitions(current, myRole).includes(target);
}

// Muted, corporate palette: one hue family per meaning, no rainbow pills.
export const STATUS_COLORS = {
  Open: '#2563eb',
  Assigned: '#7c3aed',
  'In Progress': '#d97706',
  Fixed: '#0891b2',
  'Ready for Retest': '#db2777',
  Verified: '#059669',
  Resolved: '#10b981',
  Closed: '#71717a',
  Reopened: '#dc2626',
};
export const PRIORITY_COLORS = {
  Blocker: '#dc2626',
  High: '#ea580c',
  Medium: '#ca8a04',
  Low: '#71717a',
};
export const SEVERITY_COLORS = {
  Critical: '#dc2626',
  Major: '#ea580c',
  Minor: '#ca8a04',
  Trivial: '#71717a',
};

export const PRIORITY_WEIGHT = { Blocker: 0, High: 1, Medium: 2, Low: 3 };
export const SEVERITY_WEIGHT = { Critical: 0, Major: 1, Minor: 2, Trivial: 3 };

export const SORT_OPTIONS = [
  { value: 'createdAt', label: 'Date created' },
  { value: 'updatedAt', label: 'Last updated' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'severity', label: 'Severity' },
  { value: 'status', label: 'Status' },
  { value: 'title', label: 'Title' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** 'overdue' | 'soon' (<= 7 days) | 'later' | null. Terminal bugs are never overdue. */
export function dueState(bug, now = new Date()) {
  if (!bug?.dueDate) return null;
  if (TERMINAL_STATUSES.includes(bug.status)) return 'later';
  const due = new Date(bug.dueDate);
  if (Number.isNaN(due.getTime())) return null;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffDays = Math.round((startOfDue - startOfToday) / DAY_MS);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 7) return 'soon';
  return 'later';
}

export function formatDueDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** yyyy-mm-dd for <input type="date">, '' when unset/invalid. */
export function toDateInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
