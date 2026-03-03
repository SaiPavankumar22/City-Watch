import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../api/store';
import { notificationService } from '../api/services';

const NAV = {
  super_admin: [
    { icon: '📊', label: 'Dashboard',        to: '/admin' },
    { icon: '🏢', label: 'Departments',       to: '/admin/departments' },
    { icon: '🗺️', label: 'Heatmap',           to: '/heatmap' },
    { icon: '🔍', label: 'Track Complaint',   to: '/track' },
    { icon: '🔔', label: 'Notifications',     to: '/notifications', badge: true },
  ],
  department_admin: [
    { icon: '📊', label: 'Dashboard',        to: '/dept-admin' },
    { icon: '🗺️', label: 'Heatmap',           to: '/heatmap' },
    { icon: '🔍', label: 'Track Complaint',   to: '/track' },
    { icon: '🔔', label: 'Notifications',     to: '/notifications', badge: true },
  ],
  department_worker: [
    { icon: '📋', label: 'My Tasks',         to: '/worker' },
    { icon: '🗺️', label: 'Heatmap',           to: '/heatmap' },
    { icon: '🔍', label: 'Track Complaint',   to: '/track' },
    { icon: '🔔', label: 'Notifications',     to: '/notifications', badge: true },
  ],
  civilian: [
    { icon: '📝', label: 'Submit Issue',     to: '/submit' },
    { icon: '📋', label: 'My Complaints',    to: '/my-complaints' },
    { icon: '🔍', label: 'Track Complaint',  to: '/track' },
    { icon: '🗺️', label: 'Heatmap',          to: '/heatmap' },
    { icon: '🔔', label: 'Notifications',    to: '/notifications', badge: true },
  ],
};

const ROLE_LABEL = {
  super_admin: 'Super Admin',   admin: 'Super Admin',
  department_admin: 'Dept Admin',
  department_worker: 'Worker',
  civilian: 'Civilian',         citizen: 'Civilian',
};

const ROLE_COLOR = {
  super_admin: 'bg-red-600',    admin: 'bg-red-600',
  department_admin: 'bg-purple-600',
  department_worker: 'bg-yellow-600',
  civilian: 'bg-blue-600',      citizen: 'bg-blue-600',
};

function getNav(user) {
  if (!user) return [];
  const r = user.role;
  if (r === 'super_admin' || r === 'admin') return NAV.super_admin;
  if (r === 'department_admin') return NAV.department_admin;
  if (r === 'department_worker') return NAV.department_worker;
  return NAV.civilian;
}

const Sidebar = () => {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  // Poll unread count every 30 s
  useEffect(() => {
    const fetch = () =>
      notificationService.unreadCount()
        .then((r) => setUnread(r.data?.count ?? 0))
        .catch(() => {});
    fetch();
    const id = setInterval(fetch, 30_000);
    return () => clearInterval(id);
  }, []);

  const navItems = getNav(user);
  const role = user?.role || 'civilian';
  const initials = (user?.full_name || user?.username || 'U')
    .split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);

  const handleLogout = () => { logout(); navigate('/login'); };

  const isActive = (to) => {
    if (to === '/admin' && location.pathname === '/admin') return true;
    if (to !== '/admin' && location.pathname.startsWith(to)) return true;
    return false;
  };

  const Content = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
          <span className="text-white font-black text-sm">CW</span>
        </div>
        <div className="min-w-0">
          <p className="text-white font-bold text-sm leading-tight">City Watch</p>
          <p className="text-gray-500 text-xs">Civic Platform</p>
        </div>
      </div>

      {/* User info */}
      <div className="px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${ROLE_COLOR[role] || 'bg-gray-600'}`}>
            <span className="text-white font-bold text-sm">{initials}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-white text-sm font-medium truncate">
              {user?.full_name || user?.username || 'User'}
            </p>
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full text-white ${ROLE_COLOR[role]}`}>
              {ROLE_LABEL[role] || role}
            </span>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
              isActive(item.to)
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                : 'text-gray-400 hover:text-white hover:bg-white/8'
            }`}
          >
            <span className="text-base w-5 text-center flex-shrink-0">{item.icon}</span>
            <span className="flex-1">{item.label}</span>
            {item.badge && unread > 0 && (
              <span className="ml-auto bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:text-white hover:bg-red-600/20 transition-all"
        >
          <span className="text-base w-5 text-center">🚪</span>
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex flex-col fixed left-0 top-0 bottom-0 w-60 bg-gray-900 border-r border-white/10 z-30">
        <Content />
      </aside>

      {/* Mobile hamburger */}
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 w-10 h-10 bg-gray-900 border border-white/20 rounded-xl flex items-center justify-center text-white shadow-lg"
      >
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">
            {unread}
          </span>
        )}
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Mobile overlay */}
      {open && (
        <>
          <div className="lg:hidden fixed inset-0 bg-black/60 z-40" onClick={() => setOpen(false)} />
          <aside className="lg:hidden fixed left-0 top-0 bottom-0 w-64 bg-gray-900 border-r border-white/10 z-50 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-white font-bold">Menu</span>
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-white">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <Content />
          </aside>
        </>
      )}
    </>
  );
};

export default Sidebar;
