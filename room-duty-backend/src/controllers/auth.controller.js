import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Room from '../models/Room.js';
import { signToken } from '../middleware/auth.js';
import { httpError } from '../middleware/error.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email || '',
  role: u.role,
  roomId: u.roomId ? String(u.roomId) : null,
  upiId: u.upiId || '',
  phone: u.phone || '',
});

export const publicRoom = (r) =>
  r
    ? {
        id: String(r._id),
        name: r.name,
        code: r.code,
        createdBy: String(r.createdBy),
        fundTarget: r.fundTarget,
        fundCollectorId: r.fundCollectorId ? String(r.fundCollectorId) : null,
        duties: (r.duties || []).map((d) => ({
          key: d.key,
          label: d.label,
          slots: d.slots,
          peopleCount: d.peopleCount,
          rated: d.rated,
          color: d.color,
          deadlines: d.deadlines || {},
        })),
      }
    : null;

export async function register(req, res) {
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2 || name.length > 30) throw httpError(400, 'Name must be 2 to 30 characters');
  if (!EMAIL_RE.test(email)) throw httpError(400, 'Enter a valid email address');
  if (password.length < 4 || password.length > 64) throw httpError(400, 'Password must be at least 4 characters');

  if (await User.exists({ email })) throw httpError(409, 'An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash, role: 'member', roomId: null });
  res.status(201).json({ token: signToken(user), user: publicUser(user), room: null });
}

export async function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw httpError(400, 'Email and password are required');

  const user = await User.findOne({ email });
  const hash = user?.passwordHash || user?.pinHash;
  if (!user || !hash || !(await bcrypt.compare(password, hash))) {
    throw httpError(401, 'Invalid email or password');
  }

  const room = user.roomId ? await Room.findById(user.roomId) : null;
  if (user.roomId && !room) {
    user.roomId = null;
    user.role = 'member';
    await user.save();
  }
  res.json({ token: signToken(user), user: publicUser(user), room: publicRoom(room) });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw httpError(401, 'Account not found');
  const room = user.roomId ? await Room.findById(user.roomId) : null;
  res.json({ user: publicUser(user), room: publicRoom(room) });
}
