import React, { useEffect, useState } from 'react';
import api from '../services/api';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function StaffMessaging() {
  const [tab, setTab] = useState('messages');
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [slots, setSlots] = useState([]);
  const [msgForm, setMsgForm] = useState({ recipient_id: '', subject: '', body: '' });
  const [slotForm, setSlotForm] = useState({ doctor_id: '', day_of_week: 'monday', start_time: '09:00', end_time: '17:00', slot_minutes: 30 });
  const [feedback, setFeedback] = useState('');

  const flash = (t) => { setFeedback(t); setTimeout(() => setFeedback(''), 3500); };

  const loadAll = async () => {
    const [mRes, uRes] = await Promise.all([
      api.get('/messages'),
      api.get('/users', { params: { per_page: 100 } }).catch(() => ({ data: [] })),
    ]);
    setMessages(Array.isArray(mRes.data) ? mRes.data : mRes.data?.data || []);
    setUsers(Array.isArray(uRes.data) ? uRes.data : uRes.data?.data || []);

    try {
      const sRes = await api.get('/doctor-availabilities');
      setSlots(Array.isArray(sRes.data) ? sRes.data : sRes.data?.data || []);
    } catch {
      setSlots([]);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const sendMessage = async (e) => {
    e.preventDefault();
    await api.post('/messages', { ...msgForm, recipient_id: Number(msgForm.recipient_id) });
    setMsgForm({ recipient_id: '', subject: '', body: '' });
    flash('Message sent.');
    loadAll();
  };

  const addSlot = async (e) => {
    e.preventDefault();
    await api.post('/doctor-availabilities', {
      ...slotForm,
      doctor_id: slotForm.doctor_id ? Number(slotForm.doctor_id) : undefined,
      slot_minutes: Number(slotForm.slot_minutes || 30),
    });
    flash('Doctor schedule slot added.');
    loadAll();
  };

  const removeSlot = async (id) => {
    await api.delete(`/doctor-availabilities/${id}`);
    loadAll();
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-chat-left-text me-2 text-primary" />Staff Messaging &amp; Doctor Schedules</h4>
          <p className="text-muted small mb-0">Internal clinic staff inbox and weekly doctor availability slots</p>
        </div>
      </div>

      {feedback && <div className="alert alert-success py-2 small">{feedback}</div>}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button className={`nav-link ${tab === 'messages' ? 'active' : ''}`} onClick={() => setTab('messages')}>
            Internal Messages ({messages.length})
          </button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${tab === 'schedules' ? 'active' : ''}`} onClick={() => setTab('schedules')}>
            Doctor Availability ({slots.length})
          </button>
        </li>
      </ul>

      {tab === 'messages' ? (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <form className="card border-0 shadow-sm" onSubmit={sendMessage}>
              <div className="card-header bg-white fw-bold small">Compose Message</div>
              <div className="card-body d-flex flex-column gap-2">
                <select required className="form-select form-select-sm" value={msgForm.recipient_id} onChange={(e) => setMsgForm({ ...msgForm, recipient_id: e.target.value })}>
                  <option value="">Select staff recipient...</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
                </select>
                <input required className="form-control form-control-sm" placeholder="Subject" value={msgForm.subject} onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })} />
                <textarea required rows={4} className="form-control form-control-sm" placeholder="Write message..." value={msgForm.body} onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Send Message</button>
              </div>
            </form>
          </div>
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="list-group list-group-flush">
                {messages.length === 0 && <div className="p-4 text-center text-muted small">No messages yet.</div>}
                {messages.map((m) => (
                  <div className="list-group-item" key={m.id}>
                    <div className="d-flex justify-content-between align-items-center">
                      <strong className="small">{m.subject}</strong>
                      <span className="small text-muted">{m.created_at ? new Date(m.created_at).toLocaleString() : ''}</span>
                    </div>
                    <div className="small text-muted mb-1">From: {m.sender?.name} → To: {m.recipient?.name}</div>
                    <div className="small">{m.body}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <form className="card border-0 shadow-sm" onSubmit={addSlot}>
              <div className="card-header bg-white fw-bold small">Add Weekly Slot</div>
              <div className="card-body d-flex flex-column gap-2">
                <select className="form-select form-select-sm" value={slotForm.doctor_id} onChange={(e) => setSlotForm({ ...slotForm, doctor_id: e.target.value })}>
                  <option value="">Current User / Select Doctor</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
                <select className="form-select form-select-sm text-capitalize" value={slotForm.day_of_week} onChange={(e) => setSlotForm({ ...slotForm, day_of_week: e.target.value })}>
                  {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <div className="row g-2">
                  <div className="col-6"><input type="time" required className="form-control form-control-sm" value={slotForm.start_time} onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })} /></div>
                  <div className="col-6"><input type="time" required className="form-control form-control-sm" value={slotForm.end_time} onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })} /></div>
                </div>
                <input type="number" min="5" max="120" className="form-control form-control-sm" placeholder="Slot duration (mins)" value={slotForm.slot_minutes} onChange={(e) => setSlotForm({ ...slotForm, slot_minutes: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Add Schedule Slot</button>
              </div>
            </form>
          </div>
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light"><tr><th>Doctor</th><th>Day</th><th>Hours</th><th>Slot</th><th className="text-end">Action</th></tr></thead>
                  <tbody>
                    {slots.length === 0 && <tr><td colSpan={5} className="text-center text-muted py-4">No doctor availability slots configured yet.</td></tr>}
                    {slots.map((s) => (
                      <tr key={s.id}>
                        <td className="fw-semibold">{s.doctor?.name}</td>
                        <td className="text-capitalize">{s.day_of_week}</td>
                        <td className="small">{s.start_time} – {s.end_time}</td>
                        <td className="small">{s.slot_minutes} min</td>
                        <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => removeSlot(s.id)}><i className="bi bi-trash" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
