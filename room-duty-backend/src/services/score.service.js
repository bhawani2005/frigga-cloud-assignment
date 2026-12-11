import Duty from '../models/Duty.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { PENALTY_PER_MIN, MIN_SCORED_FOR_TOP } from '../config/scoring.js';
import { env } from '../config/env.js';
import { isAway } from '../utils/away.js';
import { addDays, todayStr, zonedToDate } from '../utils/dates.js';

const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

/** 0 to 100 for how on time a duty was finished. Null when no deadline is set. */
export function computeTimeScore(duty, doneAt, room) {
  const def = room?.duties?.find((d) => d.key === duty.type);
  const deadline = def?.deadlines?.[duty.slot];
  if (!deadline) return null;
  const lateMin = Math.max(0, (doneAt - zonedToDate(duty.date, deadline, env.tz)) / 60000);
  return Math.max(0, Math.round(100 - PENALTY_PER_MIN * lateMin));
}

export const starsOf = (duty) => (duty.ratings?.length ? avg(duty.ratings.map((r) => r.stars)) : null);

/** Score of one finished duty: average of time score and star rating (whichever exist). */
export function dutyScore(duty) {
  const stars = starsOf(duty);
  const parts = [duty.timeScore, stars == null ? null : stars * 20].filter((v) => v != null);
  return parts.length ? avg(parts) : null;
}

export async function leaderboard(roomOrId, weekStartDate) {
  const room = roomOrId?._id ? roomOrId : await Room.findById(roomOrId);
  if (!room) return { start: weekStartDate, end: addDays(weekStartDate, 5), ranking: [], top: null };

  const dates = Array.from({ length: 6 }, (_, i) => addDays(weekStartDate, i));
  const today = todayStr();
  const [duties, users] = await Promise.all([
    Duty.find({ roomId: room._id, date: { $in: dates }, type: { $ne: 'rest' } }),
    User.find({ roomId: room._id }).sort({ order: 1 }),
  ]);

  const streak = await streaks(room._id);
  const rows = users.map((u) => {
    const mine = duties.filter((d) => d.userIds.some((x) => String(x) === String(u._id)));
    if (!mine.length && isAway(u, today)) return null;
    const scores = [];
    let done = 0;
    let missed = 0;
    const stars = [];
    for (const d of mine) {
      if (d.status === 'done') {
        done++;
        const s = dutyScore(d);
        if (s != null) scores.push(s);
        const st = starsOf(d);
        if (st != null) stars.push(st);
      } else if (d.status === 'pending' && d.date < today) {
        missed++;
        scores.push(0);
      }
    }
    return {
      userId: String(u._id),
      name: u.name,
      score: scores.length ? Math.round(avg(scores)) : null,
      scored: scores.length,
      done,
      missed,
      streak: streak.get(String(u._id)) || 0,
      avgStars: stars.length ? Math.round(avg(stars) * 10) / 10 : null,
    };
  });

  const ranked = rows.filter(Boolean);
  ranked.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.done - a.done);
  ranked.forEach((r, i) => {
    r.rank = i + 1;
  });
  const top = ranked.find((r) => r.score != null && r.scored >= MIN_SCORED_FOR_TOP) || null;
  return { start: weekStartDate, end: dates[5], ranking: ranked, top };
}

export async function streaks(roomId) {
  const today = todayStr();
  const from = addDays(today, -30);
  const duties = await Duty.find({ roomId, date: { $gte: from, $lte: today }, type: { $ne: 'rest' } });
  const byUser = new Map();
  for (const d of duties) {
    for (const u of d.userIds) {
      const k = String(u);
      if (!byUser.has(k)) byUser.set(k, new Map());
      const days = byUser.get(k);
      const day = days.get(d.date) || { done: 0, total: 0 };
      day.total++;
      if (d.status === 'done') day.done++;
      days.set(d.date, day);
    }
  }
  const out = new Map();
  for (const [id, days] of byUser) {
    let n = 0;
    for (let date = today; date >= from; date = addDays(date, -1)) {
      const d = days.get(date);
      if (!d) continue;
      if (d.done === d.total) n++;
      else if (date < today) break;
    }
    out.set(id, n);
  }
  return out;
}
