import Contribution from '../models/Contribution.js';
import Expense from '../models/Expense.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { httpError } from '../middleware/error.js';
import { toPaise, toRupees } from '../services/money.service.js';
import { sendToUsers } from '../services/notify.service.js';
import { todayStr } from '../utils/dates.js';
import { withLock, withOptionalTransaction } from '../utils/locks.js';

const DEFAULT_TARGET = 1000_00;
const inr = (paise) => `₹${toRupees(paise).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const admin = (req) => { if (req.user.role !== 'admin') throw httpError(403, 'Only the admin can do this'); };
const sum = (xs) => xs.reduce((s, x) => s + x.amount, 0);

async function getRoom(roomId) {
  const room = await Room.findById(roomId);
  if (!room) throw httpError(404, 'Room not found');
  return room;
}

async function collectorId(room) {
  if (room.fundCollectorId && (await User.exists({ _id: room.fundCollectorId, roomId: room._id }))) {
    return String(room.fundCollectorId);
  }
  const fallback =
    (await User.findOne({ roomId: room._id, role: 'admin' })) ||
    (await User.findOne({ roomId: room._id }).sort({ order: 1 }));
  return String(fallback?._id || '');
}

async function requireCollector(req, room) {
  if (String(await collectorId(room)) !== req.user.id) {
    throw httpError(403, 'Only the fund collector can do this');
  }
}

export async function getFund(req, res) {
  const month = todayStr().slice(0, 7);
  const room = await getRoom(req.user.roomId);
  let [contribs, spent, users, cid] = await Promise.all([
    Contribution.find({ roomId: room._id }).sort({ createdAt: -1 }).populate('userId', 'name'),
    Expense.find({ roomId: room._id, fromFund: true }).sort({ createdAt: -1 }).populate('paidBy', 'name'),
    User.find({ roomId: room._id }).sort({ order: 1 }),
    collectorId(room),
  ]);
  const t = room.fundTarget ?? DEFAULT_TARGET;
  const waiting = contribs.filter((c) => c.status === 'marked');
  contribs = contribs.filter((c) => c.status !== 'marked');
  const thisMonth = contribs.filter((c) => c.month === month);
  const spentMonth = spent.filter((e) => e.date.startsWith(month));
  const name = new Map(users.map((u) => [String(u._id), u.name]));
  res.json({
    month,
    target: toRupees(t),
    collector: { id: cid, name: name.get(cid) || '', upiId: users.find((u) => String(u._id) === cid)?.upiId || '' },
    waiting: waiting.map((c) => ({ id: c._id, userId: String(c.userId._id), name: c.userId.name, amount: toRupees(c.amount) })),
    balance: toRupees(sum(contribs) - sum(spent)),
    collected: toRupees(sum(thisMonth)),
    spentThisMonth: toRupees(sum(spentMonth)),
    members: users.map((u) => {
      const mine = (c) => String(c.userId._id || c.userId) === String(u._id);
      const paid = sum(thisMonth.filter(mine));
      const pending = sum(waiting.filter((c) => c.month === month && mine(c)));
      const ids = thisMonth.filter(mine).map((c) => c._id);
      return { userId: String(u._id), name: u.name, lastId: ids[0] || null, paid: toRupees(paid), pending: toRupees(pending), due: toRupees(Math.max(0, t - paid)) };
    }),
    recent: [
      ...contribs.slice(0, 10).map((c) => ({ id: c._id, kind: 'in', title: `${c.userId.name} added`, amount: toRupees(c.amount), date: c.createdAt })),
      ...spent.slice(0, 10).map((e) => ({ id: e._id, kind: 'out', title: e.title, amount: toRupees(e.amount), date: e.createdAt, by: e.paidBy?.name })),
    ].sort((a, b) => b.date - a.date).slice(0, 10),
  });
}

export async function markFundPaid(req, res) {
  const month = todayStr().slice(0, 7);
  const c = await withLock(`fund:${req.user.roomId}`, () =>
    withOptionalTransaction(async (session) => {
      const room = await Room.findById(req.user.roomId).session(session);
      if (!room) throw httpError(404, 'Room not found');
      const t = room.fundTarget ?? DEFAULT_TARGET;
      const mine = await Contribution.find({ roomId: room._id, month, userId: req.user.id }).session(session);
      const due = t - sum(mine);
      const amount = req.body.amount ? toPaise(req.body.amount) : due;
      if (!(amount >= 100) || amount > due) {
        throw httpError(400, due > 0 ? `You can pay up to ${inr(due)} this month` : 'You have already paid this month');
      }
      const cid = await collectorId(room);
      if (cid === req.user.id) throw httpError(400, 'You collect the fund, ask the admin to mark it');
      const [created] = await Contribution.create(
        [{ roomId: room._id, userId: req.user.id, amount, month, status: 'marked', createdBy: req.user.id }],
        session ? { session } : {}
      );
      return { created, cid };
    })
  );
  const me = await User.findById(req.user.id);
  sendToUsers([c.cid], { title: 'Fund payment to verify', body: `${me.name} says they paid ${inr(c.created.amount)} to the room fund. Please check and confirm.` }).catch(() => {});
  res.status(201).json({ id: c.created._id });
}

export async function confirmFundPayment(req, res) {
  const room = await getRoom(req.user.roomId);
  await requireCollector(req, room);
  const c = await Contribution.findOneAndUpdate({ _id: req.params.id, roomId: room._id, status: 'marked' }, { status: 'confirmed' });
  if (!c) throw httpError(404, 'Payment not found');
  sendToUsers([c.userId], { title: 'Fund payment confirmed', body: `${inr(c.amount)} received for the room fund. Thanks!` }).catch(() => {});
  res.json({ ok: true });
}

export async function rejectFundPayment(req, res) {
  const room = await getRoom(req.user.roomId);
  await requireCollector(req, room);
  const c = await Contribution.findOneAndDelete({ _id: req.params.id, roomId: room._id, status: 'marked' });
  if (!c) throw httpError(404, 'Payment not found');
  sendToUsers([c.userId], { title: 'Fund payment not received', body: `${inr(c.amount)} was not received. Please check and pay again.` }).catch(() => {});
  res.json({ ok: true });
}

export async function addContribution(req, res) {
  const room = await getRoom(req.user.roomId);
  await requireCollector(req, room);
  const user = await User.findOne({ _id: req.body.userId, roomId: room._id });
  if (!user) throw httpError(404, 'Member not found');
  const amount = req.body.amount ? toPaise(req.body.amount) : (room.fundTarget ?? DEFAULT_TARGET);
  if (!(amount >= 100) || amount > 10_00_000 * 100) throw httpError(400, 'Enter a valid amount');
  const c = await Contribution.create({ roomId: room._id, userId: user._id, amount, month: todayStr().slice(0, 7), createdBy: req.user.id });
  sendToUsers([user._id], { title: 'Fund payment received', body: `${inr(amount)} added to the room fund.` }).catch(() => {});
  res.status(201).json({ id: c._id });
}

export async function resetMonth(req, res) {
  const room = await getRoom(req.user.roomId);
  await requireCollector(req, room);
  const r = await Contribution.deleteMany({ roomId: room._id, month: todayStr().slice(0, 7) });
  res.json({ removed: r.deletedCount });
}

export async function deleteContribution(req, res) {
  const room = await getRoom(req.user.roomId);
  await requireCollector(req, room);
  await Contribution.deleteOne({ _id: req.params.id, roomId: room._id });
  res.status(204).end();
}

export async function setCollector(req, res) {
  admin(req);
  const room = await getRoom(req.user.roomId);
  const user = await User.findOne({ _id: req.body.userId, roomId: room._id });
  if (!user) throw httpError(404, 'Member not found');
  room.fundCollectorId = user._id;
  await room.save();
  sendToUsers([user._id], { title: 'You collect the room fund', body: 'Members will give their monthly fund money to you.' }).catch(() => {});
  res.json({ collector: { id: String(user._id), name: user.name } });
}

export async function setTarget(req, res) {
  admin(req);
  const room = await getRoom(req.user.roomId);
  const amount = toPaise(req.body.amount);
  if (!(amount >= 100)) throw httpError(400, 'Enter a valid amount');
  room.fundTarget = amount;
  await room.save();
  res.json({ target: toRupees(amount) });
}

export async function remindFund(req, res) {
  const room = await getRoom(req.user.roomId);
  await requireCollector(req, room);
  const month = todayStr().slice(0, 7);
  const t = room.fundTarget ?? DEFAULT_TARGET;
  const contribs = await Contribution.find({ roomId: room._id, month, status: { $ne: 'marked' } });
  const users = await User.find({ roomId: room._id });
  const due = users.filter((u) => sum(contribs.filter((c) => String(c.userId) === String(u._id))) < t).map((u) => u._id);
  if (due.length) await sendToUsers(due, { title: 'Room fund due', body: `Please pay ${inr(t)} to the room fund for this month.` });
  res.json({ reminded: due.length });
}
