import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { deptService, adminService } from '../api/services';
import PageLayout from '../components/PageLayout';

const ManageDepartments = () => {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  // Create dept
  const [newDeptName, setNewDeptName] = useState('');
  const [creating, setCreating] = useState(false);

  // Assign modal
  const [modal, setModal] = useState(null); // { type: 'admin'|'worker', deptId, deptName }
  const [selectedUser, setSelectedUser] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Promote user
  const [promoteUserId, setPromoteUserId] = useState('');
  const [promoteRole, setPromoteRole] = useState('department_admin');
  const [promoteDept, setPromoteDept] = useState('');
  const [promoting, setPromoting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [d, u] = await Promise.all([deptService.list(), adminService.listUsers()]);
        setDepartments(d.data);
        setUsers(u.data);
      } catch (err) {
        if (err.response?.status === 403) navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [navigate]);

  const createDept = async () => {
    if (!newDeptName.trim()) return;
    setCreating(true);
    try {
      const res = await deptService.create({ name: newDeptName.trim() });
      setDepartments((d) => [...d, { _id: res.data.id, name: newDeptName.trim(), admin_id: null }]);
      setNewDeptName('');
      setMsg(`Department "${newDeptName.trim()}" created`);
    } catch (err) {
      setMsg(err.response?.data?.detail || 'Failed to create department');
    } finally {
      setCreating(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedUser || !modal) return;
    setAssigning(true);
    try {
      if (modal.type === 'admin') {
        await deptService.assignAdmin(modal.deptId, selectedUser);
        setDepartments((ds) => ds.map((d) => d._id === modal.deptId ? { ...d, admin_id: selectedUser } : d));
        setMsg('Department admin assigned');
      } else {
        await deptService.addWorker(modal.deptId, selectedUser);
        setMsg('Worker added to department');
      }
      setModal(null);
      setSelectedUser('');
    } catch (err) {
      setMsg(err.response?.data?.detail || 'Assignment failed');
    } finally {
      setAssigning(false);
    }
  };

  const handlePromote = async () => {
    if (!promoteUserId || !promoteRole) return;
    setPromoting(true);
    try {
      await adminService.promoteUser(promoteUserId, {
        user_id: promoteUserId,
        new_role: promoteRole,
      });
      setUsers((us) => us.map((u) => u._id === promoteUserId ? { ...u, role: promoteRole } : u));
      setMsg(`User promoted to ${promoteRole}`);
      setPromoteUserId('');
    } catch (err) {
      setMsg(err.response?.data?.detail || 'Promotion failed');
    } finally {
      setPromoting(false);
    }
  };

  const getRoleBadge = (role) => {
    const map = {
      super_admin: 'bg-red-600 text-white',
      admin: 'bg-red-600 text-white',
      department_admin: 'bg-purple-600 text-white',
      department_worker: 'bg-yellow-600 text-white',
      civilian: 'bg-blue-600 text-white',
      citizen: 'bg-blue-600 text-white',
    };
    return map[role] || 'bg-gray-600 text-white';
  };

  if (loading) {
    return (
      <PageLayout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="w-10 h-10 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">Manage Departments</h1>
          <p className="text-gray-400 text-sm mt-1">Super Admin — Create departments, assign roles</p>
        </div>

        {msg && (
          <div className="mb-4 p-3 bg-blue-900/30 border border-blue-500/30 rounded-lg text-blue-300 text-sm flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-gray-400 hover:text-white">×</button>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-8">
            {/* Create department */}
            <div className="card">
              <h2 className="text-white font-semibold mb-4">Create New Department</h2>
              <div className="flex gap-2">
                <input
                  className="input-field flex-1"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="e.g. Roads & Transportation"
                  onKeyDown={(e) => e.key === 'Enter' && createDept()}
                />
                <button onClick={createDept} disabled={creating || !newDeptName.trim()} className="btn-primary px-5">
                  {creating ? '…' : 'Create'}
                </button>
              </div>
            </div>

            {/* Departments list */}
            <div className="card">
              <h2 className="text-white font-semibold mb-4">Departments ({departments.length})</h2>
              {departments.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8">No departments yet</p>
              ) : (
                <div className="space-y-3">
                  {departments.map((d) => {
                    const adminUser = users.find((u) => u._id === d.admin_id);
                    const workerCount = users.filter(
                      (u) => u.role === 'department_worker' && u.department_id === d._id
                    ).length;
                    return (
                      <div key={d._id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                        <div>
                          <p className="text-white font-medium">{d.name}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Admin: {adminUser?.full_name || <span className="text-yellow-500">Unassigned</span>}
                            {' · '}Workers: {workerCount}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setModal({ type: 'admin', deptId: d._id, deptName: d.name }); setMsg(''); }}
                            className="text-xs px-3 py-1.5 rounded-lg bg-purple-600/80 hover:bg-purple-600 text-white transition-colors"
                          >
                            Set Admin
                          </button>
                          <button
                            onClick={() => { setModal({ type: 'worker', deptId: d._id, deptName: d.name }); setMsg(''); }}
                            className="text-xs px-3 py-1.5 rounded-lg bg-yellow-600/80 hover:bg-yellow-600 text-white transition-colors"
                          >
                            Add Worker
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Promote user */}
            <div className="card">
              <h2 className="text-white font-semibold mb-4">Promote User Role</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Select User</label>
                  <select
                    className="input-field"
                    value={promoteUserId}
                    onChange={(e) => setPromoteUserId(e.target.value)}
                  >
                    <option value="">— Select user —</option>
                    {users.filter((u) => u.role !== 'super_admin').map((u) => (
                      <option key={u._id} value={u._id}>
                        {u.full_name} ({u.email}) — {u.role}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                    <label className="block text-sm text-gray-300 mb-1">New Role</label>
                    <select className="input-field" value={promoteRole} onChange={(e) => setPromoteRole(e.target.value)}>
                      <option value="super_admin">Super Admin</option>
                      <option value="department_admin">Department Admin</option>
                      <option value="department_worker">Department Worker</option>
                      <option value="civilian">Civilian</option>
                    </select>
                  </div>
                <button onClick={handlePromote} disabled={promoting || !promoteUserId} className="btn-primary">
                  {promoting ? 'Promoting…' : 'Promote User'}
                </button>
              </div>
            </div>
          </div>

          {/* Right column — users list */}
          <div className="card h-fit">
            <h2 className="text-white font-semibold mb-4">All Users ({users.length})</h2>
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {users.map((u) => (
                <div key={u._id} className="flex items-center justify-between p-2 bg-white/5 rounded-lg">
                  <div className="min-w-0">
                    <p className="text-white text-sm font-medium truncate">{u.full_name}</p>
                    <p className="text-gray-500 text-xs truncate">{u.email}</p>
                  </div>
                  <span className={`ml-2 flex-shrink-0 text-xs px-2 py-0.5 rounded-full ${getRoleBadge(u.role)}`}>
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Assign Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <div className="card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-white font-bold mb-1">
              {modal.type === 'admin' ? 'Assign Department Admin' : 'Add Department Worker'}
            </h3>
            <p className="text-gray-400 text-sm mb-4">{modal.deptName}</p>
            <div className="mb-4">
              <label className="block text-sm text-gray-300 mb-1.5">Select User</label>
              <select
                className="input-field"
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
              >
                <option value="">— Select user —</option>
                {users
                  .filter((u) => u.role !== 'super_admin' && u.role !== 'admin')
                  .map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.full_name} — {u.role}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button onClick={handleAssign} disabled={assigning || !selectedUser} className="btn-primary flex-1">
                {assigning ? 'Assigning…' : 'Assign'}
              </button>
              <button onClick={() => setModal(null)} className="btn-secondary px-4">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  );
};

export default ManageDepartments;
