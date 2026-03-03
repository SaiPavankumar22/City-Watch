/**
 * Super Admin Dashboard
 *
 * Primary view: Department-wise summary cards.
 * The super admin DOES NOT approve every complaint — complaints go
 * directly to the dept admin. The SA's role is oversight + handling
 * escalations and rejection disputes.
 */
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminService, toImageUrl } from '../api/services';
import { useAuthStore } from '../api/store';
import PageLayout from '../components/PageLayout';
import Timeline from '../components/Timeline';

const STATUS_PILL = {
  Submitted:      'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'Under Review': 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  Assigned:       'bg-purple-500/20 text-purple-300 border-purple-500/30',
  'In Progress':  'bg-orange-500/20 text-orange-300 border-orange-500/30',
  Completed:      'bg-teal-500/20 text-teal-300 border-teal-500/30',
  Resolved:       'bg-green-500/20 text-green-300 border-green-500/30',
  Rejected:       'bg-red-500/20 text-red-300 border-red-500/30',
  Pending_Review: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
};
const SEV = {
  Low: 'bg-green-900/40 text-green-400', Medium: 'bg-yellow-900/40 text-yellow-400',
  High: 'bg-orange-900/40 text-orange-400', Critical: 'bg-red-900/40 text-red-400',
};

// Small KPI tile
const Stat = ({ label, value, color = 'text-white' }) => (
  <div className="text-center">
    <p className={`text-xl font-bold ${color}`}>{value ?? 0}</p>
    <p className="text-gray-500 text-[11px] mt-0.5">{label}</p>
  </div>
);

// Complaint card used in drill-down lists
const CCard = ({ c, onSelect }) => (
  <div className="card hover:border-blue-500/30 cursor-pointer transition-all" onClick={() => onSelect(c)}>
    <div className="flex gap-3 items-start">
      {c.image_url && (
        <img src={toImageUrl(c.image_url)} alt="" className="w-14 h-14 object-cover rounded-lg border border-white/10 flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="text-white font-semibold text-sm">{c.tracking_id}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${SEV[c.severity] || ''}`}>{c.severity}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_PILL[c.status] || 'bg-gray-700 text-gray-300 border-gray-600'}`}>{c.status}</span>
          {c.escalated && <span className="text-xs px-2 py-0.5 rounded-full bg-red-600 text-white">🔥</span>}
        </div>
        <p className="text-gray-400 text-sm line-clamp-1">{c.description}</p>
        <p className="text-xs text-gray-500 mt-0.5">📍 {c.address} · ⚡ {c.priority_score}</p>
      </div>
    </div>
  </div>
);

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  // Data
  const [deptStats, setDeptStats] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [pendingReview, setPendingReview] = useState([]);
  const [escalated, setEscalated] = useState([]);
  const [loading, setLoading] = useState(true);

  // Drill-down
  const [drilledDept, setDrilledDept] = useState(null);  // dept name
  const [drilledComplaints, setDrilledComplaints] = useState([]);
  const [drillLoading, setDrillLoading] = useState(false);

  // Tab
  const [tab, setTab] = useState('departments');

  // User Search for Promotion
  const [allUsers, setAllUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [promoteLoading, setPromoteLoading] = useState(false);

  // Modal
  const [selected, setSelected] = useState(null);
  const [actionNote, setActionNote] = useState('');
  const [actionDept, setActionDept] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const load = async () => {
    try {
      const [ds, d, pr, esc, users] = await Promise.all([
        adminService.getDeptStats(),
        adminService.getDashboard(),
        adminService.getPendingReview(),
        adminService.getEscalated(),
        adminService.listUsers(),
      ]);
      setDeptStats(ds.data || []);
      setDashboard(d.data);
      setPendingReview(pr.data || []);
      setEscalated(esc.data || []);
      setAllUsers(users.data || []);
    } catch (err) {
      if (err.response?.status === 403) navigate('/login');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const drillDown = async (deptName) => {
    setDrilledDept(deptName);
    setDrillLoading(true);
    try {
      const res = await adminService.getDeptComplaints(deptName);
      setDrilledComplaints(res.data || []);
    } catch {/* ignore */} finally {
      setDrillLoading(false);
    }
  };

  const closeModal = () => { setSelected(null); setActionNote(''); setActionDept(''); setActionMsg(''); };

  // ── Actions ────────────────────────────────────────────────────────────────
  const doReassign = async () => {
    if (!actionDept) { setActionMsg('Select a department'); return; }
    setActionLoading(true);
    try {
      await adminService.reassignDepartment(selected._id, actionDept, actionNote || 'Reassigned by Super Admin');
      setActionMsg('Reassigned to ' + actionDept);
      closeModal();
      load();
      if (drilledDept) drillDown(drilledDept);
    } catch { setActionMsg('Failed'); } finally { setActionLoading(false); }
  };

  const doConfirmRejection = async () => {
    setActionLoading(true);
    try {
      await adminService.confirmRejection(selected._id, actionNote || 'Confirmed');
      setPendingReview((p) => p.filter((c) => c._id !== selected._id));
      setActionMsg('Rejection confirmed');
      closeModal();
      load();
    } catch { setActionMsg('Failed'); } finally { setActionLoading(false); }
  };

  const doOverride = async () => {
    if (!actionDept) { setActionMsg('Select a department to reassign'); return; }
    setActionLoading(true);
    try {
      await adminService.reassignDepartment(selected._id, actionDept, actionNote || 'Overridden by Super Admin');
      setActionMsg('Overridden — reassigned to ' + actionDept);
      setPendingReview((p) => p.filter((c) => c._id !== selected._id));
      closeModal();
      load();
    } catch { setActionMsg('Failed'); } finally { setActionLoading(false); }
  };

  const doEscalate = async () => {
    setActionLoading(true);
    try {
      await adminService.escalate(selected._id, actionNote || 'Escalated by Super Admin');
      setActionMsg('Escalated');
      closeModal();
      load();
    } catch { setActionMsg('Failed'); } finally { setActionLoading(false); }
  };

  const doDelete = async () => {
    if (!window.confirm('Delete this complaint permanently?')) return;
    try {
      await adminService.deleteComplaint(selected._id);
      closeModal();
      load();
      if (drilledDept) drillDown(drilledDept);
    } catch { setActionMsg('Delete failed'); }
  };

  const doPromoteUser = async (userId, newRole) => {
    setPromoteLoading(true);
    try {
      await adminService.promoteUser(userId, newRole);
      alert(`✅ User promoted to ${newRole}`);
      setUserSearch('');
      load();
    } catch (err) {
      alert('❌ ' + (err.response?.data?.detail || 'Promotion failed'));
    } finally {
      setPromoteLoading(false);
    }
  };

  if (loading) {
    return (
      <PageLayout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </PageLayout>
    );
  }

  const allDeptNames = deptStats.map((d) => d.department);

  const TABS = [
    { id: 'departments', label: '🏢 By Department' },
    { id: 'review',      label: `🔍 Disputes (${pendingReview.length})` },
    { id: 'escalated',   label: `⚡ High Priority (${escalated.length})` },
    { id: 'promote',     label: '👤 Manage Users' },
  ];

  return (
    <PageLayout>
      <div className="max-w-7xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-white">Super Admin Dashboard</h1>
            <p className="text-gray-400 text-sm mt-1">
              Welcome, {user?.full_name} — oversight &amp; governance
            </p>
          </div>
          <Link to="/admin/departments" className="btn-secondary text-sm">
            ⚙️ Manage Departments
          </Link>
        </div>

        {/* Platform KPIs */}
        {dashboard && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-8">
            <div className="card bg-gradient-to-br from-blue-500/20 to-blue-600/10 border border-blue-500/30">
              <p className="text-gray-400 text-xs">Total Pending</p>
              <p className="text-3xl font-bold text-white mt-1">{dashboard.total_pending}</p>
            </div>
            <div className="card bg-gradient-to-br from-red-500/20 to-red-600/10 border border-red-500/30">
              <p className="text-gray-400 text-xs">High Priority</p>
              <p className="text-3xl font-bold text-white mt-1">{dashboard.high_priority}</p>
            </div>
            <div className="card bg-gradient-to-br from-orange-500/20 to-orange-600/10 border border-orange-500/30">
              <p className="text-gray-400 text-xs">Escalated</p>
              <p className="text-3xl font-bold text-white mt-1">{dashboard.escalated_count}</p>
            </div>
            <div className="card bg-gradient-to-br from-green-500/20 to-green-600/10 border border-green-500/30">
              <p className="text-gray-400 text-xs">Resolved Today</p>
              <p className="text-3xl font-bold text-white mt-1">{dashboard.resolved_today}</p>
            </div>
            <div className="card bg-gradient-to-br from-amber-500/20 to-amber-600/10 border border-amber-500/30">
              <p className="text-gray-400 text-xs">Disputes</p>
              <p className="text-3xl font-bold text-white mt-1">{pendingReview.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Need your decision</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-white/10 pb-2 overflow-x-auto">
          {TABS.map(({ id, label }) => (
            <button key={id} onClick={() => { setTab(id); setDrilledDept(null); }}
              className={`px-4 py-2 rounded-t-lg text-sm font-medium whitespace-nowrap transition-colors ${
                tab === id ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ── DEPT-WISE VIEW ── */}
        {tab === 'departments' && !drilledDept && (
          <div>
            <p className="text-gray-400 text-sm mb-4">
              Click a department to view its complaints. Complaints go directly to the dept admin — no approval needed from you.
            </p>
            {deptStats.length === 0
              ? <div className="card text-center text-gray-400 py-16">No complaints yet</div>
              : (
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {deptStats.map((d) => (
                    <div
                      key={d.department}
                      className="card hover:border-blue-500/30 cursor-pointer transition-all"
                      onClick={() => drillDown(d.department)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="text-white font-semibold text-sm">{d.department}</h3>
                          {!d.has_admin && (
                            <span className="text-[10px] bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded mt-0.5 inline-block">
                              No admin assigned
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-gray-500">
                          {d.open} open
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        <Stat label="New"       value={d.new}        color={d.new > 0 ? 'text-blue-400' : 'text-gray-500'} />
                        <Stat label="Active"    value={d.assigned + d.in_progress} color="text-yellow-400" />
                        <Stat label="Resolved"  value={d.resolved}   color="text-green-400" />
                        <Stat label="Escalated" value={d.escalated}  color={d.escalated > 0 ? 'text-red-400' : 'text-gray-500'} />
                      </div>
                      {d.pending_review > 0 && (
                        <div className="mt-3 text-xs bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1 text-amber-400">
                          ⚠️ {d.pending_review} rejection{d.pending_review > 1 ? 's' : ''} awaiting your decision
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
          </div>
        )}

        {/* ── DRILL-DOWN: dept complaints ── */}
        {tab === 'departments' && drilledDept && (
          <div>
            <div className="flex items-center gap-3 mb-4">
              <button onClick={() => setDrilledDept(null)} className="text-gray-400 hover:text-white transition-colors text-sm">
                ← Back
              </button>
              <h2 className="text-white font-semibold">{drilledDept}</h2>
            </div>
            {drillLoading
              ? <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
              : drilledComplaints.length === 0
              ? <div className="card text-center text-gray-400 py-12">No complaints for this department</div>
              : <div className="space-y-3">
                  {drilledComplaints.map((c) => <CCard key={c._id} c={c} onSelect={setSelected} />)}
                </div>
            }
          </div>
        )}

        {/* ── DISPUTES: dept-rejected, waiting for SA ── */}
        {tab === 'review' && (
          <div className="space-y-3">
            {pendingReview.length === 0
              ? <div className="card text-center text-gray-400 py-16">No disputes pending your review</div>
              : pendingReview.map((c) => (
                <div key={c._id} className="card border-amber-500/30 cursor-pointer hover:border-amber-400/50 transition-all"
                  onClick={() => setSelected(c)}>
                  <div className="flex gap-3 items-start">
                    {c.image_url && <img src={toImageUrl(c.image_url)} alt="" className="w-14 h-14 object-cover rounded-lg border border-white/10 flex-shrink-0" />}
                    <div className="flex-1">
                      <div className="flex gap-2 flex-wrap mb-1">
                        <span className="text-white font-semibold text-sm">{c.tracking_id}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">Pending Review</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${SEV[c.severity] || ''}`}>{c.severity}</span>
                      </div>
                      <p className="text-gray-300 text-sm line-clamp-1">{c.description}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        🏛️ {c.department} · Rejection: <span className="text-amber-400">{c.rejection_reason}</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))
            }
          </div>
        )}

        {/* ── ESCALATED/HIGH PRIORITY ── */}
        {tab === 'escalated' && (
          <div className="space-y-3">
            {escalated.length === 0
              ? <div className="card text-center text-gray-400 py-16">No high-priority complaints</div>
              : escalated.map((c) => <CCard key={c._id} c={c} onSelect={setSelected} />)
            }
          </div>
        )}

        {/* ── MANAGE USERS: Search & Promote ── */}
        {tab === 'promote' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-white font-semibold mb-3">Search Users to Promote</h2>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white placeholder-gray-500 mb-4"
              />
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {userSearch.length > 0 ? (
                  allUsers
                    .filter(u => 
                      (u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
                       u.email?.toLowerCase().includes(userSearch.toLowerCase())))
                    .map(u => (
                      <div key={u._id} className="bg-white/5 border border-white/20 rounded-lg p-4 flex items-start justify-between">
                        <div>
                          <p className="text-white font-semibold">{u.full_name}</p>
                          <p className="text-sm text-gray-400">{u.email}</p>
                          <div className="flex gap-2 mt-2 flex-wrap">
                            <span className="text-xs bg-blue-600/20 text-blue-300 px-2 py-1 rounded">
                              Current: {u.role}
                            </span>
                            {u.department && (
                              <span className="text-xs bg-purple-600/20 text-purple-300 px-2 py-1 rounded">
                                {u.department}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col gap-2">
                          {u.role !== 'department_admin' && (
                            <button
                              onClick={() => doPromoteUser(u._id, { new_role: 'department_admin' })}
                              disabled={promoteLoading}
                              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white text-xs font-semibold px-3 py-1 rounded transition"
                            >
                              Make Dept Admin
                            </button>
                          )}
                          {u.role !== 'department_worker' && (
                            <button
                              onClick={() => doPromoteUser(u._id, { new_role: 'department_worker' })}
                              disabled={promoteLoading}
                              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white text-xs font-semibold px-3 py-1 rounded transition"
                            >
                              Make Worker
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="text-center text-gray-500 py-8">
                    <p>Enter a name or email to search for users</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Complaint Modal ── */}
      {selected && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeModal}>
          <div className="card w-full max-w-2xl my-4" onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-white font-bold text-xl">{selected.tracking_id}</h3>
                <div className="flex gap-2 flex-wrap mt-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${SEV[selected.severity] || ''}`}>{selected.severity}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_PILL[selected.status] || 'bg-gray-700 text-gray-300 border-gray-600'}`}>{selected.status}</span>
                  {selected.escalated && <span className="text-xs px-2 py-0.5 rounded-full bg-red-600 text-white">🔥 Escalated</span>}
                </div>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-white text-xl ml-4">✕</button>
            </div>

            {/* Image */}
            {selected.image_url && (
              <img src={toImageUrl(selected.image_url)} alt="Complaint"
                className="w-full max-h-72 object-cover rounded-xl border border-white/10 mb-4" />
            )}

            {/* Details */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm mb-4">
              {[
                ['Issue Type', selected.issue_type],
                ['Department', selected.department],
                ['Priority', selected.priority_score],
                ['AI Confidence', selected.ai_confidence ? `${Math.round(selected.ai_confidence * 100)}%` : '—'],
                ['Address', selected.address],
                ['Landmark', selected.landmark || '—'],
              ].map(([k, v]) => (
                <div key={k}><p className="text-gray-500 text-xs">{k}</p><p className="text-white">{v}</p></div>
              ))}
            </div>

            <div className="bg-white/5 rounded-lg p-3 mb-4">
              <p className="text-gray-500 text-xs mb-1">Description</p>
              <p className="text-gray-300 text-sm">{selected.description}</p>
            </div>

            {selected.status === 'Resolved' && selected.rating && (
              <div className="mb-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
                <p className="text-yellow-300 text-xs font-semibold mb-1.5">⭐ Civilian Rating</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <span key={s} className={`text-lg ${s <= selected.rating ? 'text-yellow-400' : 'text-gray-600'}`}>★</span>
                  ))}
                </div>
                <p className="text-gray-300 text-xs mt-2">{selected.rating}/5 stars</p>
              </div>
            )}

            {selected.rejection_reason && (
              <div className="mb-4 bg-amber-900/20 border border-amber-500/30 rounded-lg p-3">
                <p className="text-amber-400 text-sm">Dept rejection reason: <span className="text-amber-300">{selected.rejection_reason}</span></p>
              </div>
            )}

            {/* Reassign dept picker */}
            <div className="mb-3">
              <label className="block text-sm text-gray-300 mb-1.5">Reassign / Override to Department</label>
              <select value={actionDept} onChange={(e) => setActionDept(e.target.value)} className="input-field">
                <option value="">— Keep current —</option>
                {allDeptNames.filter((d) => d !== selected.department).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <label className="block text-sm text-gray-300 mb-1.5">Note</label>
              <textarea className="input-field h-16 resize-none" value={actionNote}
                onChange={(e) => setActionNote(e.target.value)} placeholder="Optional note…" />
            </div>

            {actionMsg && (
              <div className="mb-3 text-sm text-blue-300 bg-blue-900/20 border border-blue-500/20 rounded-lg px-3 py-2">{actionMsg}</div>
            )}

            {/* Action buttons */}
            <div className="flex gap-2 flex-wrap">
              {/* Dispute actions */}
              {selected.status === 'Pending_Review' && (
                <>
                  <button onClick={doConfirmRejection} disabled={actionLoading}
                    className="flex-1 py-2 rounded-lg bg-red-600/80 hover:bg-red-600 disabled:opacity-50 text-white text-sm transition-colors">
                    ✓ Confirm Rejection
                  </button>
                  <button onClick={doOverride} disabled={actionLoading || !actionDept}
                    className="btn-primary flex-1 text-sm">
                    🔀 Override &amp; Reassign
                  </button>
                </>
              )}

              {/* Always-available SA actions */}
              {actionDept && selected.status !== 'Pending_Review' && (
                <button onClick={doReassign} disabled={actionLoading}
                  className="btn-primary text-sm px-4">
                  🔀 Reassign
                </button>
              )}
              <button onClick={doEscalate} disabled={actionLoading}
                className="py-2 px-4 rounded-lg bg-orange-600/80 hover:bg-orange-600 disabled:opacity-50 text-white text-sm transition-colors">
                🔥 Escalate
              </button>
              <button onClick={doDelete}
                className="py-2 px-4 rounded-lg bg-red-900/60 hover:bg-red-700 text-red-300 hover:text-white text-sm transition-colors">
                🗑 Delete
              </button>
              <button onClick={closeModal} className="btn-secondary px-4 text-sm">Close</button>
            </div>

            {/* Timeline */}
            {selected.timeline?.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-4">
                <h4 className="text-white text-sm font-semibold mb-3">📋 Timeline</h4>
                <Timeline entries={selected.timeline} />
              </div>
            )}
          </div>
        </div>
      )}
    </PageLayout>
  );
};

export default AdminDashboard;
