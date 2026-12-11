import mongoose from 'mongoose';

export const NOTE_PERMISSIONS = ['private', 'none', 'read_only', 'read_write'];
export const USER_PERMISSIONS = ['none', 'read_only', 'read_write'];

const userPermSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    permission: { type: String, enum: USER_PERMISSIONS, required: true },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    key: { type: String, unique: true, sparse: true }, // `common:${roomId}` for the room's shared note
    isCommon: { type: Boolean, default: false },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    content: { type: String, default: '', maxlength: 50000 },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    defaultPermission: { type: String, enum: NOTE_PERMISSIONS, default: 'private' },
    permissions: { type: [userPermSchema], default: [] },
  },
  { timestamps: true }
);

noteSchema.index({ roomId: 1, isCommon: -1, updatedAt: -1 });

export default mongoose.model('Note', noteSchema);
