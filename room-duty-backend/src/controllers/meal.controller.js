import Meal from '../models/Meal.js';
import Option from '../models/Option.js';
import Vote from '../models/Vote.js';
import User from '../models/User.js';
import { buildState, closeMeal, getOrCreateMeal, isManager, maybeAutoClose } from '../services/meal.service.js';
import { sendToUsers } from '../services/notify.service.js';
import { httpError } from '../middleware/error.js';
import { isValidDate, todayStr } from '../utils/dates.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const clean = (s, min, max, what) => {
  const v = String(s || '').trim().replace(/\s+/g, ' ');
  if (v.length < min || v.length > max) throw httpError(400, `${what} must be ${min} to ${max} characters`);
  return v;
};

async function load(id, roomId) {
  const meal = await Meal.findOne({ _id: id, roomId });
  if (!meal) throw httpError(404, 'Meal not found');
  return meal;
}
const notClosed = (meal) => { if (meal.phase === 'closed') throw httpError(409, 'Voting is closed'); };
const needManager = (meal, user) => { if (!isManager(meal, user)) throw httpError(403, 'Only the cooks can do this'); };
const reply = async (res, meal, user) => res.json(await buildState(meal, user));

export async function getMeal(req, res) {
  const date = req.query.date || todayStr();
  const mealType = req.query.type;
  if (!isValidDate(date)) throw httpError(400, 'date must be YYYY-MM-DD');
  if (!['lunch', 'dinner'].includes(mealType)) throw httpError(400, 'type must be lunch or dinner');
  const meal = await getOrCreateMeal(req.user.roomId, date, mealType);
  await maybeAutoClose(meal);
  await reply(res, meal, req.user);
}

export async function addItem(req, res) {
  const meal = await load(req.params.id, req.user.roomId); needManager(meal, req.user); notClosed(meal);
  const name = cap(clean(req.body.name, 2, 30, 'Item'));
  if (!meal.items.some((i) => i.toLowerCase() === name.toLowerCase())) meal.items.push(name);
  await meal.save();
  await reply(res, meal, req.user);
}

export async function removeItem(req, res) {
  const meal = await load(req.params.id, req.user.roomId); needManager(meal, req.user); notClosed(meal);
  meal.items = meal.items.filter((i) => i.toLowerCase() !== String(req.body.name || '').toLowerCase());
  await meal.save();
  await reply(res, meal, req.user);
}

export async function addOption(req, res) {
  const meal = await load(req.params.id, req.user.roomId); notClosed(meal);
  const name = cap(clean(req.body.name, 2, 60, 'Dish'));
  const exists = await Option.exists({ mealId: meal._id, name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
  if (exists) throw httpError(409, 'That dish is already in the list');
  await Option.create({ mealId: meal._id, name, source: req.body.source === 'suggested' ? 'suggested' : 'custom', suggestedBy: req.user.id });
  await reply(res, meal, req.user);
}

export async function removeOption(req, res) {
  const meal = await load(req.params.id, req.user.roomId); notClosed(meal);
  const option = await Option.findOne({ _id: req.params.optionId, mealId: meal._id });
  if (!option) throw httpError(404, 'Dish not found');
  if (!isManager(meal, req.user) && String(option.suggestedBy) !== req.user.id) throw httpError(403, 'You can remove only your own idea');
  await Promise.all([option.deleteOne(), Vote.deleteMany({ optionId: option._id })]);
  await reply(res, meal, req.user);
}

export async function openVoting(req, res) {
  const meal = await load(req.params.id, req.user.roomId); needManager(meal, req.user);
  if (meal.phase !== 'listing') throw httpError(409, 'Voting already started');
  if ((await Option.countDocuments({ mealId: meal._id })) < 2) throw httpError(400, 'Add at least 2 dishes first');
  meal.phase = 'voting';
  await meal.save();
  const ids = await User.find({ roomId: req.user.roomId }).distinct('_id');
  sendToUsers(ids, { title: `Vote: what to cook for ${meal.mealType}?`, body: 'Open Room Duty and pick a dish.' }).catch(console.error);
  await reply(res, meal, req.user);
}

export async function vote(req, res) {
  const meal = await load(req.params.id, req.user.roomId);
  if (meal.phase !== 'voting') throw httpError(409, meal.phase === 'closed' ? 'Voting is closed' : 'Voting has not started yet');
  const option = await Option.findOne({ _id: req.body.optionId, mealId: meal._id });
  if (!option) throw httpError(404, 'Dish not found');
  await Vote.findOneAndUpdate({ mealId: meal._id, userId: req.user.id }, { optionId: option._id }, { upsert: true, setDefaultsOnInsert: true });
  await maybeAutoClose(meal);
  await reply(res, meal, req.user);
}

export async function close(req, res) {
  const meal = await load(req.params.id, req.user.roomId); needManager(meal, req.user);
  if (meal.phase !== 'voting') throw httpError(409, 'Voting is not open');
  if (req.body.optionId) {
    const option = await Option.findOne({ _id: req.body.optionId, mealId: meal._id });
    if (!option) throw httpError(404, 'Dish not found');
    await closeMeal(meal, option._id);
  } else {
    await maybeAutoClose(meal, true);
    if (meal.phase !== 'closed') throw httpError(409, 'No clear winner yet. Pick a dish to decide.');
  }
  await reply(res, meal, req.user);
}
