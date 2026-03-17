import { useState, useRef, useEffect, useCallback } from 'react';
import api from '../utils/api';

// jsQR CDN dan dinamik yuklanadi
let jsQR = null;
const loadJsQR = () =>
  new Promise((resolve) => {
    if (jsQR) return resolve(jsQR);
    if (window.jsQR) { jsQR = window.jsQR; return resolve(jsQR); }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
    script.onload = () => { jsQR = window.jsQR; resolve(jsQR); };
    document.head.appendChild(script);
  });

export default function StudentPage({ sessionId: propSessionId }) {
  const [tab, setTab]           = useState('qr');
  const [digits, setDigits]     = useState(['','','','','','']);
  const [manualSessionId, setManualSessionId] = useState(propSessionId || '');
  const [status, setStatus]     = useState(null);   // 'success' | 'error' | 'scanning'
  const [message, setMessage]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [camError, setCamError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [facingMode, setFacingMode] = useState('environment'); // orqa kamera

  const videoRef    = useRef(null);
  const canvasRef   = useRef(null);
  const streamRef   = useRef(null);
  const rafRef      = useRef(null);
  const inputRefs   = useRef([]);
  const scannedRef  = useRef(false); // bir marta scan

  // ── Kamerani yoqish ──────────────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    setCamError('');
    scannedRef.current = false;
    try {
      await loadJsQR();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
      scan();
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setCamError('Kameraga ruxsat berilmagan. Brauzer sozlamalaridan ruxsat bering.');
      } else if (err.name === 'NotFoundError') {
        setCamError('Kamera topilmadi.');
      } else {
        setCamError('Kamera ochilmadi: ' + err.message);
      }
    }
  }, [facingMode]);

  // ── Kamerani o'chirish ───────────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  // ── QR skanerlash loop ────────────────────────────────────────────────────
  const scan = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || scannedRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width  = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      const code = window.jsQR?.(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });

      if (code?.data) {
        scannedRef.current = true;
        handleQRResult(code.data);
        return;
      }
    }
    rafRef.current = requestAnimationFrame(scan);
  }, []);

  // ── QR natijasini qayta ishlash ───────────────────────────────────────────
  const handleQRResult = async (rawData) => {
    stopCamera();
    setLoading(true);
    setStatus(null);

    try {
      let payload;
      try {
        payload = JSON.parse(rawData);
      } catch {
        setStatus('error');
        setMessage('QR kod formati noto\'g\'ri');
        setLoading(false);
        return;
      }

      const { otp, token, sessionId: qrSessionId } = payload;
      if (!otp || !qrSessionId) {
        setStatus('error');
        setMessage('QR kodda sessiya ma\'lumotlari yo\'q');
        setLoading(false);
        return;
      }

      const { data } = await api.post('/attendance/mark', {
        sessionId: qrSessionId,
        otp,
        token,
        method: 'qr',
      });

      setStatus('success');
      setMessage(data.message || '✅ Davomiylik belgilandi!');
    } catch (err) {
      setStatus('error');
      setMessage(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  // ── Tab o'zgarganda kamerani to'xtatish ──────────────────────────────────
  useEffect(() => {
    if (tab !== 'qr') stopCamera();
    return () => stopCamera();
  }, [tab, stopCamera]);

  // ── OTP submit ────────────────────────────────────────────────────────────
  const submitOTP = async () => {
    const otp = digits.join('');
    if (otp.length < 6) return setMessage('6 xonali kodni to\'liq kiriting');
    const sid = manualSessionId || propSessionId;
    if (!sid) return setMessage('Sessiya ID kiriting');

    setLoading(true);
    setStatus(null);
    try {
      const { data } = await api.post('/attendance/mark', {
        sessionId: sid,
        otp,
        method: 'otp',
      });
      setStatus('success');
      setMessage(data.message || '✅ Davomiylik belgilandi!');
      setDigits(['','','','','','']);
    } catch (err) {
      setStatus('error');
      setMessage(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (idx, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits];
    next[idx] = val;
    setDigits(next);
    if (val && idx < 5) inputRefs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0)
      inputRefs.current[idx - 1]?.focus();
  };

  const retry = () => {
    setStatus(null);
    setMessage('');
    scannedRef.current = false;
    if (tab === 'qr') startCamera();
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-dvh bg-gray-50 pb-8">

      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 py-4 sticky top-0 z-10">
        <h1 className="text-base font-semibold text-gray-900">Davomiylik</h1>
        <p className="text-xs text-gray-400 mt-0.5">QR yoki OTP orqali ro'yxatdan o'ting</p>
      </div>

      <div className="px-4 pt-4">

        {/* Tabs */}
        <div className="flex bg-gray-100 rounded-xl p-1 mb-4">
          {[
            { id: 'qr',  label: '📷 QR Skanerlash' },
            { id: 'otp', label: '🔢 OTP Kiritish'  },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setStatus(null); setMessage(''); }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── QR tab ── */}
        {tab === 'qr' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">

            {/* Success / Error overlay */}
            {status && (
              <div className={`p-5 text-center ${
                status === 'success' ? 'bg-green-50' : 'bg-red-50'
              }`}>
                <div className="text-5xl mb-3">{status === 'success' ? '✅' : '❌'}</div>
                <p className={`font-semibold text-base mb-1 ${
                  status === 'success' ? 'text-green-700' : 'text-red-600'
                }`}>
                  {status === 'success' ? 'Muvaffaqiyatli!' : 'Xatolik'}
                </p>
                <p className={`text-sm mb-4 ${
                  status === 'success' ? 'text-green-600' : 'text-red-500'
                }`}>{message}</p>
                {status === 'error' && (
                  <button
                    onClick={retry}
                    className="bg-red-100 text-red-700 text-sm font-medium px-5 py-2 rounded-xl"
                  >
                    Qayta urinish
                  </button>
                )}
              </div>
            )}

            {/* Loading */}
            {loading && !status && (
              <div className="p-10 flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-gray-400">Tekshirilmoqda...</p>
              </div>
            )}

            {/* Camera area */}
            {!status && !loading && (
              <>
                <div className="relative bg-black" style={{ aspectRatio: '1' }}>

                  {/* Video stream */}
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    playsInline
                    muted
                    style={{ display: scanning ? 'block' : 'none' }}
                  />

                  {/* Hidden canvas for QR decoding */}
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Viewfinder overlay */}
                  {scanning && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      {/* Corner brackets */}
                      <div className="relative w-56 h-56">
                        <div className="absolute top-0 left-0 w-10 h-10 border-t-[3px] border-l-[3px] border-primary rounded-tl-lg" />
                        <div className="absolute top-0 right-0 w-10 h-10 border-t-[3px] border-r-[3px] border-primary rounded-tr-lg" />
                        <div className="absolute bottom-0 left-0 w-10 h-10 border-b-[3px] border-l-[3px] border-primary rounded-bl-lg" />
                        <div className="absolute bottom-0 right-0 w-10 h-10 border-b-[3px] border-r-[3px] border-primary rounded-br-lg" />
                        {/* Scan line animation */}
                        <div className="absolute left-2 right-2 h-0.5 bg-primary/80 rounded animate-scan-line" />
                      </div>
                    </div>
                  )}

                  {/* Camera flip button */}
                  {scanning && (
                    <button
                      onClick={() => {
                        stopCamera();
                        setFacingMode(f => f === 'environment' ? 'user' : 'environment');
                        setTimeout(startCamera, 300);
                      }}
                      className="absolute top-3 right-3 bg-black/50 text-white rounded-full w-9 h-9 flex items-center justify-center text-lg"
                    >
                      🔄
                    </button>
                  )}

                  {/* Placeholder when camera is off */}
                  {!scanning && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900 gap-3">
                      <div className="text-6xl opacity-20">📷</div>
                      <p className="text-white/50 text-sm">Kamera o'chirilgan</p>
                    </div>
                  )}
                </div>

                {/* Camera error */}
                {camError && (
                  <div className="mx-4 mt-3 p-3 bg-red-50 rounded-xl text-sm text-red-600">
                    {camError}
                  </div>
                )}

                {/* Controls */}
                <div className="p-4 flex gap-3">
                  {!scanning ? (
                    <button
                      onClick={startCamera}
                      className="flex-1 bg-primary text-white font-medium py-3 rounded-xl text-sm active:scale-95 transition-transform"
                    >
                      📷 Kamerani yoqish
                    </button>
                  ) : (
                    <button
                      onClick={stopCamera}
                      className="flex-1 bg-gray-100 text-gray-700 font-medium py-3 rounded-xl text-sm active:scale-95 transition-transform"
                    >
                      ⏹ Kamerani o'chirish
                    </button>
                  )}
                </div>

                {scanning && (
                  <p className="text-center text-xs text-gray-400 pb-4">
                    O'qituvchi ko'rsatayotgan QR kodni skanerlang
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* ── OTP tab ── */}
        {tab === 'otp' && (
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">

            {/* Sessiya ID (agar propdan kelmagan bo'lsa) */}
            {!propSessionId && (
              <>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">
                  Sessiya ID
                </label>
                <input
                  type="text"
                  placeholder="Sessiya ID ni kiriting"
                  value={manualSessionId}
                  onChange={e => setManualSessionId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm mb-4 outline-none focus:border-primary transition-colors"
                />
              </>
            )}

            <label className="text-xs font-medium text-gray-500 mb-3 block">
              6 xonali kod
            </label>
            <div className="flex gap-2 justify-center mb-5">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={el => inputRefs.current[i] = el}
                  className="otp-digit"
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  onChange={e => handleDigit(i, e.target.value)}
                  onKeyDown={e => handleKeyDown(i, e)}
                />
              ))}
            </div>

            {message && (
              <div className={`text-center text-sm py-2.5 rounded-xl mb-4 font-medium ${
                status === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
              }`}>
                {message}
              </div>
            )}

            <button
              onClick={submitOTP}
              disabled={loading}
              className="w-full bg-primary text-white font-medium py-3 rounded-xl text-sm active:scale-95 transition-transform disabled:opacity-50"
            >
              {loading ? 'Tekshirilmoqda...' : 'Davomiylikni tasdiqlash'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
