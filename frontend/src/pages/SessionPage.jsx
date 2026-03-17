import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useOTP } from '../hooks/useOTP';
import api from '../utils/api';

export default function SessionPage({ sessionId: propSessionId }) {
  const { id: paramId } = useParams();
  const sessionId = propSessionId || paramId;

  const [session, setSession] = useState(null);
  const [attendances, setAttendances] = useState([]);
  const { otp, qrPayload, countdown, refresh } = useOTP(sessionId);

  const fetchStats = useCallback(async () => {
    try {
      const { data } = await api.get(`/sessions/${sessionId}/stats`);
      setSession(data.session);
      setAttendances(data.attendances);
    } catch (err) {
      console.error(err);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 5000); // Har 5 soniyada yangilash
    return () => clearInterval(interval);
  }, [fetchStats]);

  const timerColor = countdown > 10 ? '#1D9E75' : countdown > 5 ? '#F59E0B' : '#EF4444';
  const timerPct = (countdown / 30) * 100;

  if (!session) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gray-50 pb-8">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-sm font-semibold text-gray-900 truncate max-w-[200px]">{session.title}</h1>
            <p className="text-xs text-gray-400">{session.room || ''}</p>
          </div>
          <span className="flex items-center gap-1.5 text-xs font-medium text-green-700 bg-green-50 px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            Jonli
          </span>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {/* QR Code */}
        <div className="bg-white rounded-2xl p-6 flex flex-col items-center shadow-sm border border-gray-100">
          <div className="p-3 bg-gray-50 rounded-xl mb-4">
            <QRCodeSVG
              value={qrPayload || JSON.stringify({ sessionId, otp })}
              size={180}
              fgColor="#111827"
              level="M"
            />
          </div>

          {/* OTP */}
          <p className="text-xs text-gray-400 mb-1">Bir martalik kod</p>
          <p className="text-3xl font-mono font-semibold tracking-[0.3em] text-gray-900">
            {otp ? `${otp.slice(0,3)} ${otp.slice(3)}` : '— — —'}
          </p>

          {/* Timer bar */}
          <div className="w-full mt-4">
            <div className="flex justify-between text-xs text-gray-400 mb-1.5">
              <span>{countdown}s da yangilanadi</span>
              <button onClick={refresh} className="text-primary font-medium">Yangilash</button>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{ width: `${timerPct}%`, backgroundColor: timerColor }}
              />
            </div>
          </div>
        </div>

        {/* Attendance list */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Qatnashchilar</h2>
            <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {attendances.length}
            </span>
          </div>

          {attendances.length === 0 ? (
            <div className="py-10 text-center text-gray-400 text-sm">
              Hali hech kim ro'yxatdan o'tmagan
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {attendances.map((a) => {
                const t = new Date(a.markedAt);
                const time = t.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                return (
                  <li key={a._id} className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
                        {a.student?.firstName?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {a.student?.firstName} {a.student?.lastName}
                        </p>
                        <p className="text-xs text-gray-400">{a.student?.studentId || 'ID yo\'q'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400">{time}</p>
                      <span className="text-[10px] font-medium text-gray-400 uppercase">
                        {a.method === 'qr' ? '📷 QR' : '🔢 OTP'}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
