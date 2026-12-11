import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    pinHash: { type: String, default: null }, // legacy compatibility
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null, index: true },
    order: { type: Number, default: 0 }, // position in the room's duty rotation
    upiId: { type: String, default: '' },
    phone: { type: String, default: '' },
    away: { type: Boolean, default: false }, // gone home / not in the room
    awayUntil: { type: String, default: '' }, // YYYY-MM-DD last away day; empty = until they come back
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    fcmTokens: { type: [String], default: [] }, // one per device/browser
  },
  { timestamps: true }
);

userSchema.index({ roomId: 1, order: 1 });

export default mongoose.model('User', userSchema);
