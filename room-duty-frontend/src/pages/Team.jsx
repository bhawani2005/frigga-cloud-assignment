import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, DoorOpen, Sliders } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLive } from '../lib/live.js';
import { LOCATION } from '../utils/constants.js';
import DutyEditor from '../components/DutyEditor.jsx';
import { ThemeCard } from '../components/ThemeToggle.jsx';

function RoomInviteCard({ room }) {
  const [copied, setCopied] = useState(false);
  if (!room) return null;
  const copy = () => {
    navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="card">
      <div className="row between">
        <div>
          <b>{room.name}</b>
          <div className="muted small">Share this code so roommates can join this room</div>
        </div>
        <button className="copybtn" onClick={copy} aria-label="Copy room code">
          {copied ? <Check size={18} /> : <Copy size={18} />}
        </button>
      </div>
      <div className="row between" style={{ marginTop: 10 }}>
        <span className="muted small">Room code</span>
        <span className="chip info" style={{ fontSize: 15, letterSpacing: 2 }}>{room.code}</span>
      </div>
    </div>
  );
}

function ModifyDutiesCard({ room, onSaved }) {
  const { updateDuties } = useAuth();
  const [open, setOpen] = useState(false);
  const [duties, setDuties] = useState(() => room?.duties?.map((d) => ({ ...d })) || []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (room?.duties) setDuties(room.duties.map((d) => ({ ...d })));
  }, [room]);

  const save = async () => {
    setBusy(true);
    setMsg('');
    try {
      await updateDuties({ duties });
      setMsg('Duties updated and re-planned for today onward.');
      setOpen(false);
      onSaved();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card form">
      <div className="row between">
        <div>
          <b>Customize room duties</b>
          <div className="muted small">Add, remove, or rename duties anytime</div>
        </div>
        <button className="chip info" onClick={() => { setOpen(!open); setMsg(''); }}>
          <Sliders size={13} /> {open ? 'Close' : 'Edit'}
        </button>
      </div>
      {open && (
        <>
          <DutyEditor duties={duties} onChange={setDuties} />
          <button className="cta" disabled={busy} onClick={save}>
            {busy ? 'Saving...' : 'Save & split duties'}
          </button>
        </>
      )}
      {msg && <p className={msg.includes('updated') ? 'small blue' : 'error'}>{msg}</p>}
    </div>
  );
}

function UpiCard() {
  const [upi, setUpi] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { api.get('/auth/me').then((r) => setUpi(r.user?.upiId || '')).catch(() => {}); }, []);
  const save = () => api.put('/users/me/upi', { upiId: upi }).then(() => setMsg('Saved')).catch((e) => setMsg(e.message));
  return (
    <div className="card form">
      <b>My UPI ID</b>
      <p className="muted small">Others use this to pay you. Example: name@okaxis</p>
      <input value={upi} onChange={(e) => { setUpi(e.target.value.trim()); setMsg(''); }} placeholder="name@bank" autoCapitalize="none" />
      <button className="cta" onClick={save}>Save UPI ID</button>
      {msg && <p className={msg === 'Saved' ? 'small blue' : 'error'}>{msg}</p>}
    </div>
  );
}

function AwayCard({ me, onChange }) {
  const [until, setUntil] = useState('');
  const [err, setErr] = useState('');
  const set = (away) =>
    api
      .patch(`/members/${me.id}/away`, { away, until: away ? until : '' })
      .then(() => { setErr(''); onChange(); })
      .catch((e) => setErr(e.message));
  return (
    <div className="card form">
      <b>{me.away ? 'You are marked away' : 'Going home?'}</b>
      <p className="muted small">
        {me.away
          ? `You get no duties${me.awayUntil ? ` until ${me.awayUntil}` : ''}. Everyone else's roster was shared again.`
          : 'Mark yourself away and the duties are shared between the others. Come back any time.'}
      </p>
      {!me.away && (
        <label className="small muted">Back on (optional)
          <input type="date" value={until} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setUntil(e.target.value)} />
        </label>
      )}
      <button className="cta" onClick={() => set(!me.away)}>{me.away ? 'I am back' : 'I am going home'}</button>
      {err && <p className="error">{err}</p>}
    </div>
  );
}

const OPTIONS = ['room', 'class', 'office'];

export default function Team() {
  const { user, room, leaveRoom, refreshMe, logout } = useAuth();
  const [members, setMembers] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    refreshMe().catch(() => null);
    api.get('/status').then((s) => setMembers(s.members)).catch((e) => setError(e.message));
  }, [refreshMe]);
  useEffect(() => { load(); }, [load]);
  useLive(load);

  const me = members.find((m) => m.userId === user.id);
  const meAway = me && { id: me.userId, away: me.away, awayUntil: me.awayUntil };
  const choose = (location) => api.put('/status/me', { location }).then(load).catch((e) => setError(e.message));
  const count = (k) => members.filter((m) => (m.location || 'none') === k).length;

  const handleLeave = () => {
    if (!window.confirm(`Leave ${room?.name || 'this room'}? You can create or join another room afterward.`)) return;
    leaveRoom().catch((e) => setError(e.message));
  };

  return (
    <>
      <h1>Where is everyone?</h1>
      <p className="muted small">Set your status every day. It resets each morning.</p>
      {error && <p className="error">{error}</p>}

      <RoomInviteCard room={room} />

      <div className="stats">
        {['room', 'class', 'office', 'none'].map((k) => (
          <div key={k} className="stat" style={{ background: LOCATION[k].bg, color: LOCATION[k].fg }}>
            <b>{count(k)}</b><span>{LOCATION[k].label}</span>
          </div>
        ))}
      </div>

      <div className="card">
        <b>My status today</b>
        <div className="options">
          {OPTIONS.map((k) => {
            const L = LOCATION[k];
            const Icon = L.icon;
            const sel = me?.location === k;
            return (
              <button key={k} onClick={() => choose(k)} style={{ background: sel ? L.dot : L.bg, color: sel ? '#fff' : L.fg }}>
                <Icon size={26} />{L.label}
              </button>
            );
          })}
        </div>
      </div>

      {meAway && <AwayCard me={meAway} onChange={load} />}
      {user.role === 'admin' && <ModifyDutiesCard room={room} onSaved={load} />}
      <ThemeCard />
      <UpiCard />

      <h2>Team ({members.length})</h2>
      <div className="card list">
        {members.map((m) => {
          const L = LOCATION[m.location || 'none'];
          return (
            <div key={m.userId} className="row between item">
              <div className="row gap">
                <span className="avatar">{m.name[0]}</span>
                <b>{m.name}{m.userId === user.id ? ' (you)' : ''}</b>
              </div>
              {m.away ? (
                <span className="chip" style={{ background: '#eee', color: '#555' }}>Away{m.awayUntil ? ` till ${m.awayUntil.slice(5)}` : ''}</span>
              ) : (
                <span className="chip" style={{ background: L.bg, color: L.fg }}>
                  <i className="dot" style={{ background: L.dot }} />{L.label}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <button className="ghost" onClick={handleLeave}><DoorOpen size={14} /> Leave room</button>
      <button className="ghost" onClick={logout}>Log out</button>
    </>
  );
}
