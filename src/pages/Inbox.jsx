import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getNotifications, markAllRead, markRead } from '../api';
import { apiErrorMessage } from '../api/axios';
import { useSocket } from '../context/Socketcontext';
import { notificationTarget, timeAgo } from '../utils/helpers';
import { EmptyState, PageHeader } from '../components/ui';
import { notifyNotificationsChanged } from '../components/layout/Navbar';

function dayGroup(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOf(new Date()) - startOf(date)) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'This week';
  return 'Earlier';
}

const GROUP_ORDER = ['Today', 'Yesterday', 'This week', 'Earlier'];

export default function Inbox() {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // all | unread

  const fetchNotifications = useCallback(() => {
    setLoading(true);
    getNotifications()
      .then((r) => { setNotifications(r.data.notifications || []); setError(''); })
      .catch((err) => setError(apiErrorMessage(err, 'Could not load notifications')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  useEffect(() => {
    if (!socket) return undefined;
    const handler = () => fetchNotifications();
    socket.on('notification', handler);
    return () => socket.off('notification', handler);
  }, [socket, fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const grouped = useMemo(() => {
    const visible = filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;
    const map = new Map(GROUP_ORDER.map((g) => [g, []]));
    [...visible]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .forEach((n) => map.get(dayGroup(n.createdAt)).push(n));
    return GROUP_ORDER.map((label) => ({ label, items: map.get(label) })).filter(
      (g) => g.items.length > 0
    );
  }, [notifications, filter]);

  const markOne = async (n) => {
    if (n.isRead) return;
    setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
    try {
      await markRead(n._id);
      notifyNotificationsChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not mark notification as read'));
      fetchNotifications();
    }
  };

  const openNotification = async (n) => {
    await markOne(n);
    const target = notificationTarget(n);
    if (target) navigate(target);
  };

  const handleMarkAll = async () => {
    try {
      await markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      notifyNotificationsChanged();
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not mark notifications as read'));
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <PageHeader
        title="Inbox"
        subtitle={unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}` : 'You are all caught up'}
        actions={
          <>
            <div className="flex rounded-md border border-notion-border overflow-hidden" role="group" aria-label="Notification filter">
              {[
                ['all', 'All'],
                ['unread', `Unread${unreadCount ? ` (${unreadCount})` : ''}`],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={`px-2.5 py-1 text-xs min-h-[28px] ${
                    filter === value
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                      : 'bg-notion-surface text-notion-muted hover:text-notion-text'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={handleMarkAll} disabled={unreadCount === 0} className="btn-secondary btn-sm">
              Mark all read
            </button>
          </>
        }
      />

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchNotifications} className="btn-secondary btn-sm shrink-0">Retry</button>
        </div>
      )}

      {loading ? (
        <div role="status" aria-label="Loading notifications" className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} aria-hidden="true" className="card h-14 animate-pulse bg-notion-hover" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <EmptyState
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          message="Assignments, mentions and status changes will appear here."
        />
      ) : (
        grouped.map(({ label, items }) => (
          <section key={label} aria-label={`${label} notifications`} className="space-y-1.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-notion-muted">{label}</h2>
            <div className="card p-0 overflow-hidden divide-y divide-notion-border">
              {items.map((n) => {
                const target = notificationTarget(n);
                return (
                  <div
                    key={n._id}
                    className={`flex items-start gap-2.5 px-3 py-2.5 ${!n.isRead ? 'bg-blue-600/5' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!n.isRead ? 'bg-blue-600' : 'bg-transparent border border-notion-border'}`}
                    />
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className="flex-1 min-w-0 text-left"
                      aria-label={`${!n.isRead ? 'Unread: ' : ''}${n.message}${target ? '. Open linked item.' : ''}`}
                    >
                      <span className={`block text-[13px] leading-snug ${!n.isRead ? 'text-notion-text font-medium' : 'text-notion-muted'}`}>
                        {n.message}
                      </span>
                      <span className="block text-[11px] text-notion-muted mt-0.5">
                        {timeAgo(n.createdAt)}
                        {n.type ? ` · ${String(n.type).replaceAll('_', ' ')}` : ''}
                      </span>
                    </button>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markOne(n)}
                        className="btn-ghost btn-sm shrink-0"
                        aria-label="Mark this notification as read"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
