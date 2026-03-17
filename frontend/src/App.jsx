import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import TeacherDashboard from './pages/TeacherDashboard';
import StudentPage from './pages/StudentPage';
import SessionPage from './pages/SessionPage';
import { useTelegram } from './hooks/useTelegram';
import api from './utils/api';

export default function App() {
  const { tg, user } = useTelegram();
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState(null);

  // URL parametrlarini bir marta o'qiymiz
  const params = new URLSearchParams(window.location.search);
  const urlToken   = params.get('token');
  const mode       = params.get('mode');
  const sessionId  = params.get('sessionId');

  useEffect(() => {
    const init = async () => {
      // 1. Agar URL da token kelgan bo'lsa — uni ishlatamiz (bot dan keladi)
      if (urlToken) {
        localStorage.setItem('token', urlToken);
      }

      // 2. Telegram foydalanuvchi ma'lumotlari bilan autentifikatsiya
      const tgUser = user || tg?.initDataUnsafe?.user;
      if (tgUser) {
        try {
          const { data } = await api.post('/auth/telegram', {
            telegramId: String(tgUser.id),
            firstName:  tgUser.first_name,
            lastName:   tgUser.last_name  || '',
            username:   tgUser.username   || '',
          });
          localStorage.setItem('token', data.token);
          localStorage.setItem('role',  data.user.role);
          setRole(data.user.role);
        } catch (err) {
          console.error('Auth error:', err);
        }
      } else {
        // Dev rejimi — localStorage dan o'qiymiz
        setRole(localStorage.getItem('role') || 'student');
      }

      setReady(true);
    };

    init();
  }, [tg, user, urlToken]);

  // Telegram UI sozlamalari
  useEffect(() => {
    if (!tg) return;
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#ffffff');
    tg.setBackgroundColor('#f9fafb');
  }, [tg]);

  if (!ready) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-400">Yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  // URL parametrlariga qarab sahifani tanlash
  if (mode === 'student') return <StudentPage sessionId={sessionId} />;
  if (sessionId && !mode)  return <SessionPage sessionId={sessionId} />;

  return (
    <Routes>
      <Route
        path="/"
        element={role === 'teacher' ? <TeacherDashboard /> : <StudentPage />}
      />
      <Route path="/session/:id" element={<SessionPage />} />
      <Route path="/student"     element={<StudentPage />} />
      <Route path="*"            element={<Navigate to="/" />} />
    </Routes>
  );
}
