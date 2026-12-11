import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
import User from './models/User.js';

const clients = new Set();

/** GET /api/live?token=... : keeps an SSE stream open scoped to the user's room. */
export async function liveStream(req, res) {
  let roomId = null;
  try {
    const payload = jwt.verify(String(req.query.token || ''), env.jwtSecret);
    const user = await User.findById(payload.sub, 'roomId');
    if (!user) return res.status(401).end();
    roomId = user.roomId ? String(user.roomId) : null;
  } catch {
    return res.status(401).end();
  }
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  const client = { res, roomId };
  clients.add(client);
  const beat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(beat);
    clients.delete(client);
  });
}

/** Tells open apps in the same room that something changed. */
export function broadcast(roomId) {
  for (const c of clients) {
    if (!roomId || !c.roomId || c.roomId === String(roomId)) {
      c.res.write('event: changed\ndata: 1\n\n');
    }
  }
}

export function broadcastOnWrite(req, res, next) {
  if (req.method !== 'GET') {
    res.on('finish', () => {
      if (res.statusCode < 400) broadcast(req.user?.roomId);
    });
  }
  next();
}
