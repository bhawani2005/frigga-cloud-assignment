import Meal from '../models/Meal.js';
import Option from '../models/Option.js';
import Vote from '../models/Vote.js';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ensureDuties } from './roster.service.js';
import { sendToUsers } from './notify.service.js';
import { suggestDishes } from './suggest.service.js';
import { zonedToDate } from '../utils/dates.js';

const CLOSE_AT = { lunch: '11:00', dinner: '18:00' };

export async function getOrCreateMeal(roomId, date, mealType) {
  let meal = await Meal.findOne({ roomId, date, mealType });
  if (meal) return meal;
  const duties = await ensureDuties(roomId, date);
  const cook = duties.find((d) => d.type === 'cook' || d.type.includes('cook'));
  try {
    meal = await Meal.create({
      roomId,
      date,
      mealType,
      cookIds: cook ? cook.userIds : [],
      closesAt: zonedToDate(date, CLOSE_AT[mealType], env.tz),
    });
  } catch (e) {
    if (e.code !== 11000) throw e;
    meal = await Meal.findOne({ roomId, date, mealType });
  }
  return meal;
}

export const isManager = (meal, user) =>
  user.role === 'admin' || meal.cookIds.length === 0 || meal.cookIds.some((c) => String(c) === user.id);

async function tally(meal) {
  const [options, votes] = await Promise.all([
    Option.find({ mealId: meal._id }).sort({ createdAt: 1 }).populate('suggestedBy', 'name'),
    Vote.find({ mealId: meal._id }),
  ]);
  const counts = new Map();
  votes.forEach((v) => counts.set(String(v.optionId), (counts.get(String(v.optionId)) || 0) + 1));
  const max = Math.max(0, ...counts.values());
  const leaders = max > 0 ? options.filter((o) => counts.get(String(o._id)) === max) : [];
  return { options, votes, counts, leaders };
}

export async function closeMeal(meal, optionId) {
  meal.phase = 'closed';
  meal.winnerId = optionId;
  await meal.save();
  const [option, total, ids] = await Promise.all([
    Option.findById(optionId),
    Vote.countDocuments({ mealId: meal._id, optionId }),
    User.find({ roomId: meal.roomId }).distinct('_id'),
  ]);
  await sendToUsers(ids, { title: `Today we cook (${meal.mealType})`, body: `${option.name}  ·  ${total} votes` }).catch(console.error);
}

export async function maybeAutoClose(meal, force = false) {
  if (meal.phase !== 'voting') return meal;
  const [t, total] = await Promise.all([tally(meal), User.countDocuments({ roomId: meal.roomId })]);
  const finished = t.votes.length >= total || (meal.closesAt && meal.closesAt <= new Date()) || force;
  if (finished && t.leaders.length === 1) await closeMeal(meal, t.leaders[0]._id);
  return meal;
}

export async function buildState(meal, user) {
  const [t, total, cooks] = await Promise.all([
    tally(meal),
    User.countDocuments({ roomId: meal.roomId }),
    User.find({ _id: { $in: meal.cookIds }, roomId: meal.roomId }, 'name'),
  ]);
  const mine = t.votes.find((v) => String(v.userId) === user.id);
  const manager = isManager(meal, user);
  const finished = t.votes.length >= total || (meal.closesAt && meal.closesAt <= new Date());
  const options = t.options.map((o) => ({
    id: o._id,
    name: o.name,
    source: o.source,
    by: o.suggestedBy?.name ?? null,
    votes: t.counts.get(String(o._id)) || 0,
    canRemove: meal.phase !== 'closed' && (manager || String(o.suggestedBy?._id) === user.id),
  }));
  const winner = meal.winnerId ? options.find((o) => String(o.id) === String(meal.winnerId)) : null;
  const taken = new Set(options.map((o) => o.name.toLowerCase()));
  return {
    id: meal._id,
    date: meal.date,
    mealType: meal.mealType,
    phase: meal.phase,
    items: meal.items,
    closesAt: meal.closesAt,
    cooks: cooks.map((c) => ({ id: c._id, name: c.name })),
    canManage: manager,
    totalMembers: total,
    totalVoted: t.votes.length,
    tie: meal.phase === 'voting' && finished && t.leaders.length > 1,
    myVote: mine ? mine.optionId : null,
    options,
    winner,
    suggestions: meal.phase === 'closed' ? [] : suggestDishes(meal.items).filter((n) => !taken.has(n.toLowerCase())),
  };
}
