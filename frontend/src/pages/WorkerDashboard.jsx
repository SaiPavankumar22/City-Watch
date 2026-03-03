import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { workerService, messageService, toImageUrl } from '../api/services';
import { useAuthStore } from '../api/store';
import PageLayout from '../components/PageLayout';
import Timeline from '../components/Timeline';

function timeAgo(d) {
  if (!d) return '';
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const STATUS_PILL = {
  Submitted: 'bg-blue-500/20 text-blue-300',
  Assigned: 'bg-purple-500/20 text-purple-300',
  'In Progress': 'bg-orange-500/20 text-orange-300',
  Resolved: 'bg-green-500/20 text-green-300',
};

const WorkerDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  // Completion form
  const [note, setNote] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null);

  // Chat
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await workerService.getAssigned();
        setComplaints(res.data);
      } catch (err) {
        if (err.response?.status === 403) navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [navigate]);

  const openModal = async (c) => {
    setSelected(c);
    setMsg(''); setNote(''); setImage(null); setPreview(null);
    setMessages([]); setChatText('');
    try {
      const res = await messageService.getMessages(c._id);
      setMessages(res.data || []);
    } catch {/* ignore */}
  };

  const sendMessage = async () => {
    if (!chatText.trim() || !selected) return;
    setChatLoading(true);
    try {
      await messageService.sendMessage(selected._id, chatText.trim());
      setMessages((prev) => [...prev, {
        _id: Date.now().toString(),
        sender_name: user?.full_name || 'Me',
        sender_role: 'department_worker',
        message: chatText.trim(),
        created_at: new Date().toISOString(),
      }]);
      setChatText('');
    } catch {/* ignore */} finally { setChatLoading(false); }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleComplete = async () => {
    if (!selected) return;
    if (!image) { setMsg('Please upload a completion image'); return; }
    if (!note.trim() || note.trim().length < 5) { setMsg('Please add a completion note (min 5 chars)'); return; }

    setCompleting(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('note', note.trim());
      fd.append('completion_image', image);
      await workerService.complete(selected._id, fd);
      setComplaints((cs) => cs.map((c) => c._id === selected._id ? { ...c, status: 'Resolved' } : c));
      setMsg('Complaint marked as resolved!');
      setSelected(null);
      setNote('');
      setImage(null);
      setPreview(null);
    } catch (err) {
      setMsg(err.response?.data?.detail || 'Completion failed');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <PageLayout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="w-10 h-10 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </PageLayout>
    );
  }

  const active = complaints.filter((c) => c.status !== 'Resolved');
  const resolved = complaints.filter((c) => c.status === 'Resolved');

  return (
    <PageLayout>
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">Worker Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">Welcome, {user?.full_name}</p>
        </div>

        {msg && (
          <div className="mb-4 p-3 bg-blue-900/30 border border-blue-500/30 rounded-lg text-blue-300 text-sm">
            {msg}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="card text-center">
            <p className="text-gray-400 text-xs">Active</p>
            <p className="text-2xl font-bold text-orange-400 mt-1">{active.length}</p>
          </div>
          <div className="card text-center">
            <p className="text-gray-400 text-xs">Resolved</p>
            <p className="text-2xl font-bold text-green-400 mt-1">{resolved.length}</p>
          </div>
          <div className="card text-center">
            <p className="text-gray-400 text-xs">Total</p>
            <p className="text-2xl font-bold text-white mt-1">{complaints.length}</p>
          </div>
        </div>

        {/* Active complaints */}
        <h2 className="text-white font-semibold mb-4">Active Complaints</h2>
        {active.length === 0 ? (
          <div className="card text-center text-gray-400 py-12 mb-8">No active complaints assigned</div>
        ) : (
          <div className="space-y-3 mb-8">
            {active.map((c) => (
              <div key={c._id}
                  className="card hover:border-yellow-500/30 cursor-pointer transition-colors"
                  onClick={() => openModal(c)}>
                <div className="flex gap-4 items-start">
                  {/* Complaint photo thumbnail */}
                  {c.image_url && (
                    <img
                      src={toImageUrl(c.image_url)}
                      alt=""
                      className="w-16 h-16 object-cover rounded-lg flex-shrink-0 border border-white/10"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-white font-medium text-sm">{c.tracking_id}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_PILL[c.status] || 'bg-gray-700 text-gray-300'}`}>
                        {c.status}
                      </span>
                      {c.escalated && <span className="text-xs px-2 py-0.5 bg-red-600 text-white rounded-full">🔥 Escalated</span>}
                    </div>
                    <p className="text-gray-400 text-sm line-clamp-2">{c.description}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      📍 {c.address}
                      {c.landmark && ` · 🏢 ${c.landmark}`}
                      {` · ⚡ Priority ${c.priority_score}`}
                    </p>
                  </div>
                  <span className="text-xs text-yellow-400 underline flex-shrink-0">View &amp; Complete →</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Resolved */}
        {resolved.length > 0 && (
          <>
            <h2 className="text-white font-semibold mb-4">Resolved Complaints</h2>
            <div className="space-y-2">
              {resolved.map((c) => (
                <div key={c._id} className="card border-green-500/20 opacity-70">
                  <div className="flex items-center gap-2">
                    <span className="text-green-400 text-xs">✓</span>
                    <span className="text-white text-sm">{c.tracking_id}</span>
                    <span className="text-gray-500 text-xs">— {c.issue_type}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{c.completion_note}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Complaint Detail + Complete Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => { setSelected(null); setMessages([]); }}>
          <div className="card w-full max-w-xl my-4 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-white font-bold text-xl">{selected.tracking_id}</h3>
                <div className="flex gap-2 mt-1 flex-wrap">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-900/40 text-yellow-400">{selected.severity}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_PILL[selected.status] || 'bg-gray-700 text-gray-300'}`}>{selected.status}</span>
                  {selected.escalated && <span className="text-xs px-2 py-0.5 bg-red-600 text-white rounded-full">🔥 Escalated</span>}
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-white text-xl ml-4">✕</button>
            </div>

            {/* Civilian's complaint photo */}
            {selected.image_url && (
              <div className="mb-4">
                <p className="text-xs text-gray-500 mb-1.5">Complaint Photo</p>
                <img
                  src={toImageUrl(selected.image_url)}
                  alt="Complaint"
                  className="w-full max-h-56 object-cover rounded-xl border border-white/10"
                />
              </div>
            )}

            {/* Key details */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm mb-3">
              {[
                ['Issue Type', selected.issue_type],
                ['Department', selected.department],
                ['Address', selected.address],
                ['Landmark', selected.landmark || '—'],
                ['Risk Level', selected.risk_level],
                ['Suggested Action', selected.suggested_action],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-gray-500 text-xs">{k}</p>
                  <p className="text-white text-sm">{v}</p>
                </div>
              ))}
            </div>

            <div className="bg-white/5 rounded-lg p-3 mb-4">
              <p className="text-gray-500 text-xs mb-1">Description</p>
              <p className="text-gray-300 text-sm">{selected.description}</p>
            </div>

            {/* Civilian's Rating */}
            {selected.status === 'Resolved' && selected.rating && (
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 mb-4">
                <p className="text-yellow-300 text-xs font-semibold mb-1.5">⭐ Civilian Rating</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <span key={s} className={`text-lg ${s <= selected.rating ? 'text-yellow-400' : 'text-gray-600'}`}>★</span>
                  ))}
                </div>
                <p className="text-gray-300 text-xs mt-2">{selected.rating}/5 stars</p>
              </div>
            )}

            {/* ── Instructions from Dept Admin (chat) ── */}
            <div className="mb-4 border border-teal-500/20 bg-teal-500/5 rounded-xl p-4">
              <p className="text-sm font-semibold text-teal-300 mb-3">💬 Team Chat</p>
              <div className="bg-black/30 rounded-lg p-4 h-48 overflow-y-auto mb-3 space-y-3 border border-white/5">
                {messages.length === 0
                  ? <p className="text-gray-500 text-sm text-center mt-16">No messages yet. Start a conversation!</p>
                  : messages.map((m) => (
                    <div key={m._id}
                      className={`flex ${m.sender_role === 'department_worker' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[70%] rounded-lg px-4 py-2 text-sm ${
                        m.sender_role === 'department_worker'
                          ? 'bg-blue-600/40 text-blue-100 rounded-bl-lg'
                          : 'bg-purple-600/40 text-purple-100 rounded-br-lg'
                      }`}>
                        <p className="text-[11px] opacity-75 mb-1">
                          {m.sender_name} • {timeAgo(m.created_at)}
                        </p>
                        <p className="break-words">{m.message}</p>
                      </div>
                    </div>
                  ))
                }
                <div ref={chatEndRef} />
              </div>
              <div className="flex gap-2">
                <input className="flex-1 bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Type a message..." />
                <button onClick={sendMessage} disabled={chatLoading || !chatText.trim()}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
                  {chatLoading ? '...' : 'Send'}
                </button>
              </div>
            </div>

            {/* Completion image - REQUIRED */}
            <div className="mb-4">
              <label className="block text-sm text-gray-300 mb-1.5">
                Completion Photo <span className="text-red-400">*</span>
              </label>
              {preview ? (
                <div className="relative">
                  <img src={preview} alt="preview" className="w-full h-40 object-cover rounded-lg" />
                  <button
                    onClick={() => { setImage(null); setPreview(null); }}
                    className="absolute top-2 right-2 w-6 h-6 bg-black/60 text-white rounded-full text-xs flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-white/20 rounded-lg h-32 flex flex-col items-center justify-center cursor-pointer hover:border-yellow-500/50 transition-colors"
                >
                  <svg className="w-8 h-8 text-gray-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-gray-400 text-sm">Click to upload completion photo</span>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </div>

            {/* Completion note - REQUIRED */}
            <div className="mb-4">
              <label className="block text-sm text-gray-300 mb-1.5">
                Completion Note <span className="text-red-400">*</span>
              </label>
              <textarea
                className="input-field h-24 resize-none"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe what was done to resolve this issue…"
              />
            </div>

            {msg && <p className="text-red-400 text-sm mb-3">{msg}</p>}

            {/* Timeline */}
            {selected.timeline?.length > 0 && (
              <div className="mb-4 border-t border-white/10 pt-4">
                <h4 className="text-white text-sm font-semibold mb-3">History</h4>
                <Timeline entries={selected.timeline} />
              </div>
            )}

            <div className="flex gap-2">
              <button onClick={handleComplete} disabled={completing} className="btn-primary flex-1">
                {completing ? 'Submitting…' : 'Submit Completion'}
              </button>
              <button onClick={() => { setSelected(null); setMessages([]); }} className="btn-secondary px-4">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  );
};

export default WorkerDashboard;
