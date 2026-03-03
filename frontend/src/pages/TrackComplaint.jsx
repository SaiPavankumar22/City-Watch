import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { complaintService } from '../api/services';
import Timeline from '../components/Timeline';
import PageLayout from '../components/PageLayout';
import Navbar from '../components/Navbar';
import { useAuthStore } from '../api/store';

const STEPS = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'];
const STEP_INDEX = Object.fromEntries(STEPS.map((s, i) => [s, i]));

const STATUS_COLOR = {
  Submitted: 'text-blue-400 border-blue-400',
  'Under Review': 'text-yellow-400 border-yellow-400',
  Assigned: 'text-purple-400 border-purple-400',
  'In Progress': 'text-orange-400 border-orange-400',
  Resolved: 'text-green-400 border-green-400',
  Rejected: 'text-red-400 border-red-400',
  Completed: 'text-teal-400 border-teal-400',
};

const SEVERITY_COLOR = {
  Low: 'badge-low',
  Medium: 'badge-medium',
  High: 'badge-high',
  Critical: 'badge-critical',
};

const TrackComplaint = () => {
  const { isAuthenticated } = useAuthStore();
  const [params] = useSearchParams();
  const [trackingId, setTrackingId] = useState(params.get('id') || '');
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (params.get('id')) handleTrack(params.get('id'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTrack = async (id) => {
    const tid = (id || trackingId).trim().toUpperCase();
    if (!tid) return;
    setLoading(true);
    setError('');
    setComplaint(null);
    try {
      const res = await complaintService.track(tid);
      setComplaint(res.data);
    } catch (err) {
      setError(err.response?.status === 404 ? 'Complaint not found. Check the tracking ID.' : 'Failed to fetch complaint.');
    } finally {
      setLoading(false);
    }
  };

  const currentStep = complaint
    ? STEP_INDEX[complaint.status] ?? (complaint.status === 'Rejected' ? -1 : 4)
    : -1;

  const Inner = () => (
    <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-white">Track Complaint</h1>
          <p className="text-gray-400 text-sm mt-1">Enter your tracking ID to view real-time status</p>
        </div>

        {/* Search */}
        <div className="card mb-8">
          <div className="flex gap-2">
            <input
              type="text"
              className="input-field flex-1 uppercase"
              placeholder="e.g. CIV-2025-AB12"
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleTrack()}
            />
            <button onClick={() => handleTrack()} disabled={loading} className="btn-primary px-6">
              {loading ? (
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : 'Track'}
            </button>
          </div>
          {error && <p className="text-red-400 text-sm mt-3">{error}</p>}
        </div>

        {complaint && (
          <>
            {/* Status header */}
            <div className="card mb-6">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <p className="text-gray-400 text-xs mb-1">Tracking ID</p>
                  <h2 className="text-white text-xl font-bold">{complaint.tracking_id}</h2>
                </div>
                <div className="flex items-center gap-2">
                  {complaint.escalated && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-red-600 text-white">⚡ Escalated</span>
                  )}
                  <span className={`text-sm font-semibold border px-3 py-1 rounded-full ${STATUS_COLOR[complaint.status] || 'text-gray-300 border-gray-500'}`}>
                    {complaint.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                <div className="bg-white/5 rounded-lg p-2.5">
                  <p className="text-gray-400 text-xs">Severity</p>
                  <span className={`mt-0.5 inline-block ${SEVERITY_COLOR[complaint.severity]}`}>{complaint.severity}</span>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5">
                  <p className="text-gray-400 text-xs">Priority</p>
                  <p className="text-white font-medium mt-0.5">{complaint.priority_score}</p>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5">
                  <p className="text-gray-400 text-xs">Department</p>
                  <p className="text-white text-xs mt-0.5 leading-tight">{complaint.department}</p>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5">
                  <p className="text-gray-400 text-xs">Duplicates</p>
                  <p className="text-white font-medium mt-0.5">{complaint.duplicate_count}</p>
                </div>
              </div>

              {complaint.rating && (
                <div className="mt-3 flex items-center gap-1.5">
                  <span className="text-gray-400 text-xs">Citizen Rating:</span>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <span key={s} className={`text-sm ${s <= complaint.rating ? 'text-yellow-400' : 'text-gray-600'}`}>★</span>
                  ))}
                </div>
              )}
            </div>

            {/* Progress stepper (only for non-rejected) */}
            {complaint.status !== 'Rejected' && (
              <div className="card mb-6">
                <h3 className="text-white font-semibold mb-4 text-sm">Progress</h3>
                <div className="flex items-center justify-between relative">
                  {/* connector line */}
                  <div className="absolute top-4 left-0 right-0 h-0.5 bg-gray-700 -z-0" />
                  <div
                    className="absolute top-4 left-0 h-0.5 bg-blue-500 -z-0 transition-all"
                    style={{ width: `${Math.max(0, currentStep) / (STEPS.length - 1) * 100}%` }}
                  />

                  {STEPS.map((step, i) => {
                    const done = i < currentStep;
                    const active = i === currentStep;
                    return (
                      <div key={step} className="flex flex-col items-center z-10">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                            done ? 'bg-blue-500 border-blue-500 text-white'
                              : active ? 'bg-gray-900 border-blue-400 text-blue-400'
                              : 'bg-gray-900 border-gray-600 text-gray-500'
                          }`}
                        >
                          {done ? '✓' : i + 1}
                        </div>
                        <span className={`text-xs mt-1.5 text-center max-w-[60px] leading-tight ${
                          active ? 'text-blue-400 font-medium' : done ? 'text-gray-300' : 'text-gray-600'
                        }`}>
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {complaint.status === 'Rejected' && (
              <div className="card mb-6 border-red-500/30 bg-red-900/10">
                <div className="flex items-center gap-2 text-red-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="font-medium">This complaint was rejected</span>
                </div>
                <p className="text-gray-400 text-sm mt-2">
                  If you believe this was a mistake, log in and appeal from My Complaints.
                </p>
              </div>
            )}

            {/* Dates */}
            <div className="card mb-6">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-400 text-xs">Submitted</p>
                  <p className="text-white mt-0.5">{new Date(complaint.created_at).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs">Last Updated</p>
                  <p className="text-white mt-0.5">{new Date(complaint.updated_at).toLocaleString()}</p>
                </div>
                {complaint.resolved_at && (
                  <div className="col-span-2">
                    <p className="text-gray-400 text-xs">Resolved At</p>
                    <p className="text-green-400 mt-0.5">{new Date(complaint.resolved_at).toLocaleString()}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Full timeline */}
            {complaint.timeline?.length > 0 && (
              <div className="card">
                <h3 className="text-white font-semibold mb-4 text-sm">Full Timeline</h3>
                <Timeline entries={complaint.timeline} />
              </div>
            )}
          </>
        )}
      </div>
  );

  if (isAuthenticated) {
    return <PageLayout><Inner /></PageLayout>;
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <Navbar />
      <Inner />
    </div>
  );
};

export default TrackComplaint;
