import Duty from '../models/Duty.js';
import Room from '../models/Room.js';
import Swap from '../models/Swap.js';
import User from '../models/User.js';
import { httpError } from '../middleware/error.js';
import { isAway } from '../utils/away.js';
import { sendToUsers } from '../services/notify.service.js';
import { todayStr } from '../utils/dates.js';

const has = (duty, id) => duty.userIds.some((u) => String(u) === String(id));

function labelOf(room, type) {
  return room?.duties?.find((d) => d.key === type)?.label || type;
}

async function applySwap(duty, from, to) {
  const all = await Duty.find({ roomId: duty.roomId, date: duty.date, type: duty.type });
  for (const d of all) {
    if (d.status === 'done' || !has(d, from)) continue;
    const ids = d.userIds.map((u) => (String(u) === String(from) ? to : u));
    d.userIds = ids.filter((u, i) => ids.findIndex((x) => String(x) === String(u)) === i);
    await d.save();
  }
}

async function checkSwap(duty, from, to, roomId) {
  if (!duty || duty.type === 'rest') throw httpError(404, 'Duty not found');
  if (duty.date < todayStr()) throw httpError(400, 'This day is already over');
  if (!has(duty, from)) throw httpError(400, 'That person is not on this duty');
  const target = await User.findOne({ _id: to, roomId });
  if (!target) throw httpError(404, 'Member not found');
  if (has(duty, to)) throw httpError(400, `${target.name} is already on this duty`);
  if (isAway(target, duty.date)) throw httpError(400, `${target.name} is away on that day`);
  return target;
}

const view = (s, room) => ({
  id: s._id,
  date: s.date,
  type: s.type,
  label: labelOf(room, s.type),
  from: { id: s.from._id, name: s.from.name },
  to: { id: s.to._id, name: s.to.name },
});

export async function mySwaps(req, res) {
  const [room, list] = await Promise.all([
    Room.findById(req.user.roomId),
    Swap.find({ roomId: req.user.roomId, status: 'pending', date: { $gte: todayStr() }, $or: [{ from: req.user.id }, { to: req.user.id }] })
      .populate('from', 'name')
      .populate('to', 'name')
      .sort({ date: 1 }),
  ]);
  res.json({
    incoming: list.filter((s) => String(s.to._id) === req.user.id).map((s) => view(s, room)),
    outgoing: list.filter((s) => String(s.from._id) === req.user.id).map((s) => view(s, room)),
  });
}

export async function requestSwap(req, res) {
  const [duty, room] = await Promise.all([
    Duty.findOne({ _id: req.body.dutyId, roomId: req.user.roomId }),
    Room.findById(req.user.roomId),
  ]);
  const target = await checkSwap(duty, req.user.id, req.body.to, req.user.roomId);
  if (await Swap.exists({ roomId: req.user.roomId, dutyId: duty._id, from: req.user.id, status: 'pending' })) {
    throw httpError(409, 'You already asked someone for this duty');
  }
  const swap = await Swap.create({ roomId: req.user.roomId, date: duty.date, type: duty.type, dutyId: duty._id, from: req.user.id, to: target._id });
  const me = await User.findById(req.user.id);
  await sendToUsers([target._id], { title: 'Duty swap request', body: `${me.name} asks you to take ${labelOf(room, duty.type)} on ${duty.date}.` }).catch(() => {});
  res.status(201).json({ id: swap._id });
}

export async function acceptSwap(req, res) {
  const swap = await Swap.findOne({ _id: req.params.id, roomId: req.user.roomId, status: 'pending' });
  if (!swap) throw httpError(404, 'Request not found');
  if (String(swap.to) !== req.user.id) throw httpError(403, 'This request is not for you');
  const [duty, room] = await Promise.all([
    Duty.findOne({ _id: swap.dutyId, roomId: req.user.roomId }),
    Room.findById(req.user.roomId),
  ]);
  await checkSwap(duty, swap.from, swap.to, req.user.roomId);
  await applySwap(duty, swap.from, swap.to);
  swap.status = 'accepted';
  await swap.save();
  await Swap.updateMany({ roomId: req.user.roomId, dutyId: swap.dutyId, status: 'pending' }, { status: 'cancelled' });
  const me = await User.findById(req.user.id);
  await sendToUsers([swap.from], { title: 'Swap accepted', body: `${me.name} will do ${labelOf(room, swap.type)} on ${swap.date}.` }).catch(() => {});
  res.json({ ok: true });
}

export async function declineSwap(req, res) {
  const swap = await Swap.findOne({ _id: req.params.id, roomId: req.user.roomId, status: 'pending' });
  if (!swap) throw httpError(404, 'Request not found');
  if (String(swap.to) !== req.user.id) throw httpError(403, 'This request is not for you');
  swap.status = 'declined';
  await swap.save();
  const [me, room] = await Promise.all([User.findById(req.user.id), Room.findById(req.user.roomId)]);
  await sendToUsers([swap.from], { title: 'Swap declined', body: `${me.name} cannot take ${labelOf(room, swap.type)} on ${swap.date}.` }).catch(() => {});
  res.json({ ok: true });
}

export async function cancelSwap(req, res) {
  const swap = await Swap.findOne({ _id: req.params.id, roomId: req.user.roomId, status: 'pending', from: req.user.id });
  if (!swap) throw httpError(404, 'Request not found');
  swap.status = 'cancelled';
  await swap.save();
  res.status(204).end();
}

export async function reassign(req, res) {
  if (req.user.role !== 'admin') throw httpError(403, 'Only the admin can do this');
  const [duty, room] = await Promise.all([
    Duty.findOne({ _id: req.params.id, roomId: req.user.roomId }),
    Room.findById(req.user.roomId),
  ]);
  const target = await checkSwap(duty, req.body.from, req.body.to, req.user.roomId);
  await applySwap(duty, req.body.from, target._id);
  await Swap.updateMany({ roomId: req.user.roomId, dutyId: duty._id, status: 'pending' }, { status: 'cancelled' });
  await sendToUsers([target._id, req.body.from], { title: 'Duty changed by admin', body: `${labelOf(room, duty.type)} on ${duty.date} is now ${target.name}'s.` }).catch(() => {});
  res.json({ ok: true });
}
