import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import FundCard from '../components/FundCard.jsx';
import MonthSummary from '../components/MonthSummary.jsx';
import { useLive } from '../lib/live.js';
import { Plus, ArrowLeft, Copy, Check, Bell, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const CATS = ['groceries', 'veg', 'trip', 'food', 'other'];
const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const qs = (p) => `pa=${encodeURIComponent(p.upiId)}&pn=${encodeURIComponent(p.name)}&am=${p.amount}&cu=INR&tn=${encodeURIComponent(p.fund ? 'Room fund' : 'Room expenses')}`;
const upiLink = (p) => `upi://pay?${qs(p)}`;
// One button per app, so people are not stuck with whichever app their phone picks for upi://
const APPS = [
  { name: 'Google Pay', link: (p) => `tez://upi/pay?${qs(p)}` },
  { name: 'PhonePe', link: (p) => `phonepe://pay?${qs(p)}` },
  { name: 'Paytm', link: (p) => `paytmmp://pay?${qs(p)}` },
  { name: 'Any UPI app', link: upiLink },
];

export default function Money() {
  const { user } = useAuth();
  const [bal, setBal] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [view, setView] = useState('home'); // home | add | pay
  const [payTo, setPayTo] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => Promise.all([api.get('/balances'), api.get('/expenses')])
    .then(([b, e]) => { setBal(b); setExpenses(e); setError(''); }).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useLive(load);

  const act = (fn) => fn().then(load).catch((e) => setError(e.message));

  if (view === 'add') return <AddExpense onBack={() => setView('home')} onDone={() => { setView('home'); load(); }} />;
  if (view === 'pay') return <Pay person={payTo} onBack={() => setView('home')} onDone={() => { setView('home'); load(); }} />;
  if (!bal) return <p className="muted">{error || 'Loading…'}</p>;

  return (
    <>
      <div className="row between"><h1>Money</h1>
        <div className="row gap">
          {user.role === 'admin' && (
            <button className="chip warn" onClick={() => window.confirm('Clear ALL expenses and payments for everyone? This cannot be undone.') && act(() => api.delete('/expenses'))}><Trash2 size={13} />Clear all</button>
          )}
          <button className="chip ok" onClick={() => setView('add')}><Plus size={14} />Add expense</button>
        </div></div>
      {error && <p className="error">{error}</p>}

      <FundCard onPay={(p) => { setPayTo(p); setView('pay'); }} />

      <div className="hero">
        <span className="hero-sub">{bal.net > 0 ? 'YOU OWE IN TOTAL' : bal.net < 0 ? 'YOU WILL GET' : 'ALL SETTLED'}</span>
        <h2>{inr(Math.abs(bal.net))}</h2>
        <div className="row gap small"><span>You owe {inr(bal.totalOwe)}</span><span>·</span><span>You get {inr(bal.totalGet)}</span></div>
      </div>

      {bal.incoming.length > 0 && (<>
        <h2>Confirm payments</h2>
        <div className="card list">
          {bal.incoming.map((p) => (
            <div key={p.id} className="item">
              <b>{p.name} says they paid you {inr(p.amount)}</b>
              <div className="row gap" style={{ marginTop: 8 }}>
                <button className="chip ok" onClick={() => act(() => api.patch(`/settlements/${p.id}/confirm`))}>Received</button>
                <button className="chip warn" onClick={() => act(() => api.patch(`/settlements/${p.id}/reject`))}>Not received</button>
              </div>
            </div>
          ))}
        </div></>)}

      {bal.owe.length > 0 && (<>
        <h2>You owe</h2>
        <div className="card list">
          {bal.owe.map((o) => (
            <div key={o.userId} className="row between item">
              <div className="row gap"><span className="avatar">{o.name[0]}</span>
                <div><b>{o.name}</b><div className="muted small">{o.for || 'Shared expenses'}</div>
                  {o.waiting > 0 && <div className="small blue">{inr(o.waiting)} waiting for confirmation</div>}</div></div>
              <div className="row gap"><b>{inr(o.amount)}</b>
                <button className="chip ok" onClick={() => { setPayTo(o); setView('pay'); }}>Pay</button></div>
            </div>
          ))}
        </div></>)}

      {bal.owed.length > 0 && (<>
        <h2>Owes you</h2>
        <div className="card list">
          {bal.owed.map((o) => (
            <div key={o.userId} className="row between item">
              <div className="row gap"><span className="avatar">{o.name[0]}</span><b>{o.name}</b></div>
              <div className="row gap"><b>{inr(o.amount)}</b>
                <button className="chip warn" onClick={() => act(() => api.post('/settlements/remind', { userId: o.userId }))}><Bell size={12} />Remind</button></div>
            </div>
          ))}
        </div></>)}

      {bal.outgoing.length > 0 && <p className="muted small">Waiting for {bal.outgoing.map((p) => `${p.name} (${inr(p.amount)})`).join(', ')} to confirm.</p>}

      <h2>Recent expenses</h2>
      <div className="card list">
        {expenses.length === 0 && <p className="muted small">No expenses yet.</p>}
        {expenses.map((e) => (
          <div key={e.id} className="row between item">
            <div><b>{e.title}</b>
              <div className="muted small">{e.fromFund ? `From room fund · ${e.paidBy.name}` : `${e.paidBy.id === user.id ? 'You' : e.paidBy.name} paid · split ${e.splitCount}`} · {e.category} · {e.date}</div></div>
            <div className="row gap"><b>{inr(e.amount)}</b>
              {e.canDelete && <button className="iconbtn" aria-label="Delete" onClick={() => window.confirm(`Delete "${e.title}"?`) && act(() => api.delete(`/expenses/${e.id}`))}><Trash2 size={16} /></button>}</div>
          </div>
        ))}
      </div>

      <MonthSummary />
    </>
  );
}

function AddExpense({ onBack, onDone }) {
  const { user, room } = useAuth();
  const canUseFund = user.role === 'admin' || room?.fundCollectorId === user.id;
  const [users, setUsers] = useState([]);
  const [f, setF] = useState({ amount: '', title: '', category: 'groceries', paidBy: user.id, fromFund: false });
  const [split, setSplit] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/members').then((u) => { setUsers(u); setSplit(u.map((x) => x.id)); }).catch((e) => setError(e.message)); }, []);
  const toggle = (id) => setSplit((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const each = split.length && Number(f.amount) > 0 ? Number(f.amount) / split.length : 0;

  const save = () => {
    setBusy(true);
    api.post('/expenses', { ...f, splitWith: split }).then(onDone).catch((e) => { setError(e.message); setBusy(false); });
  };

  return (
    <>
      <button className="row gap" onClick={onBack}><ArrowLeft size={18} />Back</button>
      <h1>Add expense</h1>
      <div className="card form">
        <label>Amount (₹)<input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="0" /></label>
        <label>What for?<input value={f.title} maxLength={60} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Vegetables" /></label>
        <div className="chips">{CATS.map((c) => (
          <button key={c} className={`chip ${f.category === c ? 'ok' : ''}`} style={f.category === c ? {} : { background: 'var(--line)' }} onClick={() => setF({ ...f, category: c })}>{c}</button>))}</div>
        {canUseFund && (
          <div className="chips">
            <button className={`chip ${f.fromFund ? 'ok' : ''}`} style={f.fromFund ? {} : { background: 'var(--line)' }} onClick={() => setF({ ...f, fromFund: !f.fromFund })}>{f.fromFund ? '✓ ' : ''}Pay from room fund</button>
          </div>
        )}
        {f.fromFund ? <p className="muted small">Taken from the room fund. Nobody owes anybody.</p> : (<>
        <label>Paid by<select value={f.paidBy} onChange={(e) => setF({ ...f, paidBy: e.target.value })}>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === user.id ? ' (you)' : ''}</option>)}</select></label>
        <b>Split equally between</b>
        <div className="chips">{users.map((u) => (
          <button key={u.id} className={`chip ${split.includes(u.id) ? 'ok' : ''}`} style={split.includes(u.id) ? {} : { background: 'var(--line)' }} onClick={() => toggle(u.id)}>{u.name}</button>))}</div>
        {each > 0 && <p className="muted small">{inr(each.toFixed(2))} each</p>}
        </>)}
      </div>
      {error && <p className="error">{error}</p>}
      <button className="cta" disabled={busy || (!f.fromFund && !split.length) || !f.title.trim() || !(Number(f.amount) > 0)} onClick={save}>{busy ? 'Saving…' : 'Save expense'}</button>
    </>
  );
}

function Pay({ person, onBack, onDone }) {
  const [amount, setAmount] = useState(String(person.amount));
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const ok = Number(amount) > 0 && Number(amount) <= person.amount;
  const flash = (what) => { setCopied(what); setTimeout(() => setCopied(''), 1500); };
  const copy = (text, what) => navigator.clipboard?.writeText(text).then(() => flash(what));
  const paid = () => {
    setSending(true);
    (person.fund ? api.post('/fund/pay', { amount: Number(amount) }) : api.post('/settlements', { to: person.userId, amount: Number(amount) })).then(onDone).catch((e) => { setError(e.message); setSending(false); });
  };

  return (
    <>
      <button className="backbtn" onClick={onBack}><ArrowLeft size={18} />Back</button>
      <h1>Pay {person.name}</h1>
      <div className="card form">
        <label>Amount (₹)<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} /></label>
        <p className="muted small">{person.fund ? `Room fund due: ${inr(person.amount)}.` : `You owe ${inr(person.amount)}.`} You can pay part of it.</p>
        {person.upiId ? (<>
          <div className="center" style={{ background: '#fff', padding: 16, borderRadius: 16 }}>
            {ok && <QRCodeSVG value={upiLink({ ...person, amount: Number(amount).toFixed(2) })} size={180} />}</div>
          <div className="row between"><span><span className="muted small">UPI ID</span><br /><b>{person.upiId}</b></span>
            <button className="copybtn" onClick={() => copy(person.upiId, 'id')}>{copied === 'id' ? <Check size={18} /> : <Copy size={18} />}</button></div>
          <div className="row between"><span><span className="muted small">Amount</span><br /><b>{inr(amount || 0)}</b></span>
            <button className="copybtn" onClick={() => copy(String(Number(amount)), 'amt')}>{copied === 'amt' ? <Check size={18} /> : <Copy size={18} />}</button></div>
        </>) : <p className="error">{person.name} has not added a UPI ID yet. Ask them to add one in Team.</p>}
      </div>
      {error && <p className="error">{error}</p>}
      {person.upiId && ok && (
        <div className="card form">
          <b>Pay {inr(amount)} with</b>
          <div className="chips">
            {APPS.map((a) => <a key={a.name} className="chip ok" href={a.link({ ...person, amount: Number(amount).toFixed(2) })}>{a.name}</a>)}
          </div>
          <p className="muted small">App did not open or the payment failed? Copy the UPI ID and amount above, pay inside your app, then tap “I have paid”.</p>
        </div>
      )}
      <button className="cta" disabled={!ok || sending} onClick={paid}>{sending ? 'Sending…' : 'I have paid'}</button>
      <p className="muted small center">Opens your UPI app on a phone. After paying, tap “I have paid”. {person.name} then confirms it.</p>
    </>
  );
}
