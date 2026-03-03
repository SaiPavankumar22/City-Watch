import axios from 'axios';
import { useAuthStore } from './store';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

// Base URL for uploading/downloading static files
export const STATIC_BASE = import.meta.env.VITE_API_BASE_URL
  ? import.meta.env.VITE_API_BASE_URL.replace(/\/api$/, '')
  : 'http://localhost:8000';

/**
 * Converts a stored image filename (e.g. "img_abc123.jpg") into a full HTTP URL.
 * Returns null when the value is empty / falsy.
 */
export function toImageUrl(filename) {
  if (!filename) return null;
  if (filename.startsWith('http')) return filename;
  return `${STATIC_BASE}/uploads/${filename}`;
}

const api = axios.create({ baseURL: BASE_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) useAuthStore.getState().logout();
    return Promise.reject(err);
  }
);

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
export const authService = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  refresh: () => api.post('/auth/refresh'),
};

// ---------------------------------------------------------------------------
// Complaints (civilian)
// ---------------------------------------------------------------------------
export const complaintService = {
  submit: (formData) =>
    api.post('/complaints/submit', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  track: (trackingId) => api.get(`/complaints/track/${trackingId}`),
  myComplaints: () => api.get('/complaints/my-complaints'),
  statistics: () => api.get('/complaints/statistics'),
  rate: (complaintId, data) => api.post(`/complaints/${complaintId}/rate`, data),
  appeal: (complaintId, data) => api.post(`/complaints/${complaintId}/appeal`, data),
};

// ---------------------------------------------------------------------------
// Worker
// ---------------------------------------------------------------------------
export const workerService = {
  getAssigned: () => api.get('/complaints/worker/assigned'),
  complete: (complaintId, formData) =>
    api.put(`/complaints/${complaintId}/complete`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// ---------------------------------------------------------------------------
// Admin (super_admin)
// ---------------------------------------------------------------------------
export const adminService = {
  getDashboard:         ()          => api.get('/admin/dashboard'),
  getAnalytics:         ()          => api.get('/admin/analytics'),
  getDeptStats:         ()          => api.get('/admin/departments/stats'),
  getDeptComplaints:    (deptName)  => api.get(`/admin/departments/${encodeURIComponent(deptName)}/complaints`),
  getEscalated:         ()          => api.get('/admin/complaints/escalated'),
  getPendingComplaints: ()          => api.get('/admin/complaints/pending'),
  getPendingReview:     ()          => api.get('/admin/complaints/pending-review'),
  getAllComplaints:      ()          => api.get('/admin/complaints/all'),
  getComplaintDetail:   (id)        => api.get(`/admin/complaints/${id}`),
  approve:              (id, data)  => api.post(`/admin/complaints/${id}/approve`, data),
  reject:               (id, data)  => api.post(`/admin/complaints/${id}/reject`, data),
  confirmRejection:     (id, note)  => api.post(`/admin/complaints/${id}/confirm-rejection`, { note }),
  updateStatus:         (id, data)  => api.post(`/admin/complaints/${id}/update-status`, data),
  escalate:             (id, note)  => api.post(`/admin/complaints/${id}/escalate`, { note }),
  deleteComplaint:      (id)        => api.delete(`/admin/complaints/${id}`),
  reassignDepartment:   (id, new_department, reason) =>
    api.patch(`/admin/complaints/${id}/reassign-department`, { new_department, reason }),
  promoteUser:  (userId, data)  => api.put(`/admin/users/${userId}/promote`, data),
  listUsers:    ()              => api.get('/admin/users'),
};

// ---------------------------------------------------------------------------
// Complaint Messages (dept_admin ↔ worker chat)
// ---------------------------------------------------------------------------
export const messageService = {
  getMessages:  (complaintId) => api.get(`/complaints/${complaintId}/messages`),
  sendMessage:  (complaintId, message) =>
    api.post(`/complaints/${complaintId}/messages`, { message }),
};

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------
export const deptService = {
  list:         ()                         => api.get('/departments/'),
  get:          (id)                       => api.get(`/departments/${id}`),
  create:       (data)                     => api.post('/departments/', data),
  assignAdmin:  (deptId, userId)           => api.put(`/departments/${deptId}/admin`, { user_id: userId }),
  addWorker:    (deptId, userId)           => api.put(`/departments/${deptId}/workers`, { user_id: userId }),
  getComplaints:(deptId)                   => api.get(`/departments/${deptId}/complaints`),
  assignToWorker:(deptId, complaintId, workerId) =>
    api.post(`/departments/${deptId}/complaints/${complaintId}/assign`, { worker_id: workerId }),
  deptReject:   (deptId, complaintId, reason) =>
    api.post(`/departments/${deptId}/complaints/${complaintId}/reject`, { reason }),
  getAnalytics: (deptId)                   => api.get(`/departments/${deptId}/analytics`),
};

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
export const notificationService = {
  list:        ()    => api.get('/notifications/'),
  unreadCount: ()    => api.get('/notifications/unread-count'),
  markRead:    (id)  => api.put(`/notifications/${id}/read`),
  markAllRead: ()    => api.put('/notifications/read-all'),
};

// ---------------------------------------------------------------------------
// Public map data
// ---------------------------------------------------------------------------
export const publicService = {
  getHeatmapData:     ()            => api.get('/areas/heatmap'),
  getClusterDetails:  (lat, lng)    => api.get(`/areas/heatmap/cluster/${lat}/${lng}`),
  getComplaintDetail: (trackingId)  => api.get(`/areas/complaint/${trackingId}`),
};
