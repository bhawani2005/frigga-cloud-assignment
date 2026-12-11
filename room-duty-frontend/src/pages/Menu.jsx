import { useCallback, useEffect, useState } from 'react';
import { Check, Moon, Plus, Sparkles, Sun, X } from 'lucide-react';
import { api } from '../api/client.js';
import { today } from '../utils/dates.js';

const defaultType = () => (new Date().getHours() < 15 ? 'lunch' : 'dinner');
const STEPS = ['Items', 'Vote', 'Result'];
const stepOf = { listing: 0, voting: 1, closed: 2 };
const seenKey = (id) => `rd_seen_${id}`;
const wasSeen = (id) => { try { return !!localStorage.getItem(seenKey(id)); } catch { return false; } };
const markSeen = (id) => { try { localStorage.setItem(seenKey(id), '1'); } catch { /* ignore */ } };

export default function Menu() {
  const [type, setType] = useState(defaultType());
  const [m, setM] = useState(null);
  const [error, setError] = useState('');
  const [item, setItem] = useState('');
  const [idea, setIdea] = useState('');
  const [popup, setPopup] = useState(true);

  const load = useCallback(
    () => api.get(`/meals?date=${today()}&type=${type}`).then((s) => { setM(s); setError(''); }).catch((e) => setError(e.message)),
    [type]
  );
  useEffect(() => {
    setM(null);
    load();
    const t = setInterval(load, 5000); // refresh so everyone sees votes quickly
    return () => clearInterval(t);
  }, [load]);

  const act = (fn) => fn().then((s) => { if (s) setM(s); setError(''); }).catch((e) => setError(e.message));
  const base = m && `/meals/${m.id}`;
  const cookNames = m?.cooks.map((c) => c.name).join(' & ') || 'the cooks';

  const addItem = () => item.trim() && act(() => api.post(`${base}/items`, { name: item }).then((s) => { setItem(''); return s; }));
  const addIdea = (name, source = 'custom') => name.trim() && act(() => api.post(`${base}/options`, { name, source }).then((s) => { if (source === 'custom') setIdea(''); return s; }));

  return (
    <>
      <div><h1>What to cook?</h1><p className="muted small">Anyone can suggest, even from class. Majority wins.</p></div>

      <div className="seg">
        {[['lunch', 'Lunch', Sun], ['dinner', 'Dinner', Moon]].map(([k, label, Icon]) => (
          <button key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)}><Icon size={18} />{label}</button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {!m ? <p className="muted">Loading...</p> : (
        <>
          <div className="steps">
            {STEPS.map((s, i) => <span key={s} className={i === stepOf[m.phase] ? 'on' : i < stepOf[m.phase] ? 'done' : ''}>{i < stepOf[m.phase] && <Check size={12} />}{i + 1} {s}</span>)}
          </div>

          {m.phase === 'closed' && m.winner && (
            <>
              <section className="hero">
                <span className="chip glass">TODAY WE COOK</span>
                <h2>{m.winner.name}</h2>
                <span className="chip ok"><Check size={13} />Won with {m.winner.votes} of {m.totalMembers} votes</span>
                <p className="hero-sub">Cooking: {cookNames}</p>
                {m.items.length > 0 && <p className="hero-sub">Using: {m.items.join(', ')}</p>}
              </section>
              {popup && !wasSeen(m.id) && (
                <div className="overlay" onClick={() => { markSeen(m.id); setPopup(false); }}>
                  <div className="modal" onClick={(e) => e.stopPropagation()}>
                    <div className="logo"><Check color="#fff" size={30} /></div>
                    <span className="muted tiny">TODAY WE COOK</span>
                    <h2 className="big2">{m.winner.name}</h2>
                    <span className="chip ok">Won with {m.winner.votes} of {m.totalMembers} votes</span>
                    <p className="muted small">Cooking: {cookNames}</p>
                    <button className="cta" onClick={() => { markSeen(m.id); setPopup(false); }}>Got it</button>
                  </div>
                </div>
              )}
            </>
          )}

          {m.phase !== 'closed' && (
            <>
              <div className="card">
                <div className="row between"><b>What do we have?</b><span className="chip info">{m.items.length} items</span></div>
                {m.items.length === 0 && !m.canManage && <p className="muted small">Waiting for {cookNames} to list what we have.</p>}
                <div className="chips">
                  {m.items.map((i) => (
                    <span key={i} className="tag">{i}{m.canManage && <button aria-label={`Remove ${i}`} onClick={() => act(() => api.delete(`${base}/items`, { name: i }))}><X size={13} /></button>}</span>
                  ))}
                </div>
                {m.canManage && (
                  <form className="addrow" onSubmit={(e) => { e.preventDefault(); addItem(); }}>
                    <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Add an item (potato, rice...)" />
                    <button className="plus" aria-label="Add item"><Plus size={20} /></button>
                  </form>
                )}
              </div>

              {m.suggestions.length > 0 && (
                <div className="card">
                  <div className="row between"><div className="row gap"><Sparkles size={18} color="#7C3AED" /><b>Suggested for you</b></div><span className="chip violet">From our items</span></div>
                  {m.suggestions.map((s) => (
                    <div key={s} className="row between sugg">
                      <b>{s}</b>
                      <button className="mini" onClick={() => addIdea(s, 'suggested')}><Plus size={14} />Add</button>
                    </div>
                  ))}
                </div>
              )}

              <div className="card">
                <b>Write your own idea</b>
                <form className="addrow" onSubmit={(e) => { e.preventDefault(); addIdea(idea); }}>
                  <input value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="e.g. Rice + Alu bhaja" />
                  <button className="plus" aria-label="Add idea"><Plus size={20} /></button>
                </form>
                <p className="muted small">In class or office? Just type your idea here.</p>
              </div>
            </>
          )}

          {m.phase !== 'closed' && (
            <>
              <div className="row between"><h2>{m.phase === 'voting' ? 'Vote  ·  majority wins' : 'Dish ideas'}</h2>
                {m.phase === 'voting' && <span className="chip warn">Closes {new Date(m.closesAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>}</div>
              {m.options.length === 0 && <p className="muted small">No dishes yet. Add a suggestion or your own idea.</p>}
              {m.options.map((o) => {
                const mine = m.myVote && String(m.myVote) === String(o.id);
                const pct = m.totalMembers ? (o.votes / m.totalMembers) * 100 : 0;
                return (
                  <div key={o.id} className={`opt${mine ? ' sel' : ''}`}>
                    <div className="row between">
                      <button className="row gap optmain" disabled={m.phase !== 'voting'} onClick={() => act(() => api.post(`${base}/vote`, { optionId: o.id }))}>
                        <span className={`radio${mine ? ' on' : ''}`}>{mine && <Check size={12} />}</span>
                        <span className="left"><b>{o.name}</b><span className="muted tiny">by {o.by || 'someone'}</span></span>
                      </button>
                      <div className="row gap">
                        {m.phase === 'voting' && <span className={mine ? 'blue small' : 'muted small'}><b>{o.votes} {o.votes === 1 ? 'vote' : 'votes'}</b></span>}
                        {m.tie && m.canManage && o.votes > 0 && <button className="mini" onClick={() => act(() => api.post(`${base}/close`, { optionId: o.id }))}>Pick</button>}
                        {o.canRemove && <button className="x" aria-label={`Remove ${o.name}`} onClick={() => act(() => api.delete(`${base}/options/${o.id}`))}><X size={16} /></button>}
                      </div>
                    </div>
                    {m.phase === 'voting' && <div className="track"><i style={{ width: `${pct}%`, background: mine ? 'var(--blue)' : '#94A3B8' }} /></div>}
                  </div>
                );
              })}

              {m.phase === 'listing' && (m.canManage
                ? <button className="cta" disabled={m.options.length < 2} onClick={() => act(() => api.post(`${base}/open-voting`))}>Open voting for everyone</button>
                : <p className="muted small center">Voting opens when {cookNames} are ready.</p>)}

              {m.phase === 'voting' && (
                <>
                  {m.tie && <p className="banner">It is a tie.{m.canManage ? ' Tap Pick on the dish you want.' : ` ${cookNames} will decide.`}</p>}
                  <div className="row between muted small"><span>{m.totalVoted} of {m.totalMembers} voted</span>{m.totalVoted === m.totalMembers && <span>Everyone has voted</span>}</div>
                  {m.canManage && !m.tie && <button className="ghost" onClick={() => act(() => api.post(`${base}/close`))}>Close voting now</button>}
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
