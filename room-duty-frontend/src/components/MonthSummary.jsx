import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useLive } from '../lib/live.js';

const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** This month's spending, who paid what, and the fewest payments that settle everyone. */
export default function MonthSummary() {
  const [s, setS] = useState(null);
  const load = useCallback(() => api.get('/summary').then(setS).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  useLive(load);
  if (!s) return null;
  const month = new Date(`${s.month}-01T00:00:00`).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  return (
    <>
      <h2>{month} summary</h2>
      <div className="card list">
        <div className="row between item"><b>Total spent</b><b>{inr(s.total)}</b></div>
        {s.byCategory.map((c) => <div key={c.category} className="row between item"><span className="muted">{c.category}</span><span>{inr(c.total)}</span></div>)}
        {s.count === 0 && <p className="muted small">No expenses this month.</p>}
      </div>
      {s.count > 0 && (
        <div className="card list">
          <b>Paid vs share</b>
          {s.people.map((p) => (
            <div key={p.userId} className="row between item"><span>{p.name}</span><span className="muted small">paid {inr(p.paid)} · share {inr(p.share)}</span></div>
          ))}
        </div>
      )}
      <div className="card list">
        <b>Settle everything</b>
        {s.settle.length === 0 ? <p className="muted small">Everyone is settled.</p> : s.settle.map((x) => (
          <div key={x.from.id + x.to.id} className="row between item"><span>{x.from.name} → {x.to.name}</span><b>{inr(x.amount)}</b></div>
        ))}
        {s.settle.length > 0 && <p className="muted small">{s.settle.length} payment{s.settle.length > 1 ? 's' : ''} clears all balances.</p>}
      </div>
    </>
  );
}
