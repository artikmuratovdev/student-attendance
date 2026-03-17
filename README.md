# 🎓 Student Attendance

Talabalarni real-time QR va OTP orqali ro'yxatdan o'tkazish uchun to'liq platforma.

## 📁 Loyiha strukturasi

```
student-attendance/
├── backend/          # Node.js + Express + MongoDB API
├── bot/              # Telegraf.js Telegram bot
├── frontend/         # React + Vite + Tailwind WebApp
├── .env.example      # Muhit o'zgaruvchilari namunasi
└── package.json      # Monorepo root
```

## ⚡ Tez boshlash

### 1. Reponi klonlash
```bash
git clone https://github.com/sizning-username/student-attendance.git
cd student-attendance
```

### 2. Muhit o'zgaruvchilarini sozlash
```bash
cp .env.example .env
# .env faylini o'z ma'lumotlaringiz bilan to'ldiring
```

### 3. Barcha paketlarni o'rnatish
```bash
npm run install:all
```

### 4. Ishga tushirish (development)
```bash
npm run dev
```

Bu buyruq bir vaqtda backend, bot va frontendni ishga tushiradi.

---

## 🔧 Muhit o'zgaruvchilari

`.env` faylida quyidagilarni to'ldiring:

| Kalit | Tavsif |
|-------|--------|
| `MONGODB_URI` | MongoDB Atlas ulanish URL |
| `JWT_SECRET` | JWT token uchun maxfiy kalit |
| `REDIS_URL` | Redis ulanish URL (OTP cache) |
| `BOT_TOKEN` | [@BotFather](https://t.me/BotFather) dan olingan token |
| `WEBAPP_URL` | Frontend deploy qilingan URL (Vercel/Netlify) |
| `VITE_API_URL` | Backend API URL |

---

## 🚀 Deploy qilish

### Backend — Railway yoki Render
```bash
cd backend
npm start
```

### Frontend — Vercel
```bash
cd frontend
npm run build
# dist/ papkasini Vercel'ga yuklang
```

### Bot — Railway yoki VPS
```bash
cd bot
npm start
```

---

## 📡 API Endpointlar

### Auth
| Method | URL | Tavsif |
|--------|-----|--------|
| POST | `/api/auth/telegram` | Telegram orqali login |
| POST | `/api/auth/register` | Ro'yxatdan o'tish |
| POST | `/api/auth/login` | Kirish |
| GET  | `/api/auth/me` | Joriy foydalanuvchi |

### Sessiyalar
| Method | URL | Tavsif |
|--------|-----|--------|
| POST | `/api/sessions` | Yangi sessiya yaratish |
| GET  | `/api/sessions/mine` | O'z sessiyalarim |
| PATCH | `/api/sessions/:id/refresh-otp` | OTP yangilash |
| PATCH | `/api/sessions/:id/close` | Sessiyani yopish |
| GET  | `/api/sessions/:id/stats` | Sessiya statistikasi |

### Davomiylik
| Method | URL | Tavsif |
|--------|-----|--------|
| POST | `/api/attendance/mark` | Davomiylik belgilash |
| GET  | `/api/attendance/mine` | Mening davomiyligim |

---

## 🤖 Bot buyruqlari

| Buyruq | Tavsif |
|--------|--------|
| `/start` | Botni ishga tushirish |
| `📋 Yangi sessiya` | Yangi dars boshlash (o'qituvchi) |
| `✅ Davomiylik` | Davomiylikni belgilash (talaba) |
| `📊 Mening davomiyligim` | Davomiylik tarixi |

---

## 🛠 Texnologiyalar

- **Backend**: Node.js, Express.js, MongoDB, Mongoose, Redis, JWT
- **Bot**: Telegraf.js v4
- **Frontend**: React 18, Vite, Tailwind CSS, qrcode.react
- **Deploy**: Railway / Vercel / Render

---

## 📄 Litsenziya

MIT © 2026 Dalerbek Artikmuratov
