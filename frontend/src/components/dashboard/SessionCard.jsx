import { useNavigate } from 'react-router-dom';

export default function SessionCard({ session, onClose }) {
  const navigate = useNavigate();
  const isActive = session.status === 'active';
  const started = new Date(session.startedAt);
  const timeStr = started.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
  const dateStr = started.toLocaleDateString('uz-UZ');

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-4 py-3 flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isActive ? 'bg-green-400 animate-pulse' : 'bg-gray-300'}`} />
            <h3 className="text-sm font-semibold text-gray-900 truncate">{session.title}</h3>
          </div>
          <p className="text-xs text-gray-400 ml-4">
            {session.room && `${session.room} · `}{dateStr} {timeStr}
            {session.group && ` · ${session.group}`}
          </p>
        </div>
        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full flex-shrink-0 ml-2 ${
          isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'
        }`}>
          {isActive ? 'Faol' : 'Yopiq'}
        </span>
      </div>

      {isActive && (
        <div className="px-4 pb-3 flex gap-2 border-t border-gray-50 pt-3">
          <button
            onClick={() => navigate(`/session/${session._id}`)}
            className="flex-1 bg-primary text-white text-xs font-medium py-2 rounded-xl active:scale-95 transition-transform"
          >
            📊 Boshqarish
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-red-50 text-red-600 text-xs font-medium py-2 rounded-xl active:scale-95 transition-transform"
          >
            ✕ Yopish
          </button>
        </div>
      )}
    </div>
  );
}
