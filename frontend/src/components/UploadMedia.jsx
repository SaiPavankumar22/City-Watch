import React, { useState } from 'react'

export default function UploadMedia({ onFileChange, type = 'image' }) {
  const [preview, setPreview] = useState(null)
  const [fileName, setFileName] = useState('')

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setFileName(file.name)
      
      // Validate file size (10MB)
      if (file.size > 10 * 1024 * 1024) {
        alert('File size must be less than 10MB')
        return
      }

      // Validate file type
      const validImageTypes = ['image/jpeg', 'image/png', 'image/webp']
      const validVideoTypes = ['video/mp4', 'video/quicktime']

      if (type === 'image' && !validImageTypes.includes(file.type)) {
        alert('Please upload a valid image (JPEG, PNG, WebP)')
        return
      }

      if (type === 'video' && !validVideoTypes.includes(file.type)) {
        alert('Please upload a valid video (MP4, MOV)')
        return
      }

      onFileChange(file)

      // Create preview
      const reader = new FileReader()
      reader.onload = (event) => {
        setPreview(event.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <div className="border-2 border-dashed border-slate-600 rounded-lg p-8 text-center cursor-pointer hover:border-accent transition">
          <input
            type="file"
            accept={type === 'image' ? 'image/*' : 'video/*'}
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="space-y-2">
            <div className="text-4xl">{type === 'image' ? '📸' : '🎥'}</div>
            <div className="font-medium">
              {fileName || `Click to upload ${type}`}
            </div>
            <div className="text-sm text-slate-400">
              or drag and drop
            </div>
          </div>
        </div>
      </label>

      {preview && (
        <div className="space-y-2">
          <p className="text-sm text-slate-400">Preview:</p>
          {type === 'image' ? (
            <img
              src={preview}
              alt="Preview"
              className="w-full h-48 object-cover rounded-lg"
            />
          ) : (
            <video
              src={preview}
              controls
              className="w-full h-48 object-cover rounded-lg"
            />
          )}
        </div>
      )}
    </div>
  )
}
