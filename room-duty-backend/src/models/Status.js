import mongoose from 'mongoose';

// One document per user per day. No document means "Not set" for that day.
const statusSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    date: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    location: { type: String, enum: ['room', 'class', 'office'], required: true },
  },
  { timestamps: true }
);

statusSchema.index({ roomId: 1, date: 1, userId: 1 }, { unique: true });

export default mongoose.model('Status', statusSchema);
