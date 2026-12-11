import Status from '../models/Status.js';
import User from '../models/User.js';
import { isAway } from '../utils/away.js';
import { httpError } from '../middleware/error.js';
import { isValidDate, todayStr } from '../utils/dates.js';

export async function getStatuses(req, res) {
  const date = req.query.date || todayStr();
  if (!isValidDate(date)) throw httpError(400, 'date must be YYYY-MM-DD');
  const [users, statuses] = await Promise.all([
    User.find({ roomId: req.user.roomId }).sort({ order: 1 }),
    Status.find({ roomId: req.user.roomId, date }),
  ]);
  const byUser = new Map(statuses.map((s) => [String(s.userId), s]));
  res.json({
    date,
    members: users.map((u) => {
      const s = byUser.get(String(u._id));
      return {
        userId: u._id,
        name: u.name,
        away: isAway(u, date),
        awayUntil: u.awayUntil,
        location: s?.location ?? null,
        updatedAt: s?.updatedAt ?? null,
      };
    }),
  });
}

export async function setMyStatus(req, res) {
  const { location } = req.body;
  if (!['room', 'class', 'office'].includes(location)) throw httpError(400, 'location must be room, class or office');
  const date = todayStr();
  const s = await Status.findOneAndUpdate(
    { roomId: req.user.roomId, date, userId: req.user.id },
    { location },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.json(s);
}
