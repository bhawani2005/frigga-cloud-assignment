import Contribution from '../models/Contribution.js';
import Expense, { CATEGORIES } from '../models/Expense.js';
import Room from '../models/Room.js';
import Settlement from '../models/Settlement.js';
import User from '../models/User.js';
import { balancesFor, netBalances, settlePlan, netBetween, splitEqually, toPaise, toRupees } from '../services/money.service.js';
import { sendToUsers } from '../services/notify.service.js';
import { httpError } from '../middleware/error.js';
import { todayStr } from '../utils/dates.js';
import { withLock, withOptionalTransaction } from '../utils/locks.js';

const inr = (paise) => `₹${toRupees(paise).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const MAX_PAISE = 10_00_000 * 100;

async function isFundManager(req, room) {
  if (req.user.role === 'admin') return true;
  if (room?.fundCollectorId && String(room.fundCollectorId) === req.user.id) return true;
  return false;
}

export async function listExpenses(req, res) {
  const [expenses, room] = await Promise.all([
    Expense.find({ roomId: req.user.roomId }).sort({ createdAt: -1 }).limit(30).populate('paidBy', 'name'),
    Room.findById(req.user.roomId, 'fundCollectorId'),
  ]);
  const fundMgr = await isFundManager(req, room);
  res.json(
    expenses.map((e) => ({
      id: e._id,
      title: e.title,
      category: e.category,
      amount: toRupees(e.amount),
      paidBy: { id: e.paidBy._id, name: e.paidBy.name },
      fromFund: !!e.fromFund,
      splitCount: e.splits.length,
      myShare: toRupees(e.splits.find((s) => String(s.userId) === req.user.id)?.share || 0),
      date: e.date,
      canDelete: e.fromFund
        ? fundMgr
        : req.user.role === 'admin' || String(e.createdBy) === req.user.id || String(e.paidBy._id) === req.user.id,
    }))
  );
}

export async function addExpense(req, res) {
  const title = String(req.body.title || '').trim().replace(/\s+/g, ' ');
  if (title.length < 2 || title.length > 60) throw httpError(400, 'Title must be 2 to 60 characters');
  const amount = toPaise(req.body.amount);
  if (!Number.isFinite(amount) || amount < 100 || amount > MAX_PAISE) throw httpError(400, 'Enter an amount between ₹1 and ₹10,00,000');
  const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'other';

  if (req.body.fromFund) {
    const expense = await withLock(`fund:${req.user.roomId}`, () =>
      withOptionalTransaction(async (session) => {
        const room = await Room.findById(req.user.roomId).session(session);
        if (!(await isFundManager(req, room))) {
          throw httpError(403, 'Only the admin or fund collector can spend from the room fund');
        }
        const [contribs, spent] = await Promise.all([
          Contribution.find({ roomId: req.user.roomId, status: { $ne: 'marked' } }).session(session),
          Expense.find({ roomId: req.user.roomId, fromFund: true }).session(session),
        ]);
        const available = contribs.reduce((s, c) => s + c.amount, 0) - spent.reduce((s, e) => s + e.amount, 0);
        if (amount > available) {
          throw httpError(400, `Insufficient room fund balance (available: ${inr(Math.max(0, available))})`);
        }
        const [created] = await Expense.create(
          [{ roomId: req.user.roomId, title, amount, category, paidBy: req.user.id, splits: [], fromFund: true, createdBy: req.user.id, date: todayStr() }],
          session ? { session } : {}
        );
        return created;
      })
    );
    return res.status(201).json({ id: expense._id });
  }

  const users = await User.find({ roomId: req.user.roomId });
  const valid = new Set(users.map((u) => String(u._id)));
  const paidBy = String(req.body.paidBy || req.user.id);
  if (!valid.has(paidBy)) throw httpError(400, 'Unknown payer');
  const ids = [...new Set((req.body.splitWith?.length ? req.body.splitWith : [...valid]).map(String))];
  if (!ids.length || ids.some((id) => !valid.has(id))) throw httpError(400, 'Pick who shares this expense');

  const splits = splitEqually(amount, ids);
  const expense = await Expense.create({ roomId: req.user.roomId, title, amount, category, paidBy, splits, createdBy: req.user.id, date: todayStr() });

  const payer = users.find((u) => String(u._id) === paidBy);
  const others = splits.filter((s) => String(s.userId) !== paidBy && String(s.userId) !== req.user.id);
  for (const s of others) {
    sendToUsers([s.userId], { title: `${payer.name} paid for ${title}`, body: `Your share is ${inr(s.share)}` }).catch(console.error);
  }
  res.status(201).json({ id: expense._id });
}

export async function deleteExpense(req, res) {
  const [e, room] = await Promise.all([
    Expense.findOne({ _id: req.params.id, roomId: req.user.roomId }),
    Room.findById(req.user.roomId, 'fundCollectorId'),
  ]);
  if (!e) throw httpError(404, 'Expense not found');
  if (e.fromFund) {
    if (!(await isFundManager(req, room))) throw httpError(403, 'Only the admin or fund collector can delete a fund expense');
  } else if (req.user.role !== 'admin' && String(e.createdBy) !== req.user.id && String(e.paidBy) !== req.user.id) {
    throw httpError(403, 'Only the person who added it can delete it');
  }
  await e.deleteOne();
  res.status(204).end();
}

export async function getBalances(req, res) {
  res.json(await balancesFor(req.user.roomId, req.user.id));
}

export async function markPaid(req, res) {
  const amount = toPaise(req.body.amount);
  const to = String(req.body.to || '');
  if (!(amount >= 100)) throw httpError(400, 'Enter a valid amount');
  const receiver = await User.findOne({ _id: to, roomId: req.user.roomId });
  if (!receiver || to === req.user.id) throw httpError(400, 'Pick who you paid');

  const s = await withLock(`settle:${req.user.roomId}:${req.user.id}:${to}`, () =>
    withOptionalTransaction(async (session) => {
      const owes = await netBetween(req.user.roomId, req.user.id, to);
      const pending = await Settlement.find({ roomId: req.user.roomId, from: req.user.id, to, status: 'marked' }).session(session);
      const waiting = pending.reduce((sum, p) => sum + p.amount, 0);
      if (amount + waiting > owes) {
        throw httpError(400, `You owe ${receiver.name} only ${inr(Math.max(0, owes - waiting))} more`);
      }
      const [created] = await Settlement.create(
        [{ roomId: req.user.roomId, from: req.user.id, to, amount }],
        session ? { session } : {}
      );
      return created;
    })
  );

  const me = await User.findById(req.user.id);
  sendToUsers([to], { title: `${me.name} says they paid you ${inr(amount)}`, body: 'Open Money to confirm.' }).catch(console.error);
  res.status(201).json({ id: s._id });
}

export async function confirmPayment(req, res) {
  const s = await Settlement.findOneAndUpdate(
    { _id: req.params.id, roomId: req.user.roomId, to: req.user.id, status: 'marked' },
    { status: 'confirmed' },
    { new: true }
  );
  if (!s) {
    const existing = await Settlement.findOne({ _id: req.params.id, roomId: req.user.roomId });
    if (!existing) throw httpError(404, 'Payment not found');
    if (String(existing.to) !== req.user.id) throw httpError(403, 'Only the receiver can confirm');
    throw httpError(409, `Already ${existing.status}`);
  }
  sendToUsers([s.from], { title: 'Payment confirmed', body: `${inr(s.amount)} received. You are settled up.` }).catch(console.error);
  res.json({ ok: true });
}

export async function rejectPayment(req, res) {
  const s = await Settlement.findOneAndUpdate(
    { _id: req.params.id, roomId: req.user.roomId, to: req.user.id, status: 'marked' },
    { status: 'rejected' },
    { new: true }
  );
  if (!s) {
    const existing = await Settlement.findOne({ _id: req.params.id, roomId: req.user.roomId });
    if (!existing) throw httpError(404, 'Payment not found');
    if (String(existing.to) !== req.user.id) throw httpError(403, 'Only the receiver can reject');
    throw httpError(409, `Already ${existing.status}`);
  }
  sendToUsers([s.from], { title: 'Payment not received', body: `${inr(s.amount)} was not received. Please check and try again.` }).catch(console.error);
  res.json({ ok: true });
}

export async function cancelPayment(req, res) {
  const s = await Settlement.findOneAndDelete({ _id: req.params.id, roomId: req.user.roomId, from: req.user.id, status: 'marked' });
  if (!s) {
    const existing = await Settlement.findOne({ _id: req.params.id, roomId: req.user.roomId });
    if (!existing) throw httpError(404, 'Payment not found');
    if (String(existing.from) !== req.user.id) throw httpError(403, 'Only you can cancel your payment');
    throw httpError(409, `Already ${existing.status}`);
  }
  res.status(204).end();
}

export async function remind(req, res) {
  const target = await User.findOne({ _id: req.body.userId, roomId: req.user.roomId });
  if (!target) throw httpError(404, 'Member not found');
  const net = await netBetween(req.user.roomId, target._id, req.user.id);
  if (net <= 0) throw httpError(400, 'They do not owe you anything');
  const me = await User.findById(req.user.id);
  await sendToUsers([target._id], { title: `${me.name} sent a reminder`, body: `You owe ${inr(net)}. Open Money to pay.` });
  res.json({ ok: true });
}

export async function clearAll(req, res) {
  if (req.user.role !== 'admin') throw httpError(403, 'Only the admin can clear all expenses');
  await Promise.all([
    Expense.deleteMany({ roomId: req.user.roomId, fromFund: { $ne: true } }),
    Settlement.deleteMany({ roomId: req.user.roomId }),
  ]);
  res.status(204).end();
}

export async function getSummary(req, res) {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : todayStr().slice(0, 7);
  const [expenses, users, nets] = await Promise.all([
    Expense.find({ roomId: req.user.roomId, date: { $regex: `^${month}` }, fromFund: { $ne: true } }),
    User.find({ roomId: req.user.roomId }).sort({ order: 1 }),
    netBalances(req.user.roomId),
  ]);
  const byCategory = {};
  const people = new Map(users.map((u) => [String(u._id), { userId: String(u._id), name: u.name, paid: 0, share: 0 }]));
  let total = 0;
  for (const e of expenses) {
    total += e.amount;
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    const payer = people.get(String(e.paidBy));
    if (payer) payer.paid += e.amount;
    for (const s of e.splits) {
      const p = people.get(String(s.userId));
      if (p) p.share += s.share;
    }
  }
  res.json({
    month,
    total: toRupees(total),
    count: expenses.length,
    byCategory: Object.entries(byCategory).map(([category, v]) => ({ category, total: toRupees(v) })).sort((a, b) => b.total - a.total),
    people: [...people.values()].map((p) => ({ ...p, paid: toRupees(p.paid), share: toRupees(p.share) })),
    settle: settlePlan(nets),
  });
}
