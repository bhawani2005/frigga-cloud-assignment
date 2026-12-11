import mongoose from 'mongoose';

export const DUTY_SLOTS = ['lunch', 'dinner', 'day'];

const dutySchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    date: { type: String, required: true }, // YYYY-MM-DD in the room's timezone
    type: { type: String, required: true, trim: true }, // room duty key or 'rest'
    slot: { type: String, enum: DUTY_SLOTS, default: 'day' },
    userIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    status: { type: String, enum: ['pending', 'done', 'rest'], default: 'pending' },
    doneAt: { type: Date, default: null },
    doneBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    timeScore: { type: Number, default: null },
    ratings: [{ _id: false, userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, stars: { type: Number, min: 1, max: 5 } }],
  },
  { timestamps: true }
);

dutySchema.index({ roomId: 1, date: 1, type: 1, slot: 1 }, { unique: true });

export default mongoose.model('Duty', dutySchema);
