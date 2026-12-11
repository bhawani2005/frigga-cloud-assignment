import Duty from '../models/Duty.js';
import Room from '../models/Room.js';
import { ensureDuties } from '../services/roster.service.js';
import { computeTimeScore, dutyScore, starsOf } from '../services/score.service.js';
import { httpError } from '../middleware/error.js';
import { isValidDate, todayStr } from '../utils/dates.js';

const SLOT_ORDER = ['lunch', 'dinner', 'day'];
const round1 = (n) => Math.round(n * 10) / 10;

function dutySort(room) {
  const order = [...(room?.duties?.map((d) => d.key) || []), 'rest'];
  return (a, b) => {
    const ai = order.indexOf(a.type);
    const bi = order.indexOf(b.type);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot);
  };
}

function isRatedType(room, type) {
  if (type === 'rest') return false;
  const def = room?.duties?.find((d) => d.key === type);
  return def ? def.rated !== false : type !== 'water';
}

export function shape(duty, meId, room) {
  const o = duty.toObject();
  const stars = starsOf(o);
  const score = dutyScore(o);
  const onDuty = o.userIds.some((u) => String(u._id || u) === String(meId));
  return {
    ...o,
    ratings: undefined,
    ratingCount: o.ratings?.length || 0,
    avgStars: stars == null ? null : round1(stars),
    myRating: o.ratings?.find((r) => String(r.userId) === String(meId))?.stars ?? null,
    score: score == null ? null : Math.round(score),
    canRate: o.status === 'done' && isRatedType(room, o.type) && !onDuty,
  };
}

export async function getDuties(req, res) {
  const date = req.query.date || todayStr();
  if (!isValidDate(date)) throw httpError(400, 'date must be YYYY-MM-DD');
  const room = await Room.findById(req.user.roomId);
  if (!room) throw httpError(404, 'Room not found');
  await ensureDuties(room, date);
  const duties = await Duty.find({ roomId: room._id, date }).populate('userIds', 'name');
  duties.sort(dutySort(room));
  res.json({ date, holiday: false, duties: duties.map((d) => shape(d, req.user.id, room)) });
}

export async function markDone(req, res) {
  const [duty, room] = await Promise.all([
    Duty.findOne({ _id: req.params.id, roomId: req.user.roomId }),
    Room.findById(req.user.roomId),
  ]);
  if (!duty) throw httpError(404, 'Duty not found');
  const mine = duty.userIds.some((u) => String(u) === req.user.id);
  if (!mine && req.user.role !== 'admin') throw httpError(403, 'This is not your duty');
  if (duty.type === 'rest') throw httpError(400, 'Rest day has nothing to do');
  const done = req.body.done !== false;
  const now = new Date();
  duty.status = done ? 'done' : 'pending';
  duty.doneAt = done ? now : null;
  duty.doneBy = done ? req.user.id : null;
  duty.timeScore = done ? computeTimeScore(duty, now, room) : null;
  if (!done) duty.ratings = [];
  await duty.save();
  await duty.populate('userIds', 'name');
  res.json(shape(duty, req.user.id, room));
}

export async function rateDuty(req, res) {
  const stars = Number(req.body.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw httpError(400, 'Stars must be 1 to 5');
  const [duty, room] = await Promise.all([
    Duty.findOne({ _id: req.params.id, roomId: req.user.roomId }),
    Room.findById(req.user.roomId),
  ]);
  if (!duty) throw httpError(404, 'Duty not found');
  if (!isRatedType(room, duty.type)) throw httpError(400, 'This duty is not rated by stars');
  if (duty.status !== 'done') throw httpError(409, 'Wait until it is marked done');
  if (duty.userIds.some((u) => String(u) === req.user.id)) throw httpError(403, 'You cannot rate your own duty');
  const mine = duty.ratings.find((r) => String(r.userId) === req.user.id);
  if (mine) mine.stars = stars;
  else duty.ratings.push({ userId: req.user.id, stars });
  await duty.save();
  await duty.populate('userIds', 'name');
  res.json(shape(duty, req.user.id, room));
}

export async function pendingRatings(req, res) {
  const room = await Room.findById(req.user.roomId);
  if (!room) throw httpError(404, 'Room not found');
  const ratedTypes = room.duties.filter((d) => d.rated !== false).map((d) => d.key);
  if (!ratedTypes.length) return res.json([]);
  const since = new Date(Date.now() - 36 * 3600 * 1000);
  const duties = await Duty.find({
    roomId: room._id,
    status: 'done',
    type: { $in: ratedTypes },
    doneAt: { $gte: since },
    userIds: { $ne: req.user.id },
    'ratings.userId': { $ne: req.user.id },
  })
    .sort({ doneAt: -1 })
    .limit(10)
    .populate('userIds', 'name');
  res.json(duties.map((d) => shape(d, req.user.id, room)));
}
