import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore, isSuperAdmin, isDeptAdmin, isWorker, isCivilian } from '../api/store';
import NotificationBell from './NotificationBell';

const Navbar = ({ showAuth = true }) => {
  const { isAuthenticated, user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const dashboardLink = () => {
    if (isSuperAdmin(user)) return '/admin';
    if (isDeptAdmin(user)) return '/dept-admin';
    if (isWorker(user)) return '/worker';
    return '/submit';
  };

  const roleLabel = () => {
    const r = user?.role;
    if (r === 'super_admin' || r === 'admin') return 'Super Admin';
    if (r === 'department_admin') return 'Dept Admin';
    if (r === 'department_worker') return 'Worker';
    return 'Civilian';
  };

  const roleBadgeColor = () => {
    const r = user?.role;
    if (r === 'super_admin' || r === 'admin') return 'bg-red-600';
    if (r === 'department_admin') return 'bg-purple-600';
    if (r === 'department_worker') return 'bg-yellow-600';
    return 'bg-blue-600';
  };

  return (
    <nav className="sticky top-0 z-40 glass-effect border-b border-white/10 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">CW</span>
          </div>
          <span className="text-white font-bold text-lg tracking-tight">City Watch</span>
        </Link>

        {/* Nav links */}
        <div className="hidden md:flex items-center gap-6">
          <Link to="/heatmap" className="text-gray-300 hover:text-white text-sm transition-colors">
            Heatmap
          </Link>
          <Link to="/track" className="text-gray-300 hover:text-white text-sm transition-colors">
            Track
          </Link>
          {isCivilian(user) && isAuthenticated && (
            <>
              <Link to="/submit" className="text-gray-300 hover:text-white text-sm transition-colors">
                Submit
              </Link>
              <Link to="/my-complaints" className="text-gray-300 hover:text-white text-sm transition-colors">
                My Complaints
              </Link>
            </>
          )}
          {isSuperAdmin(user) && isAuthenticated && (
            <Link to="/admin/departments" className="text-gray-300 hover:text-white text-sm transition-colors">
              Departments
            </Link>
          )}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <NotificationBell />

              <div className="hidden sm:flex items-center gap-2">
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full text-white ${roleBadgeColor()}`}
                >
                  {roleLabel()}
                </span>
                <span className="text-gray-300 text-sm">
                  {user.full_name || user.username}
                </span>
              </div>

              <Link
                to={dashboardLink()}
                className="hidden sm:inline-block text-sm px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                Dashboard
              </Link>

              <button
                onClick={handleLogout}
                className="text-sm px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white transition-colors"
              >
                Logout
              </button>
            </>
          ) : (
            showAuth && (
              <>
                <Link to="/login" className="text-gray-300 hover:text-white text-sm transition-colors">
                  Login
                </Link>
                <Link to="/register" className="btn-primary text-sm py-1.5 px-4">
                  Register
                </Link>
              </>
            )
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
