import { useCallback, useEffect, useState } from 'react';
import { PiggyBank, Check, Bell } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLive } from '../lib/live.js';

const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Monthly room fund: everyone adds a fixed amount, fund expenses are taken out of it. */
export default function FundCard({ onPay }) {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  const [f, setF] = useState(null);
  const [amt, setAmt] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => api.get('/fund').then(setF).catch((e) => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useLive(load);
  if (!f) return null;

  const run = (p, ok) => p.then((r) => { setMsg(ok ? ok(r) : ''); load(); }).catch((e) => setMsg(e.message));
  const canCollect = f.collector.id === user.id; // only the collector marks payments
  const expected = f.target * f.members.length;

  return (
    <>
      <div className="hero">
        <span className="hero-sub"><PiggyBank size={14} /> ROOM FUND</span>
        <h2 style={f.balance < 0 ? { color: '#FCA5A5' } : {}}>{inr(f.balance)}</h2>
        <div className="row gap small"><span>Collected {inr(f.collected)} of {inr(expected)}</span><span>·</span><span>Spent {inr(f.spentThisMonth)}</span></div>
      </div>
      {f.balance < 0 && <p className="error">The fund is short by {inr(-f.balance)}. Collect more.</p>}

      <div className="card list">
        <div className="row between"><b>This month: {inr(f.target)} each</b>
          {canCollect && <button className="chip warn" onClick={() => run(api.post('/fund/remind'), (r) => `Reminded ${r.reminded} member${r.reminded === 1 ? '' : 's'}`)}><Bell size={12} />Remind</button>}</div>
        <p className="muted small">Give the money to <b>{f.collector.id === user.id ? 'you' : f.collector.name}</b>.</p>
        {canCollect && f.waiting.length > 0 && (
          <div className="card" style={{ background: 'var(--bg)' }}>
            <b>Verify payments</b>
            {f.waiting.map((w) => (
              <div key={w.id} className="item">
                <span className="small">{w.name} says they paid {inr(w.amount)}</span>
                <div className="row gap" style={{ marginTop: 6 }}>
                  <button className="chip ok" onClick={() => run(api.patch(`/fund/contributions/${w.id}/confirm`))}>Received</button>
                  <button className="chip warn" onClick={() => run(api.patch(`/fund/contributions/${w.id}/reject`))}>Not received</button>
                </div>
              </div>
            ))}
          </div>
        )}
        {f.members.map((m) => (
          <div key={m.userId} className="row between item">
            <span>{m.name}</span>
            {m.due === 0
              ? <span className="row gap">
                  <span className="chip ok"><Check size={12} />Paid {inr(m.paid)}</span>
                  {canCollect && m.lastId && <button className="chip warn" onClick={() => window.confirm(`Undo ${m.name}'s payment of ${inr(m.paid)}?`) && run(api.delete(`/fund/contributions/${m.lastId}`))}>Undo</button>}
                </span>
              : m.userId === user.id && m.pending > 0
                ? <span className="chip warn">Waiting for {f.collector.name} to confirm</span>
              : m.userId === user.id && f.collector.id !== user.id
                ? <button className="chip ok" onClick={() => onPay({ userId: f.collector.id, name: f.collector.name, upiId: f.collector.upiId, amount: m.due, fund: true })}>Pay {inr(m.due)} to {f.collector.name}</button>
              : canCollect
                ? <button className="chip warn" onClick={() => window.confirm(`Mark ${inr(m.due)} received from ${m.name}?`) && run(api.post('/fund/contributions', { userId: m.userId }))}>Due {inr(m.due)} · Mark received</button>
                : <span className="chip warn">Due {inr(m.due)}</span>}
          </div>
        ))}
        {canCollect && (
          <button className="chip warn" onClick={() => window.confirm('Remove ALL payments marked this month and start again?') && run(api.delete('/fund/month'), (r) => `Reset done (${r.removed} removed)`)}>Reset this month</button>
        )}
        {admin && (
          <label className="small muted" style={{ display: 'grid', gap: 6, marginTop: 8 }}>Who collects the money?
            <select value={f.collector.id} onChange={(e) => run(api.put('/fund/collector', { userId: e.target.value }), (r) => `${r.collector.name} now collects the fund`)}>
              {f.members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
            </select>
          </label>
        )}
        {admin && (
          <div className="row gap" style={{ marginTop: 8 }}>
            <input style={{ flex: 1 }} inputMode="decimal" placeholder="Monthly amount (₹)" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
            <button className="chip ok" disabled={!amt} onClick={() => run(api.put('/fund/target', { amount: amt }).then(() => setAmt('')), () => 'Monthly amount updated')}>Set</button>
          </div>
        )}
        {msg && <p className="small blue">{msg}</p>}
      </div>

      {f.recent.length > 0 && (
        <div className="card list">
          <b>Fund activity</b>
          {f.recent.map((r) => (
            <div key={r.id} className="row between item">
              <span>{r.title}{r.by ? <span className="muted small"> · {r.by}</span> : ''}</span>
              <b style={{ color: r.kind === 'in' ? '#16A34A' : '#DC2626' }}>{r.kind === 'in' ? '+' : '−'}{inr(r.amount)}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
