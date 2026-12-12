import { useState } from 'react';
import { ArrowLeft, CalendarCheck2, Home as HomeIcon, Users, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';

export default function Welcome() {
  const { login, register } = useAuth();
  const [step, setStep] = useState('welcome'); // welcome | login | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const go = (next) => {
    setError('');
    setStep(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (step === 'register') {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (step === 'welcome') {
    return (
      <div className="app login">
        <div className="row between">
          <div className="logo"><HomeIcon color="#fff" size={30} /></div>
          <ThemeToggle />
        </div>
        <h1 className="big">Room Duty</h1>
        <p className="muted">Cook, clean, split bills and stay in sync with your roommates — built for any room size.</p>

        <div className="card list" style={{ marginTop: 6 }}>
          <div className="row gap item">
            <span className="ico" style={{ background: '#DBEAFE', color: '#1D4ED8' }}><CalendarCheck2 size={20} /></span>
            <div>
              <b>Auto-split custom duties</b>
              <div className="muted small">Create your room’s own duties and split them fairly across any number of members.</div>
            </div>
          </div>
          <div className="row gap item">
            <span className="ico" style={{ background: '#DCFCE7', color: '#166534' }}><Users size={20} /></span>
            <div>
              <b>Invite with a room code</b>
              <div className="muted small">Create a room or join your existing room in seconds with a 6-character code.</div>
            </div>
          </div>
          <div className="row gap item">
            <span className="ico" style={{ background: '#EDE9FE', color: '#5B21B6' }}><Wallet size={20} /></span>
            <div>
              <b>Menu voting, money & notes</b>
              <div className="muted small">Vote on meals, track room fund & UPI splits, and share notes in one place.</div>
            </div>
          </div>
        </div>

        <div className="grow" />
        <button className="cta" onClick={() => go('register')}>Get started · Create account</button>
        <button className="ghost" onClick={() => go('login')}>Already have an account? Sign in</button>
      </div>
    );
  }

  return (
    <div className="app login">
      <button className="backbtn" onClick={() => go('welcome')}><ArrowLeft size={16} /> Back</button>
      <h1>{step === 'register' ? 'Create your account' : 'Welcome back'}</h1>
      <p className="muted small">
        {step === 'register'
          ? 'Sign up first, then create your room or join with a room code.'
          : 'Sign in to open your room.'}
      </p>

      <form className="card form" onSubmit={handleSubmit}>
        {step === 'register' && (
          <label>
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bhawani"
              required
              minLength={2}
              maxLength={30}
              autoFocus
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoCapitalize="none"
            autoFocus={step === 'login'}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={step === 'register' ? 'At least 6 characters' : 'Your password'}
            required
            minLength={step === 'register' ? 6 : 4}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="cta" disabled={busy}>
          {busy ? 'Please wait...' : step === 'register' ? 'Create account & continue' : 'Sign in'}
        </button>
      </form>

      <button className="ghost" onClick={() => go(step === 'register' ? 'login' : 'register')}>
        {step === 'register' ? 'Already have an account? Sign in' : 'Need an account? Create one'}
      </button>
    </div>
  );
}
