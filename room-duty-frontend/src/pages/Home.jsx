import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Copy } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { LOCATION, getDutyMeta, greeting } from '../utils/constants.js';
import { enablePush, pushConfigured } from '../lib/firebase.js';
import { SLOT, groupDuties } from '../utils/duties.js';
import RateCards from '../components/RateCards.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import SwapPanel from '../components/SwapPanel.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { useLive } from '../lib/live.js';

const names = (d) => d.userIds.map((u) => u.name).join(', ');

export default function Home() {
  const { user, room, refreshMe } = useAuth();
  const [data, setData] = useState(null);
  const [team, setTeam] = useState([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [push, setPush] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied');

  const load = useCallback(() => {
    Promise.all([api.get('/duties'), api.get('/status'), refreshMe().catch(() => null)])
      .then(([d, s]) => {
        setData(d);
        setTeam(s.members);
      })
      .catch((e) => setError(e.message));
  }, [refreshMe]);
  useEffect(load, [load]);
  useLive(load);

  const toggle = async (duty) => {
    try {
      const updated = await api.patch(`/duties/${duty._id}/done`, { done: duty.status !== 'done' });
      setData((d) => ({ ...d, duties: d.duties.map((x) => (x._id === updated._id ? updated : x)) }));
    } catch (e) {
      setError(e.message);
    }
  };

  const copyCode = () => {
    if (!room?.code) return;
    navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  useEffect(() => {
    if (push === 'granted' && pushConfigured()) enablePush().catch((e) => console.warn('push:', e.message));
  }, [push]);
  useEffect(() => {
    if (window.NATIVE_FCM_TOKEN) enablePush().catch((e) => console.warn('push:', e.message));
  }, []);

  const turnOnPush = () => enablePush().then(() => setPush('granted')).catch((e) => setError(e.message));

  if (!data) return <p className="muted">{error || 'Loading...'}</p>;
  const roomDuties = room?.duties || [];
  const duties = data.duties.filter((d) => d.type !== 'rest');
  const isMine = (d) => d.userIds.some((u) => u._id === user.id);
  const mine = duties.filter(isMine);
  const groups = groupDuties(duties);
  const done = duties.filter((d) => d.status === 'done').length;
  const isRest = data.duties.some((d) => d.type === 'rest' && isMine(d));
  const title = [...new Set(mine.map((d) => getDutyMeta(d.type, roomDuties).label))].join(' + ');
  const slotName = (d) => {
    const label = getDutyMeta(d.type, roomDuties).label;
    return d.slot === 'day' ? label : `${label} · ${SLOT[d.slot]}`;
  };

  return (
    <>
      <header className="row between">
        <div>
          <p className="muted small">{greeting()}</p>
          <h1>{user.name}</h1>
          {room && (
            <button className="code-pill" onClick={copyCode} title="Tap to copy room code" style={{ marginTop: 4 }}>
              <span>{room.name}</span>
              <span>·</span>
              <b>{room.code}</b>
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          )}
        </div>
        <div className="row gap">
          <ThemeToggle />
          <div className="avatar big">{user.name[0]}</div>
        </div>
      </header>
      {error && <p className="error">{error}</p>}

      {push === 'default' && pushConfigured() && (
        <button className="banner" onClick={turnOnPush}><Bell size={18} /> Turn on duty reminders</button>
      )}

      <section className="hero">
        <span className="chip glass">YOUR DUTY TODAY</span>
        <h2>{mine.length ? title : isRest ? 'Rest day' : 'No duty'}</h2>
        {mine.map((d) => (
          <button key={d._id} className="white" onClick={() => toggle(d)}>
            <Check size={18} /> {d.status === 'done' ? `${slotName(d)}: done. Tap to undo` : `${slotName(d)}: mark as done`}
          </button>
        ))}
      </section>

      <RateCards />
      <SwapPanel />

      <div className="row between"><h2>Today's team</h2><span className="chip ok">{done} of {duties.length} done</span></div>
      <div className="grid">
        {groups.map((g) => {
          const m = getDutyMeta(g.type, roomDuties);
          const Icon = m.icon;
          const you = g.userIds.some((u) => u._id === user.id);
          const one = g.slots.length === 1;
          return (
            <div key={g.type} className={`tile${you ? ' you' : ''}`}>
              <div className="row between">
                <span className="ico" style={{ background: m.bg, color: m.fg }}><Icon size={20} /></span>
                {one && <span className={`chip ${g.slots[0].status === 'done' ? 'ok' : 'warn'}`}>{g.slots[0].status === 'done' ? 'Done' : 'Pending'}</span>}
              </div>
              <b>{m.label}</b>
              <span className={you ? 'blue small' : 'muted small'}>{you ? 'You' : names(g)}</span>
              {!one && (
                <div className="slots">
                  {g.slots.map((d) => (
                    <div key={d._id} className="row between">
                      <span className="muted small">{SLOT[d.slot]}</span>
                      <span className={`chip ${d.status === 'done' ? 'ok' : 'warn'}`}>{d.status === 'done' ? (d.avgStars ? `Done ★${d.avgStars}` : 'Done') : 'Pending'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Leaderboard limit={3} />

      <div className="card">
        <div className="row between"><b>Who's where</b></div>
        <div className="row between faces wrap" style={{ gap: 10 }}>
          {team.map((m) => (
            <div key={m.userId} className="face">
              <span className="avatar">{m.name[0]}<i style={{ background: LOCATION[m.location || 'none'].dot }} /></span>
              <span className="muted tiny">{m.name}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
