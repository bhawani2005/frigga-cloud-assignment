import { useState } from 'react';
import { ArrowLeft, KeyRound, LogOut, PlusCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import DutyEditor from '../components/DutyEditor.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { DEFAULT_DUTIES } from '../utils/constants.js';

export default function RoomSetup() {
  const { user, createRoom, joinRoom, logout } = useAuth();
  const [mode, setMode] = useState('choose'); // choose | create | join
  const [roomName, setRoomName] = useState('');
  const [duties, setDuties] = useState(() => DEFAULT_DUTIES.map((d) => ({ ...d })));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submitCreate = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await createRoom({ name: roomName, duties });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitJoin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await joinRoom(code);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'create') {
    return (
      <div className="app">
        <div className="page">
          <button className="backbtn" onClick={() => { setMode('choose'); setError(''); }}>
            <ArrowLeft size={16} /> Back
          </button>
          <div>
            <h1>Create a room</h1>
            <p className="muted small">Name your room and customize the duties before inviting roommates.</p>
          </div>

          <form className="card form" onSubmit={submitCreate}>
            <label>
              Room name
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g. Room 302, Flat 4B"
                required
                minLength={2}
                maxLength={50}
                autoFocus
              />
            </label>

            <DutyEditor duties={duties} onChange={setDuties} />

            {error && <p className="error">{error}</p>}
            <button className="cta" disabled={busy || roomName.trim().length < 2}>
              {busy ? 'Creating room...' : 'Create room'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (mode === 'join') {
    return (
      <div className="app login">
        <button className="backbtn" onClick={() => { setMode('choose'); setError(''); }}>
          <ArrowLeft size={16} /> Back
        </button>
        <h1>Join an existing room</h1>
        <p className="muted small">Ask your roommate for the room code shown in their app.</p>

        <form className="card form" onSubmit={submitJoin}>
          <label>
            Room code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
              placeholder="e.g. RD4K9P2M"
              required
              autoFocus
              style={{ textAlign: 'center', letterSpacing: 4, fontWeight: 700, fontSize: 22 }}
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="cta" disabled={busy || code.trim().length < 4}>
            {busy ? 'Joining...' : 'Join room'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app login">
      <div className="row between">
        <div className="avatar big">{user.name[0]}</div>
        <div className="row gap">
          <ThemeToggle />
          <button className="chip muted" onClick={logout}><LogOut size={13} /> Log out</button>
        </div>
      </div>
      <h1>Hi {user.name}!</h1>
      <p className="muted">You are signed in. Choose whether to start a new room or join an existing one.</p>

      <button className="card choice-card" onClick={() => setMode('create')}>
        <span className="ico" style={{ background: '#DBEAFE', color: '#1D4ED8' }}><PlusCircle size={22} /></span>
        <div className="left">
          <b>Create a new room</b>
          <span className="muted small">Set up your duties (or customize them anytime) and get an invite code.</span>
        </div>
      </button>

      <button className="card choice-card" onClick={() => setMode('join')}>
        <span className="ico" style={{ background: '#DCFCE7', color: '#166534' }}><KeyRound size={22} /></span>
        <div className="left">
          <b>Join existing room</b>
          <span className="muted small">Enter your room code — duties will split across everyone automatically.</span>
        </div>
      </button>
    </div>
  );
}
