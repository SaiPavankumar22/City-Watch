import React, { useState, useEffect, useCallback } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import 'leaflet.markercluster'
import 'leaflet.heat'
import { publicService } from '../api/services'
import { useAuthStore } from '../api/store'
import PageLayout from '../components/PageLayout'
import Navbar from '../components/Navbar'

const SEVERITY_COLORS = { 1: '#22c55e', 2: '#eab308', 3: '#f97316', 4: '#ef4444' }

const STATUS_PILL = {
  Submitted: 'bg-blue-500/20 text-blue-300',
  'Under Review': 'bg-yellow-500/20 text-yellow-300',
  Assigned: 'bg-purple-500/20 text-purple-300',
  'In Progress': 'bg-orange-500/20 text-orange-300',
  Resolved: 'bg-green-500/20 text-green-300',
  Rejected: 'bg-red-500/20 text-red-300',
}

function severityLabel(val) {
  return ['Low', 'Medium', 'High', 'Critical'][Math.round(val) - 1] || 'Unknown'
}

function HeatLayer({ points }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    const layer = L.heatLayer(
      points.map((p) => [p.latitude, p.longitude, p.weight]),
      { radius: 35, blur: 20, maxZoom: 17, max: 1.0 }
    ).addTo(map)
    return () => map.removeLayer(layer)
  }, [map, points])
  return null
}

function ClusterLayer({ points, onMarkerClick }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    const group = L.markerClusterGroup({
      maxClusterRadius: 60,
      iconCreateFunction(cluster) {
        const count = cluster.getChildCount()
        const size = count < 10 ? 36 : count < 50 ? 44 : 52
        return L.divIcon({
          html: `<div style="width:${size}px;height:${size}px;background:rgba(59,130,246,0.85);border:2px solid rgba(255,255,255,0.7);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:${size < 44 ? 12 : 14}px;backdrop-filter:blur(4px);">${count}</div>`,
          className: '',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        })
      },
    })
    points.forEach((point) => {
      const color = SEVERITY_COLORS[Math.round(point.avg_severity)] || '#94a3b8'
      const icon = L.divIcon({
        html: `<div style="width:28px;height:28px;background:${color};border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.5);cursor:pointer;"></div>`,
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      })
      const marker = L.marker([point.latitude, point.longitude], { icon })
      marker.on('click', () => onMarkerClick(point))
      group.addLayer(marker)
    })
    map.addLayer(group)
    return () => map.removeLayer(group)
  }, [map, points, onMarkerClick])
  return null
}

// Detail panel for a single complaint
function ComplaintDetailPanel({ complaint, onBack }) {
  const sev = complaint.severity?.toLowerCase() || 'low'
  const sevBadge = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' }

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors">
        ← Back to cluster
      </button>

      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <p className="text-white font-bold text-sm">{complaint.tracking_id}</p>
          <p className="text-gray-400 text-xs mt-0.5">{complaint.issue_type}</p>
        </div>
        <span className={sevBadge[sev]}>{complaint.severity}</span>
      </div>

      {complaint.image_url && (
        <div className="rounded-lg overflow-hidden border border-white/10">
          <img
            src={`http://localhost:8000/${complaint.image_url.replace(/\\/g, '/')}`}
            alt="Complaint photo"
            className="w-full h-32 object-cover"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        </div>
      )}

      <div>
        <p className="text-gray-400 text-xs mb-1">Description</p>
        <p className="text-gray-200 text-sm leading-snug">{complaint.description || '—'}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-white/5 rounded-lg p-2">
          <p className="text-gray-400">Status</p>
          <span className={`mt-0.5 inline-block px-1.5 py-0.5 rounded-full text-xs ${STATUS_PILL[complaint.status] || 'bg-gray-700 text-gray-300'}`}>
            {complaint.status}
          </span>
        </div>
        <div className="bg-white/5 rounded-lg p-2">
          <p className="text-gray-400">Priority</p>
          <p className="text-white font-medium">{complaint.priority_score ?? '—'}</p>
        </div>
        <div className="bg-white/5 rounded-lg p-2 col-span-2">
          <p className="text-gray-400">Department</p>
          <p className="text-white">{complaint.department || '—'}</p>
        </div>
        <div className="bg-white/5 rounded-lg p-2 col-span-2">
          <p className="text-gray-400">Address</p>
          <p className="text-white">{complaint.address || '—'}</p>
        </div>
      </div>

      {complaint.escalated && (
        <div className="bg-red-900/20 border border-red-500/30 rounded-lg px-3 py-2 text-xs text-red-400">
          ⚡ This complaint has been escalated
        </div>
      )}

      <p className="text-gray-500 text-xs">
        Reported: {complaint.created_at ? new Date(complaint.created_at).toLocaleDateString() : '—'}
      </p>
    </div>
  )
}

// Cluster overview panel (list of complaints)
function ClusterPanel({ cluster, clusterDetails, loadingDetails, onSelectComplaint, onClear }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-semibold text-sm">Issues in this area</h3>
        <button onClick={onClear} className="text-xs text-gray-400 hover:text-white">Clear ×</button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-white/5 rounded-lg p-2">
          <p className="text-gray-400">Count</p>
          <p className="text-white font-bold text-lg">{cluster.complaint_count}</p>
        </div>
        <div className="bg-white/5 rounded-lg p-2">
          <p className="text-gray-400">Priority</p>
          <p className="text-white font-bold text-lg">{cluster.priority_score?.toFixed(1)}</p>
        </div>
        <div className="bg-white/5 rounded-lg p-2">
          <p className="text-gray-400">Top Issue</p>
          <p className="text-white">{cluster.most_common_issue}</p>
        </div>
        <div className="bg-white/5 rounded-lg p-2">
          <p className="text-gray-400">Avg Severity</p>
          <p className="font-semibold" style={{ color: SEVERITY_COLORS[Math.round(cluster.avg_severity)] || '#94a3b8' }}>
            {severityLabel(cluster.avg_severity)}
          </p>
        </div>
      </div>

      {loadingDetails ? (
        <div className="flex items-center justify-center py-4">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : clusterDetails?.complaints?.length > 0 ? (
        <div>
          <p className="text-gray-400 text-xs mb-2">Click a complaint for full details:</p>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {clusterDetails.complaints.map((c) => (
              <button
                key={c.tracking_id}
                onClick={() => onSelectComplaint(c)}
                className="w-full text-left bg-white/5 hover:bg-white/10 border border-white/10 hover:border-blue-500/30 rounded-lg px-3 py-2 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white text-xs font-medium truncate">{c.tracking_id}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                    STATUS_PILL[c.status] || 'bg-gray-700 text-gray-300'
                  }`}>{c.status}</span>
                </div>
                <p className="text-gray-400 text-xs mt-0.5 truncate">{c.issue_type}</p>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function Heatmap() {
  const { isAuthenticated } = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [points, setPoints] = useState([])
  const [center, setCenter] = useState([28.7041, 77.1025])

  // Panel state
  const [selectedCluster, setSelectedCluster] = useState(null)       // aggregated point clicked
  const [clusterDetails, setClusterDetails] = useState(null)          // cluster API response
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [selectedComplaint, setSelectedComplaint] = useState(null)    // individual complaint

  useEffect(() => {
    publicService.getHeatmapData()
      .then((res) => {
        const data = res.data
        if (data.center) setCenter([data.center.lat, data.center.lng])
        setPoints(data.data || [])
      })
      .catch(() => setError('Failed to load heatmap data'))
      .finally(() => setLoading(false))
  }, [])

  const handleMarkerClick = useCallback(async (point) => {
    setSelectedCluster(point)
    setSelectedComplaint(null)
    setClusterDetails(null)
    setLoadingDetails(true)
    try {
      const res = await publicService.getClusterDetails(point.latitude, point.longitude)
      setClusterDetails(res.data)
    } catch {/* silent */} finally {
      setLoadingDetails(false)
    }
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl animate-bounce mb-4">🗺️</div>
          <p className="text-gray-400">Loading heatmap…</p>
        </div>
      </div>
    )
  }

  const MapSection = () => (
    <div className="flex-1 flex flex-col min-h-0">
      <MapContainer
        center={center}
        zoom={12}
        className="w-full rounded-xl border border-white/10 overflow-hidden flex-1"
        style={{ height: '100%', minHeight: '480px', background: '#1a1a2e' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {points.length > 0 && (
          <>
            <HeatLayer points={points} />
            <ClusterLayer points={points} onMarkerClick={handleMarkerClick} />
          </>
        )}
      </MapContainer>

      {/* Legend */}
      <div className="flex items-center gap-5 mt-3 px-1 text-sm text-gray-400 flex-wrap">
        <span className="font-medium text-gray-300">Severity:</span>
        {[
          { label: 'Low', color: '#22c55e' },
          { label: 'Medium', color: '#eab308' },
          { label: 'High', color: '#f97316' },
          { label: 'Critical', color: '#ef4444' },
        ].map(({ label, color }) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full border border-white/40" style={{ background: color }} />
            {label}
          </span>
        ))}
        <span className="text-gray-500 text-xs ml-auto">Click any marker to see issue details</span>
      </div>
    </div>
  )

  const DetailPanel = () => (
    <div className="w-full lg:w-72 xl:w-80 flex-shrink-0">
      <div className="card h-full min-h-[200px]">
        {selectedComplaint ? (
          <ComplaintDetailPanel
            complaint={selectedComplaint}
            onBack={() => setSelectedComplaint(null)}
          />
        ) : selectedCluster ? (
          <ClusterPanel
            cluster={selectedCluster}
            clusterDetails={clusterDetails}
            loadingDetails={loadingDetails}
            onSelectComplaint={setSelectedComplaint}
            onClear={() => { setSelectedCluster(null); setClusterDetails(null); }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="text-4xl mb-3">📍</div>
            <p className="text-gray-300 font-medium text-sm">Click a marker</p>
            <p className="text-gray-500 text-xs mt-1">to view issue details</p>
          </div>
        )}
      </div>
    </div>
  )

  const Content = () => (
    <div className="px-4 py-6 flex flex-col h-full">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-white">Civic Issues Heatmap</h1>
        <p className="text-gray-400 text-sm mt-0.5">Real-time visualization of infrastructure issues</p>
      </div>

      {error && (
        <div className="mb-4 bg-red-600/20 text-red-400 p-3 rounded-lg text-sm">{error}</div>
      )}

      <div className="flex flex-col lg:flex-row gap-5 flex-1 min-h-0">
        <MapSection />
        <DetailPanel />
      </div>
    </div>
  )

  if (isAuthenticated) {
    return (
      <PageLayout className="flex flex-col">
        <Content />
      </PageLayout>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <Navbar />
      <div className="flex-1 flex flex-col">
        <Content />
      </div>
    </div>
  )
}
