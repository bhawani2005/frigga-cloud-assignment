import Duty from '../models/Duty.js';
import Room from '../models/Room.js';
import { leaderboard } from '../services/score.service.js';
import { httpError } from '../middleware/error.js';
import { addDays, isValidDate, todayStr, weekStart } from '../utils/dates.js';

export async function getLeaderboard(req, res) {
  const date = req.query.date || todayStr();
  if (!isValidDate(date)) throw httpError(400, 'date must be YYYY-MM-DD');
  const room = await Room.findById(req.user.roomId);
  if (!room) throw httpError(404, 'Room not found');
  const start = weekStart(date);
  const board = await leaderboard(room, start);
  const rest = await Duty.findOne({ roomId: room._id, date: addDays(start, 6), type: 'rest' }).populate('userIds', 'name');
  res.json({ ...board, sundayRest: rest ? rest.userIds.map((u) => u.name) : null });
}
