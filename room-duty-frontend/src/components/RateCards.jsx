import { useLive } from '../lib/live.js';
import { useCallback, useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getDutyMeta } from '../utils/constants.js';
import { SLOT } from '../utils/duties.js';

/** Cards asking me to rate duties others just finished. */
export default function RateCards() {
  const { room } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(() => api.get('/ratings/pending').then(setItems).catch(() => {}), []);
  useLive(load);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  const rate = (d, stars) =>
    api
      .post(`/duties/${d._id}/rate`, { stars })
      .then(() => setItems((list) => list.filter((x) => x._id !== d._id)))
      .catch((e) => setError(e.message));

  if (!items.length) return null;
  const roomDuties = room?.duties || [];
  return (
    <>
      {error && <p className="error">{error}</p>}
      {items.slice(0, 3).map((d) => {
        const m = getDutyMeta(d.type, roomDuties);
        const Icon = m.icon;
        return (
          <div key={d._id} className="card rate">
            <div className="row gap">
              <span className="ico" style={{ background: m.bg, color: m.fg }}><Icon size={20} /></span>
              <div>
                <b>{d.userIds.map((u) => u.name).join(' & ')} finished {m.label.toLowerCase()}</b>
                <div className="muted small">{SLOT[d.slot]} · How was it?</div>
              </div>
            </div>
            <div className="stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} aria-label={`${n} stars`} onClick={() => rate(d, n)}><Star size={30} /></button>
              ))}
            </div>
          </div>
        );
      })}
      {items.length > 3 && <p className="muted small center">+{items.length - 3} more to rate</p>}
    </>
  );
}
