import crypto from 'node:crypto';
import Room, { DEFAULT_ROOM_DUTIES } from '../models/Room.js';
import User from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { httpError } from '../middleware/error.js';
import { replanFrom } from '../services/roster.service.js';
import { sendToUsers } from '../services/notify.service.js';
import { todayStr } from '../utils/dates.js';
import { publicRoom, publicUser } from './auth.controller.js';

const COLORS = ['pink', 'green', 'blue', 'amber', 'violet', 'teal', 'rose', 'indigo'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

async function generateRoomCode() {
  for (let attempt = 0; attempt < 15; attempt++) {
    let code = '';
    for (let i = 0; i < 8; i++) code += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
    if (!(await Room.exists({ code }))) return code;
  }
  throw httpError(500, 'Could not generate a room code, try again');
}

function slugifyKey(label, fallbackIndex) {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  if (!base || base === 'rest') return `duty_${fallbackIndex + 1}`;
  return base;
}

export function normalizeDuties(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw httpError(400, 'Add at least 1 duty for the room');
  }
  if (raw.length > 15) throw httpError(400, 'Maximum 15 duties per room');

  const usedKeys = new Set(['rest']);
  return raw.map((item, idx) => {
    const label = String(item?.label || '').trim().replace(/\s+/g, ' ');
    if (label.length < 2 || label.length > 40) {
      throw httpError(400, 'Each duty name must be 2 to 40 characters');
    }

    let key = String(item?.key || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (key === 'rest') throw httpError(400, 'The rest duty key is reserved');
    if (!key || usedKeys.has(key)) {
      const base = slugifyKey(label, idx);
      key = base;
      let suffix = 2;
      while (usedKeys.has(key)) key = `${base}_${suffix++}`;
    }
    usedKeys.add(key);

    const isTwoSlot =
      item?.frequency === 'twice' ||
      (Array.isArray(item?.slots) && item.slots.includes('lunch') && item.slots.includes('dinner'));
    const slots = isTwoSlot ? ['lunch', 'dinner'] : ['day'];

    const peopleCount = Math.min(10, Math.max(1, parseInt(item?.peopleCount ?? 1, 10) || 1));
    const rated = item?.rated !== false;
    const color = COLORS.includes(item?.color) ? item.color : COLORS[idx % COLORS.length];

    const deadlines = {};
    if (item?.deadlines) {
      for (const s of slots) {
        const val = String(item.deadlines[s] || '').trim();
        if (/^\d{2}:\d{2}$/.test(val)) deadlines[s] = val;
      }
    }

    return { key, label, slots, peopleCount, rated, color, deadlines };
  });
}

export async function createRoom(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw httpError(401, 'Account not found');
  if (user.roomId) throw httpError(409, 'Leave your current room before creating a new one');

  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 50) throw httpError(400, 'Room name must be 2 to 50 characters');

  const duties = req.body.duties ? normalizeDuties(req.body.duties) : DEFAULT_ROOM_DUTIES;
  const code = await generateRoomCode();

  const room = await Room.create({
    name,
    code,
    createdBy: user._id,
    fundCollectorId: user._id,
    duties,
  });

  user.roomId = room._id;
  user.role = 'admin';
  user.order = 0;
  user.away = false;
  user.awayUntil = '';
  await user.save();

  res.status(201).json({ token: signToken(user), user: publicUser(user), room: publicRoom(room) });
}

export async function joinRoom(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw httpError(401, 'Account not found');
  if (user.roomId) throw httpError(409, 'Leave your current room before joining another');

  const code = String(req.body.code || '').trim().toUpperCase();
  if (!code) throw httpError(400, 'Enter a room code');

  const room = await Room.findOne({ code });
  if (!room) throw httpError(404, 'Room not found. Check the room code and try again.');

  const last = await User.findOne({ roomId: room._id }).sort({ order: -1 });
  user.roomId = room._id;
  user.role = 'member';
  user.order = (last?.order ?? -1) + 1;
  user.away = false;
  user.awayUntil = '';
  await user.save();

  await replanFrom(todayStr(), room._id);

  const others = await User.find({ roomId: room._id, _id: { $ne: user._id } }).distinct('_id');
  if (others.length) {
    sendToUsers(others, {
      title: `${user.name} joined ${room.name}`,
      body: 'Duties were split automatically across members.',
    }).catch(() => {});
  }

  res.json({ token: signToken(user), user: publicUser(user), room: publicRoom(room) });
}

export async function getMyRoom(req, res) {
  const room = await Room.findById(req.user.roomId);
  if (!room) throw httpError(404, 'Room not found');
  res.json(publicRoom(room));
}

export async function updateRoomDuties(req, res) {
  if (req.user.role !== 'admin') throw httpError(403, 'Only the room admin can modify duties');
  const room = await Room.findById(req.user.roomId);
  if (!room) throw httpError(404, 'Room not found');

  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 50) throw httpError(400, 'Room name must be 2 to 50 characters');
    room.name = name;
  }
  if (req.body.duties !== undefined) {
    room.duties = normalizeDuties(req.body.duties);
  }
  await room.save();

  await replanFrom(todayStr(), room._id);

  const others = await User.find({ roomId: room._id, _id: { $ne: req.user.id } }).distinct('_id');
  if (others.length) {
    sendToUsers(others, {
      title: 'Room duties updated',
      body: `${room.name} duties were modified and re-planned.`,
    }).catch(() => {});
  }

  res.json(publicRoom(room));
}

export async function leaveRoom(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw httpError(401, 'Account not found');
  if (!user.roomId) throw httpError(400, 'You are not in a room');

  const oldRoomId = user.roomId;
  const wasAdmin = user.role === 'admin';

  user.roomId = null;
  user.role = 'member';
  user.order = 0;
  user.away = false;
  user.awayUntil = '';
  await user.save();

  const remaining = await User.find({ roomId: oldRoomId }).sort({ order: 1 });
  if (remaining.length > 0) {
    if (wasAdmin && !remaining.some((u) => u.role === 'admin')) {
      remaining[0].role = 'admin';
      await remaining[0].save();
    }
    const room = await Room.findById(oldRoomId);
    if (room && String(room.fundCollectorId) === String(user._id)) {
      const nextAdmin = remaining.find((u) => u.role === 'admin') || remaining[0];
      room.fundCollectorId = nextAdmin._id;
      await room.save();
    }
    await replanFrom(todayStr(), oldRoomId);
  }

  res.json({ token: signToken(user), user: publicUser(user), room: null });
}
