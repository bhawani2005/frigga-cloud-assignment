import Note, { NOTE_PERMISSIONS, USER_PERMISSIONS } from '../models/Note.js';
import User from '../models/User.js';
import { httpError } from '../middleware/error.js';

const idOf = (ref) => String(ref?._id || ref);

/** Ensures the single common note exists for the given room. */
export async function getOrCreateCommonNote(roomId, fallbackUserId) {
  const key = `common:${roomId}`;
  let common = await Note.findOne({ roomId, key });
  if (common) return common;

  const owner =
    (await User.findOne({ roomId, role: 'admin' }).sort({ order: 1 })) ||
    (await User.findOne({ roomId }).sort({ order: 1 }));
  const authorId = owner?._id || fallbackUserId;

  try {
    common = await Note.create({
      roomId,
      key,
      isCommon: true,
      title: 'Common Room Note',
      content: '',
      authorId,
      lastEditedBy: authorId,
      defaultPermission: 'read_write',
      permissions: [],
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    common = await Note.findOne({ roomId, key });
  }
  return common;
}

export function canManageNote(note, user) {
  if (note.isCommon) {
    return user.role === 'admin' || idOf(note.authorId) === String(user.id);
  }
  return idOf(note.authorId) === String(user.id);
}

export function effectivePermission(note, user) {
  if (canManageNote(note, user)) return 'read_write';
  if (note.defaultPermission === 'private') return 'none';

  const specific = note.permissions?.find((p) => idOf(p.userId) === String(user.id));
  if (specific) return specific.permission;

  return note.defaultPermission || 'none';
}

export async function validatePermissionInput({ defaultPermission, permissions }, roomId, ownerId) {
  const result = {};

  if (defaultPermission !== undefined) {
    if (!NOTE_PERMISSIONS.includes(defaultPermission)) {
      throw httpError(400, 'Permission must be private, none, read_only, or read_write');
    }
    result.defaultPermission = defaultPermission;
  }

  if (result.defaultPermission === 'private') {
    result.permissions = [];
    return result;
  }

  if (permissions !== undefined) {
    if (!Array.isArray(permissions)) {
      throw httpError(400, 'permissions must be an array');
    }
    const users = await User.find({ roomId }, '_id');
    const validIds = new Set(users.map((u) => String(u._id)));
    const deduped = new Map();

    for (const entry of permissions) {
      const uid = String(entry?.userId || '');
      const perm = entry?.permission;
      if (!validIds.has(uid)) throw httpError(400, 'Unknown user in permissions list');
      if (!USER_PERMISSIONS.includes(perm)) {
        throw httpError(400, 'User permission must be none, read_only, or read_write');
      }
      if (uid === String(ownerId)) continue;
      deduped.set(uid, perm);
    }

    result.permissions = [...deduped.entries()].map(([userId, permission]) => ({ userId, permission }));
  }

  return result;
}

export function shapeNote(note, user) {
  const myPermission = effectivePermission(note, user);
  const canManage = canManageNote(note, user);

  return {
    id: note._id,
    isCommon: !!note.isCommon,
    title: note.title,
    content: note.content,
    author: {
      id: idOf(note.authorId),
      name: note.authorId?.name || 'Unknown',
    },
    lastEditedBy: note.lastEditedBy
      ? {
          id: idOf(note.lastEditedBy),
          name: note.lastEditedBy?.name || 'Unknown',
        }
      : null,
    myPermission,
    canEdit: myPermission === 'read_write',
    canManage,
    canDelete: !note.isCommon && canManage,
    ...(canManage
      ? {
          defaultPermission: note.defaultPermission,
          permissions: (note.permissions || []).map((p) => ({
            userId: idOf(p.userId),
            name: p.userId?.name || 'Unknown',
            permission: p.permission,
          })),
        }
      : {}),
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}
