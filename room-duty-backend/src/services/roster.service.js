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
 * Evenly assigns all room duties across `workers`, preserving any already-completed (`existing`) duties for `date`.
 * - When there are more workers than slots (`m > S`), extra idle workers get `rest` (fairly rotated).
 * - When `m <= S`, everyone works (no forced rest) and extra slots go to members with fewest duties.
 */
async function assignFairly(room, date, workers, fixedRestIds = [], existing = []) {
  const roomDuties = room?.duties?.length ? room.duties : DEFAULT_ROOM_DUTIES;
  const m = workers.length;
  if (m === 0) {
    return fixedRestIds.length ? [{ type: 'rest', slots: ['day'], userIds: fixedRestIds }] : [];
  }

  // Track duties already present on `date` (for example, a duty already marked `done` before replanning).
  const todayCount = new Map();
  const assignedByDuty = new Map();
  const seenTodayType = new Set();

  for (const ex of existing) {
    if (ex.type === 'rest') continue;
    if (!assignedByDuty.has(ex.type)) assignedByDuty.set(ex.type, [...ex.userIds]);
    for (const uid of ex.userIds) {
      const key = `${uid}|${ex.type}`;
      if (seenTodayType.has(key)) continue;
      seenTodayType.add(key);
      todayCount.set(String(uid), (todayCount.get(String(uid)) || 0) + 1);
    }
  }

  const slotList = [];
  for (const d of roomDuties) {
    const target = Math.min(d.peopleCount || 1, m);
    const already = assignedByDuty.get(d.key)?.length || 0;
    for (let i = already; i < target; i++) {
      slotList.push({ key: d.key, slots: d.slots?.length ? d.slots : ['day'] });
    }
  }
  const totalSlots = roomDuties.reduce((s, d) => s + Math.min(d.peopleCount || 1, m), 0);

  const { totalCount, typeCount, restCount } = await weeklyLoad(room._id, date);
  const dayNum = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const offset = dayNum % m;
  const rotated = workers.slice(offset).concat(workers.slice(0, offset));
  const rotIdx = new Map(rotated.map((u, idx) => [String(u._id), idx]));

  let pool = rotated;
  const extraRest = [];

  if (m > totalSlots) {
    // Keep anyone who already did a duty today in `pool` so they are never placed on `rest` the same day.
    const alreadyWorked = rotated.filter((u) => (todayCount.get(String(u._id)) || 0) > 0);
    const idle = rotated.filter((u) => (todayCount.get(String(u._id)) || 0) === 0);
    const rankedIdle = [...idle].sort((a, b) => {
      const aid = String(a._id);
      const bid = String(b._id);
      return (
        (totalCount.get(aid) || 0) - (totalCount.get(bid) || 0) ||
        (restCount.get(bid) || 0) - (restCount.get(aid) || 0) ||
        rotIdx.get(aid) - rotIdx.get(bid)
      );
    });
    const neededFromIdle = Math.max(0, totalSlots - alreadyWorked.length);
    pool = [...alreadyWorked, ...rankedIdle.slice(0, neededFromIdle)];
    for (const u of rankedIdle.slice(neededFromIdle)) extraRest.push(u._id);
  }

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

export async function planFor(room, date, users, existing = []) {
  const day = weekday(date);
  const n = users.length;
  if (n === 0) return [];

  if (day !== 0) {
    return assignFairly(room, date, users, [], existing);
  }

  if (n < 4) return assignFairly(room, date, users, [], existing);

  const dayNum = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const k = Math.floor(dayNum / 7) % n;
  const rotated = users.slice(k).concat(users.slice(0, k));
  const { top } = await leaderboard(room, weekStart(date));
  const workedToday = new Set(existing.filter((e) => e.type !== 'rest').flatMap((e) => e.userIds.map(String)));
  const candidateRest = (top && users.find((u) => String(u._id) === top.userId)) || rotated[0];
  const restUser = workedToday.has(String(candidateRest._id))
    ? rotated.find((u) => !workedToday.has(String(u._id))) || candidateRest
    : candidateRest;
  const others = rotated.filter((u) => String(u._id) !== String(restUser._id));
  return assignFairly(room, date, others, [restUser._id], existing);
}

/** Deletes pending/rest duties from `date` onward for `roomId` so they regenerate cleanly. */
export async function replanFrom(date, roomId) {
  await Duty.deleteMany({ roomId, date: { $gte: date }, status: { $in: ['pending', 'rest'] } });
}

/** Ensures every expected duty slot for the day exists (including missing slots after partial replanning). */
export async function ensureDuties(roomOrId, date) {
  const room = roomOrId?.duties ? roomOrId : await Room.findById(roomOrId);
  if (!room) return [];

  const roomStart = room.createdAt ? todayStr(room.createdAt) : date;
  if (date < roomStart) return [];
  if (weekday(date) === 0 && !sundayReady(date)) return [];

  const roomDuties = room.duties?.length ? room.duties : DEFAULT_ROOM_DUTIES;
  const expectedKeys = roomDuties.flatMap((d) =>
    (d.slots?.length ? d.slots : ['day']).map((slot) => `${d.key}|${slot}`)
  );

  const existing = await Duty.find({ roomId: room._id, date });
  const existingKeys = new Set(existing.map((d) => `${d.type}|${d.slot}`));
  if (existing.length > 0 && expectedKeys.every((k) => existingKeys.has(k))) {
    return existing;
  }

  const users = await activeUsers(room._id, date);
  if (users.length < 1) return existing;

  const plan = await planFor(room, date, users, existing);
  const missingDocs = docsFor(room._id, date, plan).filter((doc) => !existingKeys.has(`${doc.type}|${doc.slot}`));
  if (missingDocs.length) {
    await insert(missingDocs);
    return Duty.find({ roomId: room._id, date });
  }
  return existing;
}
