import { useState, useEffect } from 'react';
import api from '../utils/api';
import NewSessionModal from '../components/dashboard/NewSessionModal';
import SessionCard from '../components/dashboard/SessionCard';

export default function TeacherDashboard() {
  const [sessions, setSessions] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchSessions = async () => {
    try {
      const { data } = await api.get('/sessions/mine');
      setSessions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSessions(); }, []);

  const handleCreated = (session) => {
    setSessions(prev => [session, ...prev]);
    setShowModal(false);
  };

  const handleClose = async (id) => {
    try {
      await api.patch(`/sessions/${id}/close`);
      setSessions(prev => prev.map(s => s._id === id ? { ...s, status: 'closed' } : s));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-dvh bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold text-gray-900">Mening darslarim</h1>
            <p className="text-xs text-gray-400 mt-0.5">{sessions.filter(s => s.status === 'active').length} faol sessiya</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="bg-primary text-white text-sm font-medium px-4 py-2 rounded-xl active:scale-95 transition-transform"
          >
            + Yangi dars
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pt-4 space-y-3">
        {loading ? (
          Array(3).fill(0).map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
          ))
        ) : sessions.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-3">📋</div>
            <p className="text-gray-500 text-sm">Hali sessiya yo'q</p>
            <p className="text-gray-400 text-xs mt-1">Yangi dars boshlash uchun tugmani bosing</p>
          </div>
        ) : (
          sessions.map(session => (
            <SessionCard
              key={session._id}
              session={session}
              onClose={() => handleClose(session._id)}
            />
          ))
        )}
      </div>

      {showModal && (
        <NewSessionModal
          onClose={() => setShowModal(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
