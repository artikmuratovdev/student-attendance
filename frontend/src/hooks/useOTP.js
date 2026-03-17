import { useState, useEffect, useCallback } from 'react';
import api from '../utils/api';

export const useOTP = (sessionId) => {
  const [otp, setOtp] = useState('');
  const [qrPayload, setQrPayload] = useState('');
  const [countdown, setCountdown] = useState(30);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const { data } = await api.patch(`/sessions/${sessionId}/refresh-otp`);
      setOtp(data.otp);
      setQrPayload(data.qrPayload);
      setCountdown(30);
    } catch (err) {
      console.error('OTP yangilashda xato:', err);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  // Countdown timer
  useEffect(() => {
    if (!sessionId) return;
    const tick = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          refresh();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [sessionId, refresh]);

  return { otp, qrPayload, countdown, loading, refresh };
};
