import { create } from 'zustand';

const stored = () => {
  try {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
};

export const useAuthStore = create((set) => ({
  token: stored().token,
  user: stored().user,
  isAuthenticated: !!stored().token,

  login: (token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ token: null, user: null, isAuthenticated: false });
  },

  setUser: (user) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },
}));

// Role helpers (exported so components don't duplicate logic)
export const isSuperAdmin = (user) =>
  user?.role === 'super_admin' || user?.role === 'admin';

export const isDeptAdmin = (user) => user?.role === 'department_admin';

export const isWorker = (user) => user?.role === 'department_worker';

export const isCivilian = (user) =>
  user?.role === 'civilian' || user?.role === 'citizen';

export const isAnyAdmin = (user) =>
  isSuperAdmin(user) || isDeptAdmin(user);

export const useComplaintStore = create((set) => ({
  complaints: [],
  selectedComplaint: null,
  setComplaints: (complaints) => set({ complaints }),
  setSelectedComplaint: (c) => set({ selectedComplaint: c }),
  addComplaint: (c) => set((s) => ({ complaints: [c, ...s.complaints] })),
}));
