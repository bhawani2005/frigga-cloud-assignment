import Note from '../models/Note.js';
import { httpError } from '../middleware/error.js';
import {
  canManageNote,
  effectivePermission,
  getOrCreateCommonNote,
  shapeNote,
  validatePermissionInput,
} from '../services/note.service.js';

const populateNote = (query) =>
  query
    .populate('authorId', 'name')
    .populate('lastEditedBy', 'name')
    .populate('permissions.userId', 'name');

function validateTitle(raw) {
  const title = String(raw || '').trim();
  if (title.length < 1 || title.length > 120) throw httpError(400, 'Title must be 1 to 120 characters');
  return title;
}

function validateContent(raw) {
  if (raw == null) return '';
  if (typeof raw !== 'string') throw httpError(400, 'Content must be text');
  if (raw.length > 50000) throw httpError(400, 'Content is too long (max 50,000 characters)');
  return raw;
}

export async function listNotes(req, res) {
  await getOrCreateCommonNote(req.user.roomId, req.user.id);
  const all = await populateNote(Note.find({ roomId: req.user.roomId }).sort({ isCommon: -1, updatedAt: -1 }));
  const visible = all
    .filter((n) => effectivePermission(n, req.user) !== 'none')
    .map((n) => shapeNote(n, req.user));
  res.json({ notes: visible });
}

export async function getNote(req, res) {
  const note = await populateNote(Note.findOne({ _id: req.params.id, roomId: req.user.roomId }));
  if (!note) throw httpError(404, 'Note not found');
  if (effectivePermission(note, req.user) === 'none') throw httpError(403, 'You do not have access to this note');
  res.json(shapeNote(note, req.user));
}

export async function createNote(req, res) {
  const title = validateTitle(req.body.title);
  const content = validateContent(req.body.content);
  const perm = await validatePermissionInput(
    {
      defaultPermission: req.body.defaultPermission ?? 'private',
      permissions: req.body.permissions ?? [],
    },
    req.user.roomId,
    req.user.id
  );

  const created = await Note.create({
    roomId: req.user.roomId,
    isCommon: false,
    title,
    content,
    authorId: req.user.id,
    lastEditedBy: req.user.id,
    defaultPermission: perm.defaultPermission,
    permissions: perm.permissions || [],
  });

  const note = await populateNote(Note.findById(created._id));
  res.status(201).json(shapeNote(note, req.user));
}

export async function updateNote(req, res) {
  const note = await Note.findOne({ _id: req.params.id, roomId: req.user.roomId });
  if (!note) throw httpError(404, 'Note not found');

  const perm = effectivePermission(note, req.user);
  if (perm === 'none') throw httpError(403, 'You do not have access to this note');
  if (perm !== 'read_write') throw httpError(403, 'You only have read-only access to this note');

  const manager = canManageNote(note, req.user);
  const wantsPerms = req.body.defaultPermission !== undefined || req.body.permissions !== undefined;
  if (wantsPerms) {
    if (!manager) throw httpError(403, 'Only the note author can change permissions');
    const nextDefault = req.body.defaultPermission ?? note.defaultPermission;
    if (nextDefault === 'private' && req.body.defaultPermission === undefined && req.body.permissions?.length) {
      throw httpError(400, 'Switch visibility off Private before assigning per-user permissions');
    }
    const parsed = await validatePermissionInput(
      { defaultPermission: req.body.defaultPermission, permissions: req.body.permissions },
      req.user.roomId,
      note.authorId
    );
    if (parsed.defaultPermission !== undefined) note.defaultPermission = parsed.defaultPermission;
    if (parsed.permissions !== undefined) note.permissions = parsed.permissions;
  }

  let contentChanged = false;
  if (req.body.title !== undefined) {
    if (note.isCommon && !manager) throw httpError(403, 'Only the admin can rename the common note');
    note.title = validateTitle(req.body.title);
    contentChanged = true;
  }
  if (req.body.content !== undefined) {
    note.content = validateContent(req.body.content);
    contentChanged = true;
  }
  if (contentChanged) note.lastEditedBy = req.user.id;

  await note.save();
  const populated = await populateNote(Note.findById(note._id));
  res.json(shapeNote(populated, req.user));
}

export async function updatePermissions(req, res) {
  const note = await Note.findOne({ _id: req.params.id, roomId: req.user.roomId });
  if (!note) throw httpError(404, 'Note not found');
  if (!canManageNote(note, req.user)) throw httpError(403, 'Only the note author can manage permissions');

  const nextDefault = req.body.defaultPermission ?? note.defaultPermission;
  if (nextDefault === 'private' && req.body.defaultPermission === undefined && req.body.permissions?.length) {
    throw httpError(400, 'Switch visibility off Private before assigning per-user permissions');
  }

  const parsed = await validatePermissionInput(
    { defaultPermission: req.body.defaultPermission, permissions: req.body.permissions },
    req.user.roomId,
    note.authorId
  );
  if (parsed.defaultPermission !== undefined) note.defaultPermission = parsed.defaultPermission;
  if (parsed.permissions !== undefined) note.permissions = parsed.permissions;

  await note.save();
  const populated = await populateNote(Note.findById(note._id));
  res.json(shapeNote(populated, req.user));
}

export async function deleteNote(req, res) {
  const note = await Note.findOne({ _id: req.params.id, roomId: req.user.roomId });
  if (!note) throw httpError(404, 'Note not found');
  if (note.isCommon) throw httpError(400, 'The common note cannot be deleted');
  if (!canManageNote(note, req.user)) throw httpError(403, 'Only the note author can delete this note');
  await note.deleteOne();
  res.status(204).end();
}
