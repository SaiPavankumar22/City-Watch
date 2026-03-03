import { useState, useEffect } from 'react';
import { notificationService } from '../api/services';
import PageLayout from '../components/PageLayout';

const TYPE_STYLE = {
  new_complaint: { bg: 'bg-blue-500/10 border-blue-500/30', dot: 'bg-blue-500', icon: '📋' },
  assignment:    { bg: 'bg-purple-500/10 border-purple-500/30', dot: 'bg-purple-500', icon: '👷' },
  status_change: { bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500', icon: '🔄' },
  escalation:    { bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500', icon: '🚨' },
  completion:    { bg: 'bg-green-500/10 border-green-500/30', dot: 'bg-green-500', icon: '✅' },
  message:       { bg: 'bg-teal-500/10 border-teal-500/30', dot: 'bg-teal-500', icon: '💬' },
  rejection:     { bg: 'bg-orange-500/10 border-orange-500/30', dot: 'bg-orange-500', icon: '⚠️' },
  default:       { bg: 'bg-white/5 border-white/10', dot: 'bg-gray-500', icon: '🔔' },
};

function detectType(message) {
  const m = message.toLowerCase();
  if (m.includes('new') && (m.includes('complaint') || m.includes('submitted'))) return 'new_complaint';
  if (m.includes('escalat')) return 'escalation';
  if (m.includes('assigned') || m.includes('assign')) return 'assignment';
  if (m.includes('complete') || m.includes('resolved')) return 'completion';
  if (m.includes('reject')) return 'rejection';
  if (m.includes('instruction') || m.includes('message') || m.includes('reply')) return 'message';
  if (m.includes('status') || m.includes('updated') || m.includes('forwarded')) return 'status_change';
  return 'default';
}

function timeAgo(date) {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [markingAll, setMarkingAll] = useState(false);

  const load = async () => {
    try {
      const res = await notificationService.list();
      setNotifications(res.data || []);
    } catch {/* ignore */} finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markRead = async (n) => {
    if (n.read_status) return;
    try {
      await notificationService.markRead(n._id);
      setNotifications((prev) => prev.map((x) => x._id === n._id ? { ...x, read_status: true } : x));
    } catch {/* ignore */}
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllRead();
      setNotifications((prev) => prev.map((x) => ({ ...x, read_status: true })));
    } catch {/* ignore */} finally {
      setMarkingAll(false); }
  };

  const displayed = filter === 'unread'
    ? notifications.filter((n) => !n.read_status)
    : notifications;

  const unreadCount = notifications.filter((n) => !n.read_status).length;

  return (
    <PageLayout>
      <div className="max-w-3xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Notifications</h1>
            {unreadCount > 0 && (
              <p className="text-sm text-gray-400 mt-0.5">{unreadCount} unread</p>
            )}
          </div>
          <div className="flex gap-2">
            {/* Filter */}
            <div className="flex bg-white/5 border border-white/10 rounded-xl overflow-hidden">
              {['all', 'unread'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                    filter === f ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAll}
                disabled={markingAll}
                className="px-4 py-1.5 text-sm bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 transition-colors"
              >
                Mark all read
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : displayed.length === 0 ? (
          <div className="card text-center py-20">
            <p className="text-4xl mb-3">🔔</p>
            <p className="text-white font-semibold">No notifications</p>
            <p className="text-gray-500 text-sm mt-1">
              {filter === 'unread' ? 'All caught up!' : 'Nothing here yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {displayed.map((n) => {
              const type = detectType(n.message || '');
              const style = TYPE_STYLE[type] || TYPE_STYLE.default;
              return (
                <div
                  key={n._id}
                  onClick={() => markRead(n)}
                  className={`border rounded-xl px-4 py-3.5 cursor-pointer transition-all ${style.bg} ${
                    !n.read_status ? 'opacity-100' : 'opacity-60'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Type icon */}
                    <span className="text-xl flex-shrink-0 mt-0.5">{style.icon}</span>

                    <div className="flex-1 min-w-0">
                      <p className="text-gray-200 text-sm leading-relaxed">{n.message}</p>
                      <p className="text-gray-500 text-xs mt-1">{timeAgo(n.created_at)}</p>
                    </div>

                    {/* Unread dot */}
                    {!n.read_status && (
                      <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1 ${style.dot}`} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
