import { useState, useEffect, useRef } from 'react';
import { notificationService } from '../api/services';

const NotificationBell = () => {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState([]);
  const ref = useRef(null);

  const fetchCount = async () => {
    try {
      const res = await notificationService.unreadCount();
      setUnread(res.data.unread_count);
    } catch {/* silent */}
  };

  const fetchNotes = async () => {
    try {
      const res = await notificationService.list();
      setNotes(res.data);
    } catch {/* silent */}
  };

  useEffect(() => {
    fetchCount();
    const id = setInterval(fetchCount, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    fetchNotes();
  }, [open]);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setNotes((n) => n.map((x) => (x._id === id ? { ...x, read_status: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
    } catch {/* silent */}
  };

  const markAll = async () => {
    try {
      await notificationService.markAllRead();
      setNotes((n) => n.map((x) => ({ ...x, read_status: true })));
      setUnread(0);
    } catch {/* silent */}
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-full hover:bg-white/10 transition-colors"
        title="Notifications"
      >
        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unread > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-red-500 text-white rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-gray-900 border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-white font-semibold text-sm">Notifications</span>
            {unread > 0 && (
              <button onClick={markAll} className="text-xs text-blue-400 hover:text-blue-300">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notes.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-6">No notifications</p>
            ) : (
              notes.map((n) => (
                <div
                  key={n._id}
                  onClick={() => !n.read_status && markRead(n._id)}
                  className={`px-4 py-3 border-b border-white/5 cursor-pointer hover:bg-white/5 transition-colors ${
                    !n.read_status ? 'bg-blue-900/20' : ''
                  }`}
                >
                  <p className="text-sm text-gray-200 leading-snug">{n.message}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                  {!n.read_status && (
                    <span className="inline-block mt-1 w-2 h-2 rounded-full bg-blue-400" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
