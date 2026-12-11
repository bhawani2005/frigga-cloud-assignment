import cron from 'node-cron';
import { env } from '../config/env.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import Status from '../models/Status.js';
import Duty from '../models/Duty.js';
import { isAway } from '../utils/away.js';
import { leaderboard } from '../services/score.service.js';
import { ensureDuties } from '../services/roster.service.js';
import { sendToUsers } from '../services/notify.service.js';
import { addDays, todayStr, weekStart } from '../utils/dates.js';

function dutyLabel(room, d) {
  const def = room.duties?.find((x) => x.key === d.type);
  const base = def?.label || d.type;
  return def?.slots?.includes('lunch') ? `${base} (lunch and dinner)` : base;
}

async function remindDuties(date, when) {
  const rooms = await Room.find();
  for (const room of rooms) {
    const duties = await ensureDuties(room, date);
    for (const d of duties) {
      if (d.type === 'rest' || d.slot === 'dinner') continue;
      await sendToUsers(d.userIds, { title: `Duty ${when}: ${dutyLabel(room, d)}`, body: `Open ${room.name} in Room Duty to see details.` });
    }
  }
}

async function announceWinner() {
  const today = todayStr();
  const tomorrow = addDays(today, 1);
  const rooms = await Room.find();
  for (const room of rooms) {
    await ensureDuties(room, tomorrow);
    const { top } = await leaderboard(room, weekStart(today));
    const rest = await Duty.findOne({ roomId: room._id, date: tomorrow, type: 'rest' }).populate('userIds', 'name');
    const everyone = await User.find({ roomId: room._id }).distinct('_id');
    if (!everyone.length) continue;
    const body = top
      ? `${top.name} is this week's top performer (${top.score}%).${rest ? ` Sunday rest: ${rest.userIds.map((u) => u.name).join(', ')}.` : ''}`
      : 'Not enough finished duties this week to pick a top performer.';
    await sendToUsers(everyone, { title: `Weekly winner · ${room.name}`, body });
  }
}

async function nudgeStatus() {
  const date = todayStr();
  const rooms = await Room.find();
  for (const room of rooms) {
    const set = await Status.find({ roomId: room._id, date }).distinct('userId');
    const missing = (await User.find({ roomId: room._id, _id: { $nin: set } })).filter((u) => !isAway(u, date)).map((u) => u._id);
    if (missing.length) await sendToUsers(missing, { title: 'Where are you today?', body: 'Set In room, In class or In office.' });
  }
}

export function startReminders() {
  const opts = { timezone: env.tz };
  cron.schedule('0 21 * * *', () => remindDuties(addDays(todayStr(), 1), 'tomorrow').catch(console.error), opts);
  cron.schedule('0 7 * * *', () => remindDuties(todayStr(), 'today').catch(console.error), opts);
  cron.schedule('0 10 * * *', () => nudgeStatus().catch(console.error), opts);
  cron.schedule('5 21 * * 6', () => announceWinner().catch(console.error), opts);
  console.log('Reminder jobs scheduled');
}
