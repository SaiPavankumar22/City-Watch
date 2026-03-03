import React, { useState, useEffect, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix Leaflet's broken default icon paths when bundled with Vite
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
})

const customIcon = L.divIcon({
  html: `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="20" cy="20" r="18" fill="#ef4444" stroke="white" stroke-width="2"/>
    <circle cx="20" cy="20" r="8" fill="white"/>
  </svg>`,
  className: '',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
})

function ClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

function RecenterMap({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng])
  }, [lat, lng, map])
  return null
}

export default function MapPicker({ onLocationChange, initialLat, initialLng }) {
  const [latitude, setLatitude] = useState(initialLat || 28.7041)
  const [longitude, setLongitude] = useState(initialLng || 77.1025)
  const [recenter, setRecenter] = useState(false)

  const handleMapClick = useCallback(
    (lat, lng) => {
      setLatitude(lat)
      setLongitude(lng)
      onLocationChange(lat, lng)
    },
    [onLocationChange]
  )

  const handleLatChange = (val) => {
    const parsed = parseFloat(val)
    if (!isNaN(parsed)) {
      setLatitude(parsed)
      onLocationChange(parsed, longitude)
    }
  }

  const handleLngChange = (val) => {
    const parsed = parseFloat(val)
    if (!isNaN(parsed)) {
      setLongitude(parsed)
      onLocationChange(latitude, parsed)
    }
  }

  const getCurrentLocation = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((position) => {
      const lat = position.coords.latitude
      const lng = position.coords.longitude
      setLatitude(lat)
      setLongitude(lng)
      setRecenter((r) => !r)
      onLocationChange(lat, lng)
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input
          type="number"
          placeholder="Latitude"
          value={latitude}
          onChange={(e) => handleLatChange(e.target.value)}
          className="input-field flex-1"
          step="0.0001"
        />
        <input
          type="number"
          placeholder="Longitude"
          value={longitude}
          onChange={(e) => handleLngChange(e.target.value)}
          className="input-field flex-1"
          step="0.0001"
        />
        <button onClick={getCurrentLocation} type="button" className="btn-primary whitespace-nowrap">
          📍 Current
        </button>
      </div>

      <MapContainer
        center={[latitude, longitude]}
        zoom={13}
        className="w-full h-96 rounded-lg border border-slate-700 overflow-hidden"
        style={{ background: '#1a1a2e' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        <Marker position={[latitude, longitude]} icon={customIcon} />
        <ClickHandler onMapClick={handleMapClick} />
        {/* Recenter is a toggle so the effect re-fires when GPS fires */}
        <RecenterMap key={String(recenter)} lat={latitude} lng={longitude} />
      </MapContainer>

      <p className="text-sm text-slate-400">
        Click on the map to place your marker or use the current location button
      </p>
    </div>
  )
}
