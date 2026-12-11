import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { COLOR_PALETTE, DEFAULT_DUTIES } from '../utils/constants.js';

const QUICK_ADD = [
  { label: 'Dishwashing', slots: ['lunch', 'dinner'], color: 'teal' },
  { label: 'Trash & garbage', slots: ['day'], color: 'violet' },
  { label: 'Bathroom clean', slots: ['day'], color: 'indigo' },
  { label: 'Milk & groceries', slots: ['day'], color: 'rose' },
];

const PALETTE_KEYS = Object.keys(COLOR_PALETTE);

export default function DutyEditor({ duties, onChange }) {
  const [customName, setCustomName] = useState('');

  const update = (idx, patch) => {
    onChange(duties.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const remove = (idx) => {
    if (duties.length <= 1) return;
    onChange(duties.filter((_, i) => i !== idx));
  };

  const addDuty = (preset) => {
    const label = String(preset?.label ?? customName).trim();
    if (label.length < 2) return;
    const nextColor = preset?.color || PALETTE_KEYS[duties.length % PALETTE_KEYS.length];
    onChange([
      ...duties,
      {
        key: '',
        label,
        slots: preset?.slots || ['day'],
        peopleCount: 1,
        rated: true,
        color: nextColor,
      },
    ]);
    if (!preset) setCustomName('');
  };

  const resetDefaults = () => onChange(DEFAULT_DUTIES.map((d) => ({ ...d })));

  return (
    <div className="form">
      <div className="row between">
        <div>
          <b>Room duties ({duties.length})</b>
          <p className="muted tiny" style={{ margin: '2px 0 0' }}>
            Duties rotate and split automatically across room members.
          </p>
        </div>
        <button type="button" className="chip muted" onClick={resetDefaults}>
          Reset defaults
        </button>
      </div>

      <div className="duty-list">
        {duties.map((d, idx) => {
          const pal = COLOR_PALETTE[d.color] || COLOR_PALETTE.indigo;
          const isTwice = d.slots?.includes('lunch') && d.slots?.includes('dinner');
          return (
            <div key={idx} className="duty-item" style={{ borderLeft: `4px solid ${pal.fg}` }}>
              <div className="row between gap">
                <input
                  value={d.label}
                  onChange={(e) => update(idx, { label: e.target.value })}
                  placeholder="Duty name"
                  maxLength={40}
                  style={{ flex: 1, padding: '8px 10px', fontSize: 14 }}
                />
                {duties.length > 1 && (
                  <button
                    type="button"
                    className="iconbtn"
                    aria-label={`Remove ${d.label}`}
                    onClick={() => remove(idx)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>

              <div className="row between gap wrap" style={{ marginTop: 8 }}>
                <div className="row gap" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className={`chip ${!isTwice ? 'info' : 'muted'}`}
                    onClick={() => update(idx, { slots: ['day'] })}
                  >
                    Once/day
                  </button>
                  <button
                    type="button"
                    className={`chip ${isTwice ? 'info' : 'muted'}`}
                    onClick={() => update(idx, { slots: ['lunch', 'dinner'] })}
                  >
                    Lunch & Dinner
                  </button>
                </div>

                <div className="row gap" style={{ gap: 6 }}>
                  <span className="muted tiny">People:</span>
                  <button
                    type="button"
                    className="chip muted"
                    onClick={() => update(idx, { peopleCount: Math.max(1, (d.peopleCount || 1) - 1) })}
                  >
                    -
                  </button>
                  <b className="small">{d.peopleCount || 1}</b>
                  <button
                    type="button"
                    className="chip muted"
                    onClick={() => update(idx, { peopleCount: Math.min(10, (d.peopleCount || 1) + 1) })}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className={`chip ${d.rated !== false ? 'ok' : 'muted'}`}
                    onClick={() => update(idx, { rated: d.rated === false })}
                  >
                    {d.rated !== false ? '★ Rated' : 'No rating'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="chips" style={{ marginTop: 4 }}>
        {QUICK_ADD.filter((q) => !duties.some((d) => d.label.toLowerCase() === q.label.toLowerCase())).map((q) => (
          <button key={q.label} type="button" className="chip info" onClick={() => addDuty(q)}>
            <Plus size={12} /> {q.label}
          </button>
        ))}
      </div>

      <div className="row gap" style={{ marginTop: 4 }}>
        <input
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="Add custom duty (e.g. Balcony, Milk)"
          maxLength={40}
          style={{ flex: 1 }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addDuty();
            }
          }}
        />
        <button
          type="button"
          className="plus"
          aria-label="Add custom duty"
          onClick={() => addDuty()}
          disabled={customName.trim().length < 2}
          style={{ height: 44 }}
        >
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}
