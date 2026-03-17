const axios = require('axios');

const BASE_URL = process.env.VITE_API_URL || 'http://localhost:3000/api';
const client = axios.create({ baseURL: BASE_URL });
const auth = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

module.exports = {
  telegramAuth: (data) =>
    client.post('/auth/telegram', data).then(r => r.data),

  setRole: (token, role, teacherCode = '') =>
    client.patch('/auth/set-role', { role, teacherCode }, auth(token)).then(r => r.data),

  // Superuser metodlari
  addTeacher: (token, data) =>
    client.post('/auth/teachers', data, auth(token)).then(r => r.data),

  removeTeacher: (token, userId) =>
    client.delete(`/auth/teachers/${userId}`, auth(token)).then(r => r.data),

  listTeachers: (token) =>
    client.get('/auth/teachers', auth(token)).then(r => r.data),

  createSession: (token, data) =>
    client.post('/sessions', data, auth(token)).then(r => r.data),

  closeSession: (token, id) =>
    client.patch(`/sessions/${id}/close`, {}, auth(token)).then(r => r.data),

  getMySessions: (token) =>
    client.get('/sessions/mine', auth(token)).then(r => r.data),

  getMyAttendance: (token) =>
    client.get('/attendance/mine', auth(token)).then(r => r.data),

  getSessionStats: (token, id) =>
    client.get(`/sessions/${id}/stats`, auth(token)).then(r => r.data),
};