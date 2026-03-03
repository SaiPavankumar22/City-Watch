const STATUS_COLORS = {
  Submitted: 'bg-blue-500',
  'Under Review': 'bg-yellow-500',
  Assigned: 'bg-purple-500',
  'In Progress': 'bg-orange-500',
  Completed: 'bg-teal-500',
  Resolved: 'bg-green-500',
  Rejected: 'bg-red-500',
};

const Timeline = ({ entries = [] }) => {
  if (!entries.length) {
    return <p className="text-gray-500 text-sm">No timeline entries yet.</p>;
  }

  return (
    <div className="relative pl-6">
      {/* vertical line */}
      <div className="absolute left-2 top-2 bottom-2 w-0.5 bg-white/10" />

      {entries.map((entry, i) => (
        <div key={i} className="relative mb-5 last:mb-0">
          {/* dot */}
          <span
            className={`absolute -left-4 top-1.5 w-3 h-3 rounded-full border-2 border-gray-900 ${
              STATUS_COLORS[entry.status] || 'bg-gray-500'
            }`}
          />

          <div className="bg-white/5 border border-white/10 rounded-lg px-4 py-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full text-white ${
                  STATUS_COLORS[entry.status] || 'bg-gray-500'
                }`}
              >
                {entry.status}
              </span>
              <span className="text-xs text-gray-400">
                {new Date(entry.timestamp).toLocaleString()}
              </span>
            </div>
            {entry.note && (
              <p className="text-sm text-gray-300 mt-1.5">{entry.note}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">
              By: {entry.updated_by === 'System' ? '🤖 System' : `User ${entry.updated_by}`}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Timeline;
