import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import User from '../models/User.js';

export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
export const toRupees = (paise) => paise / 100;

export function splitEqually(total, ids) {
  const base = Math.floor(total / ids.length);
  let rest = total - base * ids.length;
  return ids.map((userId) => ({ userId, share: base + (rest-- > 0 ? 1 : 0) }));
}

async function loadDebts(roomId) {
  const [expenses, settlements] = await Promise.all([
    Expense.find({ roomId }),
    Settlement.find({ roomId, status: 'confirmed' }),
  ]);
  const debt = new Map();
  const titles = new Map();
  const add = (a, b, n) => debt.set(`${a}>${b}`, (debt.get(`${a}>${b}`) || 0) + n);

  for (const e of expenses) {
    for (const s of e.splits) {
      if (String(s.userId) === String(e.paidBy)) continue;
      add(s.userId, e.paidBy, s.share);
      const k = `${s.userId}>${e.paidBy}`;
      titles.set(k, [...(titles.get(k) || []), e.title]);
    }
  }
  for (const s of settlements) add(s.from, s.to, -s.amount);
  return { debt, titles };
}

export async function netBetween(roomId, a, b) {
  const { debt } = await loadDebts(roomId);
  return (debt.get(`${a}>${b}`) || 0) - (debt.get(`${b}>${a}`) || 0);
}

export async function balancesFor(roomId, meId) {
  const [{ debt, titles }, users, pending] = await Promise.all([
    loadDebts(roomId),
    User.find({ roomId }).sort({ order: 1 }),
    Settlement.find({ roomId, status: 'marked', $or: [{ from: meId }, { to: meId }] }),
  ]);
  const me = String(meId);
  const name = new Map(users.map((u) => [String(u._id), u]));
  const owe = [];
  const owed = [];

  for (const u of users) {
    const id = String(u._id);
    if (id === me) continue;
    const net = (debt.get(`${me}>${id}`) || 0) - (debt.get(`${id}>${me}`) || 0);
    if (net > 0) {
      const waiting = pending.filter((p) => String(p.from) === me && String(p.to) === id).reduce((s, p) => s + p.amount, 0);
      const why = [...new Set(titles.get(`${me}>${id}`) || [])].slice(0, 2).join(', ');
      owe.push({ userId: id, name: u.name, upiId: u.upiId, amount: toRupees(net), waiting: toRupees(waiting), for: why });
    } else if (net < 0) {
      owed.push({ userId: id, name: u.name, amount: toRupees(-net) });
    }
  }

  const totalOwe = owe.reduce((s, x) => s + x.amount, 0);
  const totalGet = owed.reduce((s, x) => s + x.amount, 0);
  const round = (n) => Math.round(n * 100) / 100;
  return {
    totalOwe: round(totalOwe),
    totalGet: round(totalGet),
    net: round(totalOwe - totalGet),
    owe,
    owed,
    incoming: pending.filter((p) => String(p.to) === me).map((p) => ({ id: p._id, userId: String(p.from), name: name.get(String(p.from))?.name, amount: toRupees(p.amount) })),
    outgoing: pending.filter((p) => String(p.from) === me).map((p) => ({ id: p._id, userId: String(p.to), name: name.get(String(p.to))?.name, amount: toRupees(p.amount) })),
  };
}

export async function netBalances(roomId) {
  const [{ debt }, users] = await Promise.all([loadDebts(roomId), User.find({ roomId }).sort({ order: 1 })]);
  return users.map((u) => {
    let net = 0;
    for (const o of users) {
      if (String(o._id) === String(u._id)) continue;
      net += (debt.get(`${o._id}>${u._id}`) || 0) - (debt.get(`${u._id}>${o._id}`) || 0);
    }
    return { userId: String(u._id), name: u.name, net };
  });
}

export function settlePlan(nets) {
  const owe = nets.filter((n) => n.net < 0).map((n) => ({ ...n, left: -n.net })).sort((a, b) => b.left - a.left);
  const get = nets.filter((n) => n.net > 0).map((n) => ({ ...n, left: n.net })).sort((a, b) => b.left - a.left);
  const plan = [];
  let i = 0, j = 0;
  while (i < owe.length && j < get.length) {
    const pay = Math.min(owe[i].left, get[j].left);
    if (pay > 0) plan.push({ from: { id: owe[i].userId, name: owe[i].name }, to: { id: get[j].userId, name: get[j].name }, amount: toRupees(pay) });
    owe[i].left -= pay;
    get[j].left -= pay;
    if (owe[i].left === 0) i++;
    if (get[j].left === 0) j++;
  }
  return plan;
}
