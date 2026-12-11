import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Login required' });
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: 'Account not found, please login again' });
    req.user = {
      id: String(user._id),
      name: user.name,
      role: user.role,
      roomId: user.roomId ? String(user.roomId) : null,
    };
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please login again' });
  }
}

export function requireRoom(req, res, next) {
  if (!req.user?.roomId) {
    return res.status(403).json({ message: 'Please create or join a room first' });
  }
  next();
}

export const signToken = (user) =>
  jwt.sign(
    { role: user.role, roomId: user.roomId ? String(user.roomId) : null },
    env.jwtSecret,
    { subject: String(user._id), expiresIn: '30d' }
  );
