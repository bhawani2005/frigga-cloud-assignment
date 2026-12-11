import User from '../models/User.js';
import { httpError } from '../middleware/error.js';
import { isAway } from '../utils/away.js';
import { replanFrom } from '../services/roster.service.js';
import { sendToUsers } from '../services/notify.service.js';
import { isValidDate, todayStr } from '../utils/dates.js';

const shape = (u, today) => ({
  id: u._id,
  name: u.name,
  role: u.role,
  away: isAway(u, today),
  awayUntil: u.awayUntil,
  hasPin: !!(u.passwordHash || u.pinHash),
});

export async function listMembers(req, res) {
  const today = todayStr();
  const users = await User.find({ roomId: req.user.roomId }).sort({ order: 1 });
  res.json(users.map((u) => shape(u, today)));
}

async function tellOthers(roomId, exceptId, body) {
  const ids = await User.find({ roomId, _id: { $ne: exceptId } }).distinct('_id');
  if (ids.length) await sendToUsers(ids, { title: 'Duty roster updated', body }).catch(() => {});
}

export async function setAway(req, res) {
  const user = await User.findOne({ _id: req.params.id, roomId: req.user.roomId });
  if (!user) throw httpError(404, 'Member not found');
  if (String(user._id) !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'Only you or the admin can change this');

  const away = !!req.body.away;
  const until = away ? String(req.body.until || '') : '';
  const today = todayStr();
  if (until && (!isValidDate(until) || until < today)) throw httpError(400, 'Return date must be today or later');

  user.away = away;
  user.awayUntil = until;
  if (away) {
    const left = await User.find({ roomId: req.user.roomId });
    if (left.filter((u) => !isAway(u.id === user.id ? user : u, today)).length < 1) {
      throw httpError(400, 'At least 1 member must stay in the room');
    }
  }
  await user.save();
  await replanFrom(today, req.user.roomId);
  await tellOthers(
    req.user.roomId,
    user._id,
    away ? `${user.name} is away${until ? ` until ${until}` : ''}. Duties were shared again.` : `${user.name} is back. Duties were shared again.`
  );
  res.json(shape(user, today));
}

export async function resetPin(req, res) {
  if (req.user.role !== 'admin') throw httpError(403, 'Only the admin can reset access');
  const user = await User.findOne({ _id: req.params.id, roomId: req.user.roomId });
  if (!user) throw httpError(404, 'Member not found');
  user.pinHash = null;
  await user.save();
  res.json(shape(user, todayStr()));
}
