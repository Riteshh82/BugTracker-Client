import { API_ORIGIN } from '../api/axios';

// Priority badge CSS class
export const priorityClass = (p) => ({
  Blocker: 'badge-blocker',
  High: 'badge-high',
  Medium: 'badge-medium',
  Low: 'badge-low',
}[p] || 'badge-low');

// Status badge CSS class
export const statusClass = (s) => ({
  'Open': 'badge-open',
  'Assigned': 'badge-assigned',
  'In Progress': 'badge-in-progress',
  'Fixed': 'badge-fixed',
  'Ready for Retest': 'badge-retest',
  'Verified': 'badge-verified',
  'Resolved': 'badge-resolved',
  'Closed': 'badge-closed',
  'Reopened': 'badge-reopened',
}[s] || 'badge-open');

// Severity badge CSS class
export const severityClass = (s) => ({
  Critical: 'badge-sev-critical',
  Major: 'badge-sev-major',
  Minor: 'badge-sev-minor',
  Trivial: 'badge-sev-trivial',
}[s] || 'badge-sev-trivial');

// Type badge
export const typeClass = (t) => ({
  Bug: 'badge-bug',
  Suggestion: 'badge-suggestion',
  Improvement: 'badge-improvement',
}[t] || 'badge-bug');

// Priority dot color
export const priorityColor = (p) => ({
  Blocker: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#22c55e',
}[p] || '#22c55e');

// Relative time
export const timeAgo = (date) => {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
};

// Avatar initials
export const initials = (name = '') =>
  name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

// Avatar color from name
export const avatarColor = (name = '') => {
  const colors = ['#3f3f46','#52525b','#404040','#57534e','#44403c','#334155','#3f3f46'];
  let hash = 0;
  for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
};


// Only render attachment URLs we trust: https, or relative signed
// /api/uploads/... (current) and legacy /uploads/... paths. Anything else
// (http, javascript:, data:, protocol-relative, external hosts) is dropped.
export const safeScreenshotUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('/api/uploads/') || url.startsWith('/uploads/')) {
    return API_ORIGIN ? `${API_ORIGIN}${url}` : url;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const isAllowedAttachment = (file) =>
  file.type.startsWith('image/') ||
  file.type === 'application/pdf' ||
  /\.(png|jpe?g|gif|webp|svg|bmp|pdf)$/i.test(file.name);

// Validate a batch being appended to `existingCount` files.
// Returns { accepted: File[], errors: string[] }.
export const validateAttachments = (incoming, existingCount = 0) => {
  const accepted = [];
  const errors = [];
  for (const file of incoming) {
    if (existingCount + accepted.length >= MAX_ATTACHMENTS) {
      errors.push(`Maximum ${MAX_ATTACHMENTS} files allowed — "${file.name}" was not added.`);
    } else if (!isAllowedAttachment(file)) {
      errors.push(`"${file.name}" is not an image or PDF.`);
    } else if (file.size > MAX_ATTACHMENT_BYTES) {
      errors.push(`"${file.name}" is larger than 10MB.`);
    } else {
      accepted.push(file);
    }
  }
  return { accepted, errors };
};

// Derive an internal destination from whatever shape a notification has.
// Only same-app absolute paths are trusted.
export function notificationTarget(n) {
  if (!n) return null;
  const raw = n.link || n.url || n.path;
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  const bugId = n.bug?._id || n.relatedBug?._id || (typeof n.bug === 'string' ? n.bug : null) ||
    (n.entityType === 'Bug' ? n.entityId : null);
  if (bugId) return `/bugs/${bugId}`;
  const projectId = n.project?._id || (typeof n.project === 'string' ? n.project : null) ||
    (n.entityType === 'Project' ? n.entityId : null);
  if (projectId) return `/projects/${projectId}`;
  return null;
}
