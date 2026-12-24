import { forwardRef, useId } from 'react';
import useModalA11y from '../../hooks/useModalA11y';
import { initials } from '../../utils/helpers';
import { ROLE_LABELS, dueState, formatDueDate } from '../../utils/constants';
import {
  priorityClass,
  statusClass,
  severityClass,
  typeClass,
} from '../../utils/helpers';

/** Neutral zinc avatar with initials (image only for https/relative URLs). */
export function Avatar({ user, name, size = 24, className = '' }) {
  const label = name || user?.name || '?';
  const src =
    user?.avatar && (user.avatar.startsWith('https://') || user.avatar.startsWith('/'))
      ? user.avatar
      : null;
  const style = { width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.38)) };
  if (src) {
    return (
      <img
        src={src}
        alt=""
        title={label}
        style={style}
        className={`rounded-full object-cover shrink-0 border border-notion-border ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      title={label}
      style={style}
      className={`inline-flex items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100 font-semibold shrink-0 ${className}`}
    >
      {initials(label) || '?'}
    </span>
  );
}

const CHIP_TONES = {
  neutral: 'bg-notion-hover text-notion-muted border-notion-border',
  red: 'bg-red-600/10 text-red-700 dark:text-red-300 border-red-600/25',
  amber: 'bg-amber-600/10 text-amber-800 dark:text-amber-300 border-amber-600/25',
  green: 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 border-emerald-600/25',
  blue: 'bg-blue-600/10 text-blue-700 dark:text-blue-300 border-blue-600/25',
};

export function Chip({ tone = 'neutral', dot, children, className = '', title }) {
  return (
    <span title={title} className={`badge border ${CHIP_TONES[tone] || CHIP_TONES.neutral} ${className}`}>
      {dot && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dot }} />}
      {children}
    </span>
  );
}

export const StatusChip = ({ status }) =>
  status ? <span className={statusClass(status)}>{status}</span> : null;
export const PriorityChip = ({ priority }) =>
  priority ? <span className={priorityClass(priority)}>{priority}</span> : null;
export const SeverityChip = ({ severity }) =>
  severity ? <span className={severityClass(severity)}>{severity}</span> : null;
export const TypeChip = ({ type }) => (type ? <span className={typeClass(type)}>{type}</span> : null);

export function RoleChip({ role }) {
  if (!role) return null;
  const tone = role === 'owner' ? 'blue' : role === 'viewer' ? 'neutral' : 'neutral';
  return <Chip tone={tone} title={`Your project role: ${ROLE_LABELS[role] || role}`}>{ROLE_LABELS[role] || role}</Chip>;
}

export function DueBadge({ bug, showDate = true }) {
  if (!bug?.dueDate) return <span className="text-notion-muted">—</span>;
  const state = dueState(bug);
  const tone = state === 'overdue' ? 'red' : state === 'soon' ? 'amber' : 'neutral';
  const suffix = state === 'overdue' ? ' overdue' : '';
  return (
    <Chip tone={tone} title={`Due ${formatDueDate(bug.dueDate)}${suffix}`}>
      {showDate ? formatDueDate(bug.dueDate) : state === 'overdue' ? 'Overdue' : 'Due soon'}
      {state === 'overdue' && showDate ? ' · overdue' : ''}
    </Chip>
  );
}

export const Button = forwardRef(function Button(
  { variant = 'secondary', size, className = '', type = 'button', ...props },
  ref
) {
  const variantClass =
    { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger' }[
      variant
    ] || 'btn-secondary';
  return (
    <button
      ref={ref}
      type={type}
      className={`${variantClass} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      {...props}
    />
  );
});

export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`input ${className}`} {...props} />;
});

export const Select = forwardRef(function Select({ className = '', children, ...props }, ref) {
  return (
    <select ref={ref} className={`input ${className}`} {...props}>
      {children}
    </select>
  );
});

/** Focus-managed dialog built on useModalA11y (Escape, trap, focus return). */
export function Modal({ open, onClose, title, children, maxWidth = 'max-w-md' }) {
  const titleId = useId();
  const dialogRef = useModalA11y(open, onClose);
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`modal-box ${maxWidth}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-notion-border">
          <h2 id={titleId} className="text-sm font-semibold text-notion-text">{title}</h2>
          <button type="button" onClick={onClose} aria-label={`Close ${title} dialog`} className="icon-btn">
            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-start justify-between flex-wrap gap-3">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold tracking-tight text-notion-text">{title}</h1>
        {subtitle && <p className="text-xs text-notion-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="card text-center py-10 px-4">
      <h2 className="text-sm font-semibold text-notion-text">{title}</h2>
      {message && <p className="text-xs text-notion-muted mt-1 mb-4">{message}</p>}
      {action}
    </div>
  );
}
