/**
 * Department Admin Dashboard - SIMPLIFIED
 *
 * Complaints flow directly here after a civilian submits.
 * Dept admin can:
 *  1. View new complaints (status = Submitted)
 *  2. Assign them to workers
 *  3. Reject if invalid
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { deptService, toImageUrl } from '../api/services';
import { useAuthStore } from '../api/store';
import PageLayout from '../components/PageLayout';
import Timeline from '../components/Timeline';

const STATUS_PILL = {
  Submitted: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'Under Review': 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  Assigned: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  'In Progress': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  Resolved: 'bg-green-500/20 text-green-300 border-green-500/30',
};

const SEV = {
  Low: 'bg-green-900/40 text-green-400',
  Medium: 'bg-yellow-900/40 text-yellow-400',
  High: 'bg-orange-900/40 text-orange-400',
  Critical: 'bg-red-900/40 text-red-400',
};

function timeAgo(d) {
  if (!d) return '';
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const DepartmentAdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const deptId = user?.department_id;

  const [analytics, setAnalytics] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('new');  // Track current tab

  // Modal state
  const [selected, setSelected] = useState(null);
  const [workerSearch, setWorkerSearch] = useState('');  // Search for worker by name
  const [rejectReason, setRejectReason] = useState('');

  const loadData = async () => {
    if (!deptId) return;
    try {
      const [analyticsRes, complaintsRes] = await Promise.all([
        deptService.getAnalytics(deptId),
        deptService.getComplaints(deptId),
      ]);
      setAnalytics(analyticsRes.data);
      setComplaints(complaintsRes.data || []);
      setWorkers(analyticsRes.data?.worker_workload || []);
    } catch (err) {
      if (err.response?.status === 403) navigate('/login');
      else console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [deptId]);

  const handleAssign = async () => {
    if (!workerSearch.trim()) {
      alert('Please select a worker');
      return;
    }
    setActionLoading(true);
    try {
      await deptService.assignToWorker(deptId, selected._id, workerSearch);
      alert('✅ Complaint assigned to worker');
      await loadData();
      setSelected(null);
      setWorkerSearch('');  // Clear search
    } catch (err) {
      alert('❌ ' + (err.response?.data?.detail || 'Assignment failed'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }
    setActionLoading(true);
    try {
      await deptService.deptReject(deptId, selected._id, rejectReason);
      alert('✅ Sent to Super Admin for review');
      await loadData();
      setSelected(null);
    } catch (err) {
      alert('❌ ' + (err.response?.data?.detail || 'Rejection failed'));
    } finally {
      setActionLoading(false);
    }
  };

  const newComplaints = complaints.filter((c) => c.status === 'Submitted');
  const assignedComplaints = complaints.filter((c) => c.status !== 'Submitted');

  if (loading) {
    return (
      <PageLayout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </PageLayout>
    );
  }

  if (!deptId) {
    return (
      <PageLayout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="text-5xl mb-4">🏢</div>
            <h2 className="text-2xl font-bold text-white">No Department Assigned</h2>
            <p className="text-gray-400 mt-2">Ask a Super Admin to assign you to a department</p>
          </div>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">{analytics?.department}</h1>
          <p className="text-gray-400 mt-1">Welcome, {user?.full_name}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total', value: analytics?.total_complaints, color: 'from-blue-600 to-blue-700' },
            { label: 'Open', value: analytics?.open, color: 'from-orange-600 to-orange-700' },
            { label: 'Resolved', value: analytics?.resolved, color: 'from-green-600 to-green-700' },
            { label: 'Rating', value: analytics?.avg_rating ? `${analytics.avg_rating}⭐` : '—', color: 'from-yellow-600 to-yellow-700' },
          ].map((stat, i) => (
            <div key={i} className={`bg-gradient-to-br ${stat.color} rounded-lg p-4 text-white`}>
              <p className="text-2xl font-bold">{stat.value || 0}</p>
              <p className="text-xs text-white/70 mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Alert for new complaints */}
        {newComplaints.length > 0 && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 flex items-center gap-3">
            <span className="text-2xl">📋</span>
            <div className="flex-1">
              <p className="text-white font-semibold">{newComplaints.length} New Complaints</p>
              <p className="text-blue-200 text-sm">Waiting for assignment</p>
            </div>
            <span className="bg-blue-600 text-white px-3 py-1 rounded-full font-bold">{newComplaints.length}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            onClick={() => { setActiveTab('new'); setSelected(null); }}
            className={`px-4 py-2 rounded-lg font-semibold transition ${
              activeTab === 'new' ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white'
            }`}
          >
            📥 New ({newComplaints.length})
          </button>
          <button
            onClick={() => { setActiveTab('active'); setSelected(null); }}
            className={`px-4 py-2 rounded-lg font-semibold transition ${
              activeTab === 'active' ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white'
            }`}
          >
            ⚙️ Active ({assignedComplaints.length})
          </button>
          <button
            onClick={() => { setActiveTab('workers'); setSelected(null); }}
            className={`px-4 py-2 rounded-lg font-semibold transition ${
              activeTab === 'workers' ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white'
            }`}
          >
            👷 Workers ({workers.length})
          </button>
        </div>

        {/* Tab Content - New Complaints */}
        {activeTab === 'new' && !selected && (
          <div className="space-y-3">
            {newComplaints.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p>✅ No new complaints to review</p>
              </div>
            ) : (
              newComplaints.map((c) => (
                <div
                  key={c._id}
                  onClick={() => setSelected(c)}
                  className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg p-4 cursor-pointer transition flex gap-4 items-start"
                >
                  {c.image_url && (
                    <img
                      src={toImageUrl(c.image_url)}
                      alt="Issue"
                      className="w-16 h-16 object-cover rounded-lg border border-white/20 flex-shrink-0"
                      onError={(e) => (e.target.style.display = 'none')}
                    />
                  )}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-bold text-white">{c.tracking_id}</span>
                      <span className={`text-xs px-2 py-1 rounded-full ${SEV[c.severity] || ''}`}>
                        {c.severity}
                      </span>
                      <span className="text-xs text-gray-400">{c.issue_type}</span>
                    </div>
                    <p className="text-gray-300 text-sm mb-1">{c.description.substring(0, 100)}</p>
                    <p className="text-xs text-gray-500">
                      📍 {c.address} · 🎯 Priority: {c.priority_score}/10 · {timeAgo(c.created_at)}
                    </p>
                  </div>
                  <span className="bg-blue-600/30 text-blue-200 px-2 py-1 rounded text-xs font-semibold">
                    Review
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab Content - Active Complaints */}
        {activeTab === 'active' && !selected && (
          <div className="space-y-3">
            {assignedComplaints.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p>✅ No active complaints</p>
              </div>
            ) : (
              assignedComplaints.map((c) => (
                <div
                  key={c._id}
                  onClick={() => setSelected(c)}
                  className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg p-4 cursor-pointer transition flex gap-4 items-start"
                >
                  {c.image_url && (
                    <img
                      src={toImageUrl(c.image_url)}
                      alt="Issue"
                      className="w-16 h-16 object-cover rounded-lg border border-white/20 flex-shrink-0"
                      onError={(e) => (e.target.style.display = 'none')}
                    />
                  )}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-bold text-white">{c.tracking_id}</span>
                      <span className={`text-xs px-2 py-1 rounded-full ${STATUS_PILL[c.status]}`}>
                        {c.status}
                      </span>
                      <span className={`text-xs px-2 py-1 rounded-full ${SEV[c.severity] || ''}`}>
                        {c.severity}
                      </span>
                    </div>
                    <p className="text-gray-300 text-sm mb-1">{c.description.substring(0, 100)}</p>
                    <p className="text-xs text-gray-500">
                      Assigned to: {c.assigned_to || 'Unassigned'} · {timeAgo(c.updated_at)}
                    </p>
                  </div>
                  <span className="bg-green-600/30 text-green-200 px-2 py-1 rounded text-xs font-semibold">
                    View
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab Content - Workers List */}
        {activeTab === 'workers' && !selected && (
          <div className="space-y-3">
            {!Array.isArray(workers) || workers.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p>📭 No workers assigned</p>
              </div>
            ) : (
              workers.map((w, i) => (
                <div key={i} className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg p-4 transition">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-semibold text-white">{w.name || 'Unknown'}</p>
                      <p className="text-sm text-gray-400 mt-1">ID: {w.worker_id}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        📋 {w.active || 0} active assignments
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-green-400">{w.resolved || 0}</p>
                      <p className="text-xs text-gray-500">resolved</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Detail Modal */}
        {selected && (
          <div className="bg-white/5 border border-white/10 rounded-lg p-6 space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-white">{selected.tracking_id}</h2>
                <div className="flex gap-2 mt-2 flex-wrap">
                  <span className={`text-xs px-2 py-1 rounded-full ${SEV[selected.severity]}`}>
                    {selected.severity}
                  </span>
                  <span className={`text-xs px-2 py-1 rounded-full ${STATUS_PILL[selected.status]}`}>
                    {selected.status}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="text-gray-400 hover:text-white text-2xl"
              >
                ✕
              </button>
            </div>

            {/* Image */}
            {selected.image_url && (
              <img
                src={toImageUrl(selected.image_url)}
                alt="Issue"
                className="w-full h-64 object-cover rounded-lg border border-white/20"
                onError={(e) => (e.target.style.display = 'none')}
              />
            )}

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 p-3 rounded-lg">
                <p className="text-xs text-gray-400">Issue Type</p>
                <p className="text-white font-semibold">{selected.issue_type}</p>
              </div>
              <div className="bg-white/5 p-3 rounded-lg">
                <p className="text-xs text-gray-400">Priority Score</p>
                <p className="text-yellow-400 font-semibold">{selected.priority_score}/10</p>
              </div>
              <div className="bg-white/5 p-3 rounded-lg">
                <p className="text-xs text-gray-400">AI Confidence</p>
                <p className="text-green-400 font-semibold">{(selected.ai_confidence * 100).toFixed(0)}%</p>
              </div>
              <div className="bg-white/5 p-3 rounded-lg">
                <p className="text-xs text-gray-400">Address</p>
                <p className="text-white text-sm">{selected.address.substring(0, 30)}</p>
              </div>
            </div>

            {/* Description */}
            <div className="bg-white/5 p-3 rounded-lg">
              <p className="text-xs text-gray-400 mb-2">Description</p>
              <p className="text-gray-200">{selected.description}</p>
            </div>

            {/* Civilian's Rating */}
            {selected.status === 'Resolved' && selected.rating && (
              <div className="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg">
                <p className="text-yellow-300 text-xs font-semibold mb-1.5">⭐ Civilian Rating</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <span key={s} className={`text-lg ${s <= selected.rating ? 'text-yellow-400' : 'text-gray-600'}`}>★</span>
                  ))}
                </div>
                <p className="text-gray-300 text-xs mt-2">{selected.rating}/5 stars</p>
              </div>
            )}

            {/* Timeline */}
            {selected.timeline?.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 mb-2">Timeline</p>
                <Timeline timeline={selected.timeline} />
              </div>
            )}

            {/* Actions */}
            {selected.status === 'Submitted' && (
              <>
            {/* Assign */}
            <div className="bg-purple-600/10 border border-purple-500/30 p-4 rounded-lg space-y-2">
              <p className="font-semibold text-purple-300">👷 Assign to Worker</p>
              <select
                value={workerSearch}
                onChange={(e) => setWorkerSearch(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white [&>option]:bg-gray-900 [&>option]:text-white"
              >
                <option value="">-- Select a worker --</option>
                {Array.isArray(workers) && workers.map((w) => (
                  <option key={w.worker_id} value={w.worker_id}>
                    {w.name} - {w.resolved} resolved
                  </option>
                ))}
              </select>
              <button
                onClick={handleAssign}
                disabled={actionLoading || !workerSearch.trim()}
                className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-semibold py-2 rounded transition"
              >
                {actionLoading ? '⏳ Assigning...' : '✓ Assign'}
              </button>
            </div>

                {/* Reject */}
                <div className="bg-red-600/10 border border-red-500/30 p-4 rounded-lg space-y-2">
                  <p className="font-semibold text-red-300">✕ Reject</p>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejection"
                    className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white placeholder-gray-500 h-20 resize-none"
                  />
                  <button
                    onClick={handleReject}
                    disabled={actionLoading || !rejectReason.trim()}
                    className="w-full bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white font-semibold py-2 rounded transition"
                  >
                    {actionLoading ? '⏳ Rejecting...' : '✓ Reject'}
                  </button>
                </div>
              </>
            )}

            {/* Close Button */}
            <button
              onClick={() => setSelected(null)}
              className="w-full bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 rounded transition"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </PageLayout>
  );
};

export default DepartmentAdminDashboard;
