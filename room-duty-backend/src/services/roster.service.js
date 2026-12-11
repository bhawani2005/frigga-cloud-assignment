import Duty from '../models/Duty.js';
import Room, { DEFAULT_ROOM_DUTIES } from '../models/Room.js';
import User from '../models/User.js';
import { isAway } from '../utils/away.js';
import { leaderboard } from './score.service.js';
import { addDays, nowInTz, todayStr, weekStart, weekday } from '../utils/dates.js';

/** Members in the given room who are not away on `date`, in rotation order. */
export async function activeUsers(roomId, date) {
  const users = await User.find({ roomId }).sort({ order: 1 });
  return users.filter((u) => !isAway(u, date));
}

/** Sunday is planned from Saturday 9 PM, once the week's scores are known. */
function sundayReady(date) {
  const { date: today, hour } = nowInTz();
  return date <= today || (date === addDays(today, 1) && hour >= 21);
}

const docsFor = (roomId, date, plan) =>
  plan.flatMap((p) =>
    p.slots.map((slot) => ({
      roomId,
      date,
      type: p.type,
      slot,
      userIds: p.userIds,
      status: p.type === 'rest' ? 'rest' : 'pending',
    }))
  );

async function insert(docs) {
  if (!docs.length) return;
  try {
    await Duty.insertMany(docs, { ordered: false });
  } catch (e) {
    if (e.code !== 11000 && !e.writeErrors) throw e;
  }
}

/** Counts weekly duties (by unique date+type) and rests prior to `date` in the same week. */
async function weeklyLoad(roomId, date) {
  const start = weekStart(date);
  const totalCount = new Map();
  const typeCount = new Map();
  const restCount = new Map();

  if (date <= start) return { totalCount, typeCount, restCount };

  const prior = await Duty.find({ roomId, date: { $gte: start, $lt: date } });
  const seenDaily = new Set();
  for (const d of prior) {
    for (const u of d.userIds) {
      const uid = String(u);
      const dailyKey = `${uid}|${d.date}|${d.type}`;
      if (seenDaily.has(dailyKey)) continue;
      seenDaily.add(dailyKey);
      if (d.type === 'rest') {
        restCount.set(uid, (restCount.get(uid) || 0) + 1);
      } else {
        totalCount.set(uid, (totalCount.get(uid) || 0) + 1);
        const tk = `${uid}|${d.type}`;
        typeCount.set(tk, (typeCount.get(tk) || 0) + 1);
      }
    }
  }
  return { totalCount, typeCount, restCount };
}

/**
 * Evenly assigns all room duties across `workers`.
 * - When there are more workers than slots (`m > S`), extra workers get `rest` (fairly rotated).
 * - When `m <= S`, everyone works (no forced rest) and extra slots go to members with fewest duties.
 */
async function assignFairly(room, date, workers, fixedRestIds = []) {
  const roomDuties = room?.duties?.length ? room.duties : DEFAULT_ROOM_DUTIES;
  const m = workers.length;
  if (m === 0) {
    return fixedRestIds.length ? [{ type: 'rest', slots: ['day'], userIds: fixedRestIds }] : [];
  }

  const slotList = [];
  for (const d of roomDuties) {
    const count = Math.min(d.peopleCount || 1, m);
    for (let i = 0; i < count; i++) {
      slotList.push({ key: d.key, slots: d.slots?.length ? d.slots : ['day'] });
    }
  }
  const S = slotList.length;

  const { totalCount, typeCount, restCount } = await weeklyLoad(room._id, date);
  const dayNum = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const offset = dayNum % m;
  const rotated = workers.slice(offset).concat(workers.slice(0, offset));
  const rotIdx = new Map(rotated.map((u, idx) => [String(u._id), idx]));

  let pool = rotated;
  const extraRest = [];

  if (m > S) {
    // Only add rest when there are more active members than duty slots.
    const rankedForWork = [...rotated].sort((a, b) => {
      const aid = String(a._id);
      const bid = String(b._id);
      return (
        (totalCount.get(aid) || 0) - (totalCount.get(bid) || 0) ||
        (restCount.get(bid) || 0) - (restCount.get(aid) || 0) ||
        rotIdx.get(aid) - rotIdx.get(bid)
      );
    });
    pool = rankedForWork.slice(0, S);
    for (const u of rankedForWork.slice(S)) extraRest.push(u._id);
  }

  const todayCount = new Map();
  const assignedByDuty = new Map();

  for (const s of slotList) {
    if (!assignedByDuty.has(s.key)) assignedByDuty.set(s.key, []);
    const taken = assignedByDuty.get(s.key);
    const eligible = pool.filter((u) => !taken.some((id) => String(id) === String(u._id)));
    const candidates = eligible.length ? eligible : pool;

    candidates.sort((a, b) => {
      const aid = String(a._id);
      const bid = String(b._id);
      const ta = todayCount.get(aid) || 0;
      const tb = todayCount.get(bid) || 0;
      const wa = (totalCount.get(aid) || 0) + ta;
      const wb = (totalCount.get(bid) || 0) + tb;
      const ka = typeCount.get(`${aid}|${s.key}`) || 0;
      const kb = typeCount.get(`${bid}|${s.key}`) || 0;
      return ta - tb || wa - wb || ka - kb || rotIdx.get(aid) - rotIdx.get(bid);
    });

    const chosen = candidates[0];
    const cid = String(chosen._id);
    taken.push(chosen._id);
    todayCount.set(cid, (todayCount.get(cid) || 0) + 1);
  }

  const plan = roomDuties.map((d) => ({
    type: d.key,
    slots: d.slots?.length ? d.slots : ['day'],
    userIds: assignedByDuty.get(d.key) || [],
  }));

  const allRest = [...fixedRestIds, ...extraRest];
  if (allRest.length) plan.push({ type: 'rest', slots: ['day'], userIds: allRest });
  return plan;
}

export async function planFor(room, date, users) {
  const day = weekday(date);
  const n = users.length;
  if (n === 0) return [];

  if (day !== 0) {
    return assignFairly(room, date, users);
  }

  // Sunday: weekly top performer gets rest (when 4+ active members); otherwise everyone shares duties.
  if (n < 4) return assignFairly(room, date, users);

  const dayNum = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const k = Math.floor(dayNum / 7) % n;
  const rotated = users.slice(k).concat(users.slice(0, k));
  const { top } = await leaderboard(room, weekStart(date));
  const restUser = (top && users.find((u) => String(u._id) === top.userId)) || rotated[0];
  const others = rotated.filter((u) => String(u._id) !== String(restUser._id));
  return assignFairly(room, date, others, [restUser._id]);
}

/** Deletes pending/rest duties from `date` onward for `roomId` so they regenerate cleanly. */
export async function replanFrom(date, roomId) {
  await Duty.deleteMany({ roomId, date: { $gte: date }, status: { $in: ['pending', 'rest'] } });
}

/** Ensures the day's duties exist for the given room (skipping days before the room existed). */
export async function ensureDuties(roomOrId, date) {
  const room = roomOrId?.duties ? roomOrId : await Room.findById(roomOrId);
  if (!room) return [];

  const roomStart = room.createdAt ? todayStr(room.createdAt) : date;
  if (date < roomStart) return [];
  if (weekday(date) === 0 && !sundayReady(date)) return [];

  const existing = await Duty.find({ roomId: room._id, date });
  if (existing.length) return existing;

  const users = await activeUsers(room._id, date);
  if (users.length < 1) return [];
  await insert(docsFor(room._id, date, await planFor(room, date, users)));
  return Duty.find({ roomId: room._id, date });
}
