import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import MapPicker from '../components/MapPicker'
import UploadMedia from '../components/UploadMedia'
import { complaintService, deptService } from '../api/services'
import PageLayout from '../components/PageLayout'

export default function SubmitComplaint() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    description: '',
    address: '',
    landmark: '',
    latitude: 28.7041,
    longitude: 77.1025,
    selected_department: '',
  })
  const [image, setImage] = useState(null)
  const [video, setVideo] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [trackingId, setTrackingId] = useState('')

  // Departments fetched from the backend
  const [departments, setDepartments] = useState([])

  // Fixed fallback list used if the API hasn't created custom departments yet
  const FALLBACK_DEPTS = [
    'Roads & Transportation',
    'Utilities & Water',
    'Public Safety',
    'Sanitation & Waste',
    'Parks & Recreation',
    'Urban Planning',
  ]

  useEffect(() => {
    deptService.list()
      .then((res) => {
        if (res.data?.length) setDepartments(res.data.map((d) => d.name))
      })
      .catch(() => {/* use fallback */})
  }, [])

  const deptOptions = departments.length ? departments : FALLBACK_DEPTS

  const handleLocationChange = (lat, lng) => {
    setFormData({ ...formData, latitude: lat, longitude: lng })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!formData.description || !formData.address) {
      setError('Please fill all required fields')
      return
    }

    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('description', formData.description)
      fd.append('address', formData.address)
      fd.append('landmark', formData.landmark)
      fd.append('latitude', formData.latitude)
      fd.append('longitude', formData.longitude)
      if (formData.selected_department) {
        fd.append('selected_department', formData.selected_department)
      }
      if (image) fd.append('image', image)
      if (video) fd.append('video', video)

      const response = await complaintService.submit(fd)
      setTrackingId(response.data.tracking_id)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit complaint')
    } finally {
      setLoading(false)
    }
  }

  // ── Success screen ──────────────────────────────────────────────────────
  if (trackingId) {
    return (
      <PageLayout>
        <div className="min-h-screen flex items-center justify-center py-12 px-4">
          <div className="card max-w-xl w-full text-center space-y-6">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white">Complaint Submitted!</h2>
            <p className="text-gray-400 text-sm">
              Your complaint has been submitted and will be reviewed by the appropriate department.
            </p>
            <div className="bg-white/5 border border-white/10 p-5 rounded-xl space-y-2">
              <p className="text-gray-400 text-sm">Your Tracking ID</p>
              <p className="font-mono text-2xl text-blue-400 font-bold tracking-widest">{trackingId}</p>
              <p className="text-xs text-gray-500">Save this to track your complaint</p>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => navigate('/track')} className="btn-primary flex-1">
                🔍 Track Complaint
              </button>
              <button onClick={() => { setTrackingId(''); setFormData({ description: '', address: '', landmark: '', latitude: 28.7041, longitude: 77.1025, selected_department: '' }); setImage(null); setVideo(null) }}
                className="btn-secondary flex-1">
                📝 Submit Another
              </button>
            </div>
          </div>
        </div>
      </PageLayout>
    )
  }

  // ── Form ──────────────────────────────────────────────────────────────
  return (
    <PageLayout>
      <div className="py-8 px-4">
        <div className="max-w-2xl mx-auto">

          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white">Report a Civic Issue</h1>
            <p className="text-gray-400 text-sm mt-1">Help improve your city by reporting infrastructure problems</p>
          </div>

          <div className="card space-y-6">

            {/* Media upload */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                📸 Photo / Video <span className="text-gray-500">(optional, helps AI classify better)</span>
              </label>
              <div className="grid md:grid-cols-2 gap-4">
                <UploadMedia onFileChange={setImage} type="image" />
                <UploadMedia onFileChange={setVideo} type="video" />
              </div>
            </div>

            {/* Map */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">📍 Location *</label>
              <MapPicker
                onLocationChange={handleLocationChange}
                initialLat={formData.latitude}
                initialLng={formData.longitude}
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">📌 Address *</label>
              <input
                type="text"
                placeholder="Full street address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="input-field"
                required
              />
            </div>

            {/* Landmark */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">🏢 Landmark</label>
              <input
                type="text"
                placeholder="Nearby landmark (optional)"
                value={formData.landmark}
                onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                className="input-field"
              />
            </div>

            {/* Department dropdown */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                🏛️ Department <span className="text-gray-500">(optional — AI will verify)</span>
              </label>
              <select
                value={formData.selected_department}
                onChange={(e) => setFormData({ ...formData, selected_department: e.target.value })}
                className="input-field"
              >
                <option value="">— Let AI decide —</option>
                {deptOptions.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1.5">
                Select the department you think this issue belongs to. The AI will confirm or suggest a better fit.
              </p>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                📝 Description *
              </label>
              <textarea
                placeholder="Describe the issue in detail — what, where, how severe, how long it has been there…"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="input-field min-h-[120px]"
                maxLength={1000}
                required
              />
              <p className="text-xs text-gray-500 mt-1">{formData.description.length}/1000</p>
            </div>

            {error && (
              <div className="bg-red-900/30 border border-red-500/30 rounded-lg px-4 py-3 text-red-400 text-sm">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="btn-primary w-full py-3 text-base"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Analysing &amp; Submitting…
                </span>
              ) : '📤 Submit Complaint'}
            </button>
          </div>
        </div>
      </div>
    </PageLayout>
  )
}
