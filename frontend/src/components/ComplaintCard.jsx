import React from 'react'

const severityColors = {
  Critical: 'badge-critical',
  High: 'badge-high',
  Medium: 'badge-medium',
  Low: 'badge-low'
}

const statusColors = {
  'Submitted': 'bg-slate-600',
  'Under Review': 'bg-blue-600',
  'Assigned': 'bg-indigo-600',
  'In Progress': 'bg-purple-600',
  'Resolved': 'bg-green-600',
  'Rejected': 'bg-red-600'
}

export default function ComplaintCard({ complaint, onClick }) {
  return (
    <div
      onClick={onClick}
      className="card cursor-pointer hover:bg-slate-700 transition group"
    >
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <div className="font-mono text-sm text-accent">{complaint.tracking_id}</div>
          <div className="font-semibold text-lg mt-1">{complaint.issue_type}</div>
        </div>
        <div className={`${severityColors[complaint.severity]}`}>
          {complaint.severity}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div>
          <div className="text-slate-400">Priority</div>
          <div className="font-semibold text-accent">{complaint.priority_score}/10</div>
        </div>
        <div>
          <div className="text-slate-400">Department</div>
          <div className="font-semibold text-slate-300">{complaint.department}</div>
        </div>
        <div>
          <div className="text-slate-400">Duplicates</div>
          <div className="font-semibold">{complaint.duplicate_count}</div>
        </div>
        <div>
          <div className="text-slate-400">Created</div>
          <div className="font-semibold text-slate-300">
            {new Date(complaint.created_at).toLocaleDateString()}
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <span className={`${statusColors[complaint.status]} px-3 py-1 rounded-full text-sm font-medium text-white`}>
          {complaint.status}
        </span>
        <div className="text-slate-400 group-hover:text-accent transition">→</div>
      </div>
    </div>
  )
}
