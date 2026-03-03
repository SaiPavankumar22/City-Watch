import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { useAuthStore, isSuperAdmin, isDeptAdmin, isWorker } from './api/store';
import ProtectedRoute from './components/ProtectedRoute';

// Pages (lazy-loaded for performance)
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const SubmitComplaint = lazy(() => import('./pages/SubmitComplaint'));
const TrackComplaint = lazy(() => import('./pages/TrackComplaint'));
const MyComplaints = lazy(() => import('./pages/MyComplaints'));
const Heatmap = lazy(() => import('./pages/Heatmap'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const DepartmentAdminDashboard = lazy(() => import('./pages/DepartmentAdminDashboard'));
const WorkerDashboard = lazy(() => import('./pages/WorkerDashboard'));
const ManageDepartments = lazy(() => import('./pages/ManageDepartments'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

// Role-based home redirect after login
const RoleHome = () => {
  const { user } = useAuthStore();
  if (isSuperAdmin(user)) return <Navigate to="/admin" replace />;
  if (isDeptAdmin(user)) return <Navigate to="/dept-admin" replace />;
  if (isWorker(user)) return <Navigate to="/worker" replace />;
  return <Navigate to="/submit" replace />;
};

const Unauthorized = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white flex-col gap-4">
    <h1 className="text-3xl font-bold text-red-400">403 — Unauthorized</h1>
    <p className="text-gray-400">You don't have permission to view this page.</p>
    <a href="/" className="btn-primary">Go Home</a>
  </div>
);

const Loader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-950">
    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
  </div>
);

const App = () => (
  <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Suspense fallback={<Loader />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/track" element={<TrackComplaint />} />
        <Route path="/heatmap" element={<Heatmap />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* After login — redirect to role home */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['any']}>
              <RoleHome />
            </ProtectedRoute>
          }
        />

        {/* Civilian */}
        <Route
          path="/submit"
          element={
            <ProtectedRoute allowedRoles={['civilian', 'citizen']} redirectTo="/login">
              <SubmitComplaint />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-complaints"
          element={
            <ProtectedRoute allowedRoles={['civilian', 'citizen']} redirectTo="/login">
              <MyComplaints />
            </ProtectedRoute>
          }
        />

        {/* Super Admin */}
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'admin']} redirectTo="/login">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/departments"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'admin']} redirectTo="/login">
              <ManageDepartments />
            </ProtectedRoute>
          }
        />

        {/* Department Admin */}
        <Route
          path="/dept-admin/*"
          element={
            <ProtectedRoute allowedRoles={['department_admin']} redirectTo="/login">
              <DepartmentAdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Worker */}
        <Route
          path="/worker/*"
          element={
            <ProtectedRoute allowedRoles={['department_worker']} redirectTo="/login">
              <WorkerDashboard />
            </ProtectedRoute>
          }
        />

        {/* Notifications (all authenticated users) */}
        <Route
          path="/notifications"
          element={
            <ProtectedRoute allowedRoles={['any']}>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />

        {/* Legacy admin-login — redirect to /login */}
        <Route path="/admin-login" element={<Navigate to="/login" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  </Router>
);

export default App;
