import { useCallback, useEffect, useState } from 'react';
import { Repeat } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLive } from '../lib/live.js';
import { getDutyMeta } from '../utils/constants.js';
import { today } from '../utils/dates.js';

/** Swap requests: ask someone to take your duty. The admin can also move any duty directly. */
export default function SwapPanel() {
  const { user, room } = useAuth();
  const admin = user.role === 'admin';
  const [swaps, setSwaps] = useState({ incoming: [], outgoing: [] });
  const [options, setOptions] = useState([]);
  const [members, setMembers] = useState([]);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState('');
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => api.get('/swaps').then(setSwaps).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  useLive(load);

  const openForm = async () => {
    setOpen(true);
    setMsg('');
    const [w, m] = await Promise.all([api.get('/roster/week'), api.get('/members')]);
    setMembers(m);
    const roomDuties = room?.duties || [];
    const list = [];
    for (const d of w.days) {
      if (d.date < today()) continue;
      const seen = new Set();
      for (const x of d.duties) {
        if (x.type === 'rest' || x.status === 'done') continue;
        for (const u of x.userIds) {
          if (!admin && u._id !== user.id) continue;
          const key = `${d.date}|${x.type}|${u._id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const label = getDutyMeta(x.type, roomDuties).label;
          list.push({ key, dutyId: x._id, from: u._id, text: `${d.name} · ${label}${admin ? ` (${u.name})` : ''}` });
        }
      }
    }
    setOptions(list);
    setPick(list[0]?.key || '');
  };

  const send = () => {
    const o = options.find((x) => x.key === pick);
    if (!o || !to) return;
    const call = admin ? api.post(`/duties/${o.dutyId}/reassign`, { from: o.from, to }) : api.post('/swaps', { dutyId: o.dutyId, to });
    call.then(() => { setOpen(false); setTo(''); load(); }).catch((e) => setMsg(e.message));
  };

  const act = (fn) => fn().then(load).catch((e) => setMsg(e.message));

  return (
    <>
      {swaps.incoming.map((s) => (
        <div key={s.id} className="card">
          <b>{s.from.name} asks you to take {s.label}</b>
          <div className="muted small">{s.date}</div>
          <div className="row gap" style={{ marginTop: 8 }}>
            <button className="chip ok" onClick={() => act(() => api.patch(`/swaps/${s.id}/accept`))}>Accept</button>
            <button className="chip warn" onClick={() => act(() => api.patch(`/swaps/${s.id}/decline`))}>Decline</button>
          </div>
        </div>
      ))}
      {swaps.outgoing.map((s) => (
        <div key={s.id} className="card row between">
          <span className="small">Waiting for {s.to.name} to take {s.label} ({s.date})</span>
          <button className="chip warn" onClick={() => act(() => api.delete(`/swaps/${s.id}`))}>Cancel</button>
        </div>
      ))}

      {!open ? (
        <button className="ghost" onClick={openForm}><Repeat size={14} /> {admin ? 'Change a duty' : 'Swap my duty'}</button>
      ) : (
        <div className="card form">
          <b>{admin ? 'Change who does a duty' : 'Ask someone to take your duty'}</b>
          {options.length === 0 ? (
            <p className="muted small">No upcoming duties to swap.</p>
          ) : (
            <>
              <select value={pick} onChange={(e) => setPick(e.target.value)}>
                {options.map((o) => <option key={o.key} value={o.key}>{o.text}</option>)}
              </select>
              <select value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">Give it to…</option>
                {members
                  .filter((m) => !m.away && m.id !== options.find((x) => x.key === pick)?.from)
                  .map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <button className="cta" disabled={!to} onClick={send}>{admin ? 'Change now' : 'Send request'}</button>
            </>
          )}
          <button className="ghost" onClick={() => setOpen(false)}>Close</button>
          {msg && <p className="error">{msg}</p>}
        </div>
      )}
      {!open && msg && <p className="error">{msg}</p>}
    </>
  );
}
