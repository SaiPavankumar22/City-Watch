import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { complaintService } from '../api/services';
import ComplaintCard from '../components/ComplaintCard';
import Timeline from '../components/Timeline';
import PageLayout from '../components/PageLayout';

const STARS = [1, 2, 3, 4, 5];

const STATUS_PILL = {
  Submitted: 'bg-blue-500/20 text-blue-300',
  'Under Review': 'bg-yellow-500/20 text-yellow-300',
  Assigned: 'bg-purple-500/20 text-purple-300',
  'In Progress': 'bg-orange-500/20 text-orange-300',
  Resolved: 'bg-green-500/20 text-green-300',
  Rejected: 'bg-red-500/20 text-red-300',
};

const MyComplaints = () => {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  // Rating
  const [ratingVal, setRatingVal] = useState(0);
  const [ratingNote, setRatingNote] = useState('');
  const [ratingLoading, setRatingLoading] = useState(false);
  const [ratingMsg, setRatingMsg] = useState('');

  // Appeal
  const [showAppeal, setShowAppeal] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [appealLoading, setAppealLoading] = useState(false);
  const [appealMsg, setAppealMsg] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await complaintService.myComplaints();
        setComplaints(res.data);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [navigate]);

  const openModal = (c) => {
    setSelected(c);
    setRatingVal(c.rating || 0);
    setRatingNote('');
    setRatingMsg('');
    setAppealReason('');
    setAppealMsg('');
    setShowAppeal(false);
  };

  const submitRating = async () => {
    if (!ratingVal || !selected) return;
    setRatingLoading(true);
    setRatingMsg('');
    try {
      await complaintService.rate(selected._id, { rating: ratingVal, note: ratingNote });
      setComplaints((cs) => cs.map((c) => c._id === selected._id ? { ...c, rating: ratingVal } : c));
      setSelected((s) => ({ ...s, rating: ratingVal }));
      setRatingMsg('Rating submitted! Thank you.');
    } catch (err) {
      setRatingMsg(err.response?.data?.detail || 'Rating failed');
    } finally {
      setRatingLoading(false);
    }
  };

  const submitAppeal = async () => {
    if (!appealReason.trim() || appealReason.trim().length < 10 || !selected) return;
    setAppealLoading(true);
    setAppealMsg('');
    try {
      await complaintService.appeal(selected._id, { reason: appealReason.trim() });
      setComplaints((cs) =>
        cs.map((c) => c._id === selected._id ? { ...c, status: 'Under Review' } : c)
      );
      setSelected((s) => ({ ...s, status: 'Under Review' }));
      setAppealMsg('Appeal submitted. Your complaint is under review.');
      setShowAppeal(false);
    } catch (err) {
      setAppealMsg(err.response?.data?.detail || 'Appeal failed');
    } finally {
      setAppealLoading(false);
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

  return (
    <PageLayout>
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">My Complaints</h1>
          <p className="text-gray-400 text-sm mt-1">{complaints.length} complaint{complaints.length !== 1 ? 's' : ''} submitted</p>
        </div>

        {complaints.length === 0 ? (
          <div className="card text-center py-16">
            <svg className="w-12 h-12 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <h3 className="text-white font-semibold mb-2">No complaints yet</h3>
            <p className="text-gray-400 text-sm mb-6">Report a civic issue to get started</p>
            <a href="/submit" className="btn-primary">Submit Complaint</a>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {complaints.map((c) => (
              <div key={c._id} className="relative">
                <ComplaintCard complaint={c} onClick={() => openModal(c)} />
                {/* rating stars preview on card */}
                {c.rating && (
                  <div className="absolute top-3 right-3 flex">
                    {STARS.map((s) => (
                      <span key={s} className={s <= c.rating ? 'text-yellow-400 text-xs' : 'text-gray-600 text-xs'}>★</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-white font-bold text-xl">{selected.tracking_id}</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full mt-1 inline-block ${STATUS_PILL[selected.status] || 'bg-gray-700 text-gray-300'}`}>
                  {selected.status}
                </span>
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-white">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-3 text-sm mb-4">
              <div className="bg-white/5 rounded-lg p-3">
                <p className="text-gray-400 text-xs">Issue Type</p>
                <p className="text-white mt-0.5">{selected.issue_type}</p>
              </div>
              <div className="bg-white/5 rounded-lg p-3">
                <p className="text-gray-400 text-xs">Severity</p>
                <span className={`badge-${(selected.severity || '').toLowerCase()} mt-0.5 inline-block`}>{selected.severity}</span>
              </div>
              <div className="bg-white/5 rounded-lg p-3">
                <p className="text-gray-400 text-xs">Department</p>
                <p className="text-white mt-0.5">{selected.department}</p>
              </div>
              <div className="bg-white/5 rounded-lg p-3">
                <p className="text-gray-400 text-xs">Priority Score</p>
                <p className="text-white mt-0.5">{selected.priority_score}</p>
              </div>
              {selected.escalated && (
                <div className="col-span-2 bg-red-900/20 border border-red-500/30 rounded-lg p-3">
                  <p className="text-red-400 text-xs font-medium">⚡ Escalated to senior management</p>
                </div>
              )}
            </div>

            <div className="mb-4">
              <p className="text-gray-400 text-xs mb-1">Description</p>
              <p className="text-gray-200 text-sm">{selected.description}</p>
            </div>

            {selected.admin_notes && (
              <div className="mb-4 bg-yellow-900/20 border border-yellow-500/20 rounded-lg p-3">
                <p className="text-yellow-400 text-xs font-medium mb-1">Admin Note</p>
                <p className="text-gray-200 text-sm">{selected.admin_notes}</p>
              </div>
            )}

            {selected.completion_note && (
              <div className="mb-4 bg-green-900/20 border border-green-500/20 rounded-lg p-3">
                <p className="text-green-400 text-xs font-medium mb-1">Resolution Note</p>
                <p className="text-gray-200 text-sm">{selected.completion_note}</p>
              </div>
            )}

            {/* Rating section */}
            {(selected.status === 'Resolved' || selected.status === 'Completed') && (
              <div className="mb-4 border-t border-white/10 pt-4">
                {selected.rating ? (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400 text-sm">Your rating:</span>
                    <div className="flex">
                      {STARS.map((s) => (
                        <span key={s} className={`text-lg ${s <= selected.rating ? 'text-yellow-400' : 'text-gray-600'}`}>★</span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-white text-sm font-medium mb-2">Rate this resolution</p>
                    <div className="flex gap-1 mb-3">
                      {STARS.map((s) => (
                        <button
                          key={s}
                          onClick={() => setRatingVal(s)}
                          className={`text-2xl transition-colors ${s <= ratingVal ? 'text-yellow-400' : 'text-gray-600 hover:text-yellow-300'}`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <input
                      className="input-field mb-2"
                      value={ratingNote}
                      onChange={(e) => setRatingNote(e.target.value)}
                      placeholder="Optional note…"
                    />
                    {ratingMsg && <p className={`text-sm mb-2 ${ratingMsg.includes('failed') ? 'text-red-400' : 'text-green-400'}`}>{ratingMsg}</p>}
                    <button
                      onClick={submitRating}
                      disabled={!ratingVal || ratingLoading}
                      className="btn-primary text-sm py-1.5 px-4"
                    >
                      {ratingLoading ? 'Submitting…' : 'Submit Rating'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Appeal section */}
            {selected.status === 'Rejected' && (
              <div className="mb-4 border-t border-white/10 pt-4">
                {!showAppeal ? (
                  <button
                    onClick={() => setShowAppeal(true)}
                    className="text-sm px-4 py-2 rounded-lg bg-orange-600/80 hover:bg-orange-600 text-white transition-colors"
                  >
                    Appeal Rejection
                  </button>
                ) : (
                  <div>
                    <p className="text-white text-sm font-medium mb-2">Submit Appeal</p>
                    <textarea
                      className="input-field h-20 resize-none mb-2"
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      placeholder="Explain why this complaint should be reconsidered (min 10 chars)…"
                    />
                    {appealMsg && <p className={`text-sm mb-2 ${appealMsg.includes('failed') ? 'text-red-400' : 'text-green-400'}`}>{appealMsg}</p>}
                    <div className="flex gap-2">
                      <button
                        onClick={submitAppeal}
                        disabled={appealLoading || appealReason.trim().length < 10}
                        className="btn-primary text-sm py-1.5 px-4"
                      >
                        {appealLoading ? 'Submitting…' : 'Submit Appeal'}
                      </button>
                      <button onClick={() => setShowAppeal(false)} className="btn-secondary text-sm py-1.5 px-3">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Timeline */}
            {selected.timeline?.length > 0 && (
              <div className="border-t border-white/10 pt-4">
                <p className="text-white text-sm font-medium mb-3">Status Timeline</p>
                <Timeline entries={selected.timeline} />
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <a href={`/track?id=${selected.tracking_id}`} className="btn-secondary text-sm">
                Track Complaint
              </a>
              <button onClick={() => setSelected(null)} className="btn-secondary text-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  );
};

export default MyComplaints;
