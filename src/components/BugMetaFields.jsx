import { SEVERITIES, ENVIRONMENTS } from '../utils/constants';
import { Avatar } from './ui';

/**
 * Shared Phase 1 bug fields: severity / environment / build version / due
 * date, plus assignee + watchers pickers scoped to project members.
 * `members` is the normalized [{ user, role }] shape from permissions.js.
 */
export function BugMetaFields({ form, set, idPrefix, disabled = false }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${idPrefix}-severity`} className="label">Severity</label>
        <select
          id={`${idPrefix}-severity`}
          className="input"
          value={form.severity || 'Major'}
          onChange={set('severity')}
          disabled={disabled}
        >
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-environment`} className="label">Environment</label>
        <select
          id={`${idPrefix}-environment`}
          className="input"
          value={form.environment || ''}
          onChange={set('environment')}
          disabled={disabled}
        >
          <option value="">Not set</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>{env}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-build`} className="label">Build version</label>
        <input
          id={`${idPrefix}-build`}
          className="input"
          value={form.buildVersion || ''}
          onChange={set('buildVersion')}
          placeholder="e.g. 1.4.2 (231)"
          disabled={disabled}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-due`} className="label">Due date</label>
        <input
          id={`${idPrefix}-due`}
          type="date"
          className="input"
          value={form.dueDate || ''}
          onChange={set('dueDate')}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

export function AssigneeSelect({ form, set, members, idPrefix, disabled = false }) {
  return (
    <div>
      <label htmlFor={`${idPrefix}-assigned`} className="label">Assignee</label>
      <select
        id={`${idPrefix}-assigned`}
        className="input"
        value={form.assignedTo || ''}
        onChange={set('assignedTo')}
        disabled={disabled || members.length === 0}
      >
        <option value="">Unassigned</option>
        {members.map(({ user }) => (
          <option key={user._id} value={user._id}>{user.name}</option>
        ))}
      </select>
      {members.length === 0 && (
        <p className="field-hint">Select a project to load its members.</p>
      )}
    </div>
  );
}

export function WatchersPicker({ watchers = [], onChange, members, disabled = false }) {
  const toggle = (userId) =>
    onChange(
      watchers.includes(userId) ? watchers.filter((id) => id !== userId) : [...watchers, userId]
    );
  return (
    <fieldset disabled={disabled}>
      <legend className="label">Watchers</legend>
      {members.length === 0 ? (
        <p className="field-hint">No project members loaded yet.</p>
      ) : (
        <div className="max-h-36 overflow-y-auto border border-notion-border rounded-md divide-y divide-notion-border">
          {members.map(({ user, role }) => (
            <label
              key={user._id}
              className="flex items-center gap-2 px-2.5 py-1.5 text-[13px] text-notion-text hover:bg-notion-hover cursor-pointer"
            >
              <input
                type="checkbox"
                className="accent-zinc-900 dark:accent-zinc-100"
                checked={watchers.includes(user._id)}
                onChange={() => toggle(user._id)}
              />
              <Avatar user={user} size={20} />
              <span className="flex-1 truncate">{user.name}</span>
              {role && <span className="text-[11px] text-notion-muted capitalize">{role}</span>}
            </label>
          ))}
        </div>
      )}
      <p className="field-hint">Watchers are notified about updates to this bug.</p>
    </fieldset>
  );
}
