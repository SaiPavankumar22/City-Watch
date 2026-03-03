import { Navigate } from 'react-router-dom';
import { useAuthStore, isSuperAdmin, isDeptAdmin, isWorker, isCivilian } from '../api/store';

/**
 * allowedRoles: array of role strings or shorthand keys.
 * Shorthand: 'super_admin' | 'department_admin' | 'department_worker' | 'civilian' | 'any'
 */
const ProtectedRoute = ({ children, allowedRoles = ['any'], redirectTo = '/login' }) => {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated || !user) return <Navigate to={redirectTo} replace />;

  if (allowedRoles.includes('any')) return children;

  const role = user?.role;
  const allowed =
    allowedRoles.includes(role) ||
    (allowedRoles.includes('super_admin') && (role === 'admin' || role === 'super_admin')) ||
    (allowedRoles.includes('civilian') && (role === 'citizen' || role === 'civilian'));

  if (!allowed) return <Navigate to="/unauthorized" replace />;

  return children;
};

export default ProtectedRoute;
