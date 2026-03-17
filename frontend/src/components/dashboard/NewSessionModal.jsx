import { useState } from 'react';
import api from '../../utils/api';

export default function NewSessionModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', subject: '', room: '', group: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!form.title.trim()) return setError('Dars nomi majburiy');
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/sessions', form);
      onCreated(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end">
      <div className="bg-white w-full rounded-t-3xl p-5 pb-8 animate-slide-up">
        <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-5" />
        <h2 className="text-base font-semibold text-gray-900 mb-4">Yangi sessiya</h2>

        <div className="space-y-3">
          {[
            { key: 'title', label: 'Dars nomi *', placeholder: 'Algoritm asoslari' },
            { key: 'subject', label: 'Fan', placeholder: 'Informatika' },
            { key: 'room', label: 'Xona', placeholder: '204-xona' },
            { key: 'group', label: 'Guruh', placeholder: 'CS-301' },
          ].map(({ key, label, placeholder }) => (
            <div key={key}>
              <label className="text-xs font-medium text-gray-500 mb-1 block">{label}</label>
              <input
                type="text"
                placeholder={placeholder}
                value={form[key]}
                onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
              />
            </div>
          ))}
        </div>

        {error && (
          <p className="text-red-500 text-sm mt-3 bg-red-50 px-3 py-2 rounded-xl">{error}</p>
        )}

        <div className="flex gap-3 mt-5">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 active:scale-95 transition-transform"
          >
            Bekor qilish
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="flex-1 py-3 rounded-xl bg-primary text-white text-sm font-medium active:scale-95 transition-transform disabled:opacity-50"
          >
            {loading ? 'Yaratilmoqda...' : 'Boshlash'}
          </button>
        </div>
      </div>
    </div>
  );
}
