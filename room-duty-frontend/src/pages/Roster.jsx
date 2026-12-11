import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLive } from '../lib/live.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getDutyMeta } from '../utils/constants.js';
import { SLOT, groupDuties } from '../utils/duties.js';
import Leaderboard from '../components/Leaderboard.jsx';
import { addDays, dayNum, longDay, range, today } from '../utils/dates.js';

const SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const names = (d) => d.userIds.map((u) => u.name).join(', ');
const chipFor = (d) => (d.status === 'done' ? 'ok' : d.status === 'rest' ? 'muted' : 'warn');

export default function Roster() {
  const { user, room, refreshMe } = useAuth();
  const [offset, setOffset] = useState(0);
  const [week, setWeek] = useState(null);
  const [sel, setSel] = useState(today());
  const [error, setError] = useState('');
  const anchor = addDays(today(), offset * 7);

  const refresh = useCallback(() => {
    refreshMe().catch(() => null);
    api.get(`/roster/week?date=${anchor}`).then(setWeek).catch(() => {});
  }, [anchor, refreshMe]);
  useLive(refresh);

  useEffect(() => {
    setWeek(null);
    setError('');
    api
      .get(`/roster/week?date=${anchor}`)
      .then((w) => {
        setWeek(w);
        setSel([...w.days.map((d) => d.date), w.sunday].includes(today()) ? today() : w.days[0].date);
      })
      .catch((e) => setError(e.message));
  }, [anchor]);

  const people = useMemo(() => {
    const map = new Map();
    week?.members?.forEach((m) => map.set(m.id, m.name));
    week?.days.forEach((d) => d.duties.forEach((x) => x.userIds.forEach((u) => map.set(u._id, u.name))));
    return [...map];
  }, [week]);

  if (!week) return <><h1>Weekly roster</h1><p className="muted">{error || 'Loading...'}</p></>;

  const roomDuties = room?.duties || [];
  const cells = week.days;
  const day = cells.find((c) => c.date === sel);

  // Returns unique duty types assigned to `id` on day `d` (e.g. Cooking + Mopping, or Rest).
  const dutiesOf = (d, id) => {
    const seen = new Set();
    const out = [];
    for (const x of d.duties) {
      if (x.userIds.some((u) => u._id === id) && !seen.has(x.type)) {
        seen.add(x.type);
        out.push(x);
      }
    }
    return out;
  };

  const hasRestInWeek = week.days.some((d) => d.duties.some((x) => x.type === 'rest'));
  const legendItems = [
    ...roomDuties.map((d) => getDutyMeta(d.key, roomDuties)),
    ...(hasRestInWeek || people.length >= 4 ? [getDutyMeta('rest', roomDuties)] : []),
  ];

  const myWeekItems = week.days.flatMap((d) => dutiesOf(d, user.id).map((x) => ({ day: d, duty: x })));

  return (
    <>
      <div className="row between">
        <div>
          <h1>Weekly roster</h1>
          <p className="muted small">{range(week.start, week.sunday)} · Divided evenly across {people.length} member{people.length === 1 ? '' : 's'}</p>
        </div>
        <div className="row gap">
          <button className="iconbtn" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft size={18} /></button>
          <button className="iconbtn" aria-label="Next week" onClick={() => setOffset(offset + 1)}><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="daystrip">
        {cells.map((c, i) => (
          <button key={c.date} className={`daycell${c.date === sel ? ' sel' : ''}`} onClick={() => setSel(c.date)}>
            <span>{SHORT[i]}</span><b>{dayNum(c.date)}</b>
          </button>
        ))}
      </div>

      <div className="card">
        <div className="row between"><h2>{longDay(sel)}</h2>{sel === today() && <span className="chip info">Today</span>}</div>
        {!day.duties.length ? (
          <p className="muted center pad">
            {day.beforeRoom
              ? 'Before this room was created.'
              : 'Planned on Saturday 9 PM. The top performer of the week rests on Sunday.'}
          </p>
        ) : (
          groupDuties(day.duties).map((g) => {
            const m = getDutyMeta(g.type, roomDuties);
            const Icon = m.icon;
            const you = g.userIds.some((u) => u._id === user.id);
            return (
              <div key={g.type} className="row between item">
                <div className="row gap">
                  <span className="ico" style={{ background: m.bg, color: m.fg }}><Icon size={20} /></span>
                  <div>
                    <b>{m.label}</b>
                    <div className={you ? 'blue small' : 'muted small'}>{you ? `${names(g)} (you)` : names(g)}</div>
                  </div>
                </div>
                <div className="slotchips">
                  {g.slots.map((d) => (
                    <span key={d._id} className={`chip ${chipFor(d)}`}>
                      {d.status === 'rest' ? 'Rest' : `${d.slot === 'day' ? '' : SLOT[d.slot] + ' '}${d.status === 'done' ? 'Done' : 'Pending'}`}
                    </span>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="card">
        <h2>Your week, {user.name}</h2>
        <div className="chips">
          {myWeekItems.length === 0 ? (
            <span className="muted small">No duties assigned for this week yet.</span>
          ) : (
            myWeekItems.map(({ day: d, duty: x }) => {
              const m = getDutyMeta(x.type, roomDuties);
              return (
                <span key={`${d.date}-${x.type}`} className={`daychip${d.date === sel ? ' on' : ''}`} style={{ background: m.bg, color: m.fg }}>
                  <b>{d.name.slice(0, 3)}</b> {m.label}
                </span>
              );
            })
          )}
        </div>
      </div>

      <div className="card">
        <h2>Whole week</h2>
        <div className="matrix-wrap">
          <table className="matrix">
            <thead>
              <tr><th />{week.days.map((d) => <th key={d.date} className={d.date === sel ? 'blue' : ''}>{d.name[0]}</th>)}</tr>
            </thead>
            <tbody>
              {people.map(([id, name]) => (
                <tr key={id}>
                  <td className={id === user.id ? 'me' : ''} title={name}>{name}</td>
                  {week.days.map((d) => {
                    const list = dutiesOf(d, id);
                    return (
                      <td key={d.date}>
                        {list.length > 0 ? (
                          <div className="cell-badges">
                            {list.map((x) => {
                              const m = getDutyMeta(x.type, roomDuties);
                              return (
                                <span
                                  key={x.type}
                                  className={`badge${list.length > 1 ? ' xs' : ''}`}
                                  style={{ background: m.bg, color: m.fg }}
                                  title={m.label}
                                >
                                  {m.letter}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="muted tiny">·</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="legend">
          {legendItems.map((m, idx) => (
            <span key={idx}><i className="badge sm" style={{ background: m.bg, color: m.fg }}>{m.letter}</i>{m.label}</span>
          ))}
        </div>
      </div>
      <Leaderboard />
    </>
  );
}
