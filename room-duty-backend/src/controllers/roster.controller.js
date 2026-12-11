import Duty from '../models/Duty.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { ensureDuties } from '../services/roster.service.js';
import { shape } from './duty.controller.js';
import { httpError } from '../middleware/error.js';
import { addDays, isValidDate, todayStr, weekStart } from '../utils/dates.js';

const SLOT_ORDER = ['lunch', 'dinner', 'day'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export async function getWeek(req, res) {
  const date = req.query.date || todayStr();
  if (!isValidDate(date)) throw httpError(400, 'date must be YYYY-MM-DD');

  const room = await Room.findById(req.user.roomId);
  if (!room) throw httpError(404, 'Room not found');

  const start = weekStart(date);
  const dates = DAY_NAMES.map((_, i) => addDays(start, i));
  for (const d of dates) await ensureDuties(room, d);

  const order = [...room.duties.map((d) => d.key), 'rest'];
  const [duties, users] = await Promise.all([
    Duty.find({ roomId: room._id, date: { $in: dates } }).populate('userIds', 'name'),
    User.find({ roomId: room._id }, 'name').sort({ order: 1 }),
  ]);

  const roomStartDate = room.createdAt ? todayStr(room.createdAt) : start;
  const days = dates.map((d, i) => ({
    date: d,
    name: DAY_NAMES[i],
    beforeRoom: d < roomStartDate,
    planned: duties.some((x) => x.date === d),
    duties: duties
      .filter((x) => x.date === d)
      .sort((a, b) => {
        const ai = order.indexOf(a.type);
        const bi = order.indexOf(b.type);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot);
      })
      .map((x) => shape(x, req.user.id, room)),
  }));

  res.json({
    start,
    sunday: addDays(start, 6),
    roomStartDate,
    members: users.map((u) => ({ id: String(u._id), name: u.name })),
    days,
  });
}
