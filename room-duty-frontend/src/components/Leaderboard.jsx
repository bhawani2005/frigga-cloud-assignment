import { useCallback, useEffect, useState } from 'react';
import { Trophy, Star, Flame } from 'lucide-react';
import { api } from '../api/client.js';
import { useLive } from '../lib/live.js';
import { useAuth } from '../context/AuthContext.jsx';

/** This week's ranking (Mon to Sat). The top performer rests on Sunday. */
export default function Leaderboard({ limit }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const load = useCallback(() => api.get('/leaderboard').then(setData).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  useLive(load);
  if (!data) return null;
  const rows = limit ? data.ranking.slice(0, limit) : data.ranking;

  return (
    <div className="card">
      <div className="row between"><h2><Trophy size={16} /> Top performers</h2><span className="muted small">this week</span></div>
      <div className="list">
        {rows.map((r) => (
          <div key={r.userId} className="row between item">
            <div className="row gap">
              <span className={`rank r${r.rank}`}>{r.rank}</span>
              <div>
                <b>{r.name}{r.userId === user.id ? ' (you)' : ''}</b>
                <div className="muted small">{r.done} done{r.missed ? ` · ${r.missed} missed` : ''}{r.avgStars ? <> · <Star size={11} /> {r.avgStars}</> : ''}{r.streak >= 2 ? <> · <Flame size={11} /> {r.streak} day streak</> : ''}</div>
              </div>
            </div>
            <b>{r.score == null ? '–' : `${r.score}%`}</b>
          </div>
        ))}
      </div>
      <p className="muted small">
        {data.sundayRest ? `Sunday rest: ${data.sundayRest.join(', ')}` : data.top ? `${data.top.name} is on track to rest on Sunday.` : 'The top performer rests on Sunday.'}
      </p>
    </div>
  );
}
