import mongoose from 'mongoose';

const mealSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    date: { type: String, required: true },
    mealType: { type: String, enum: ['lunch', 'dinner'], required: true },
    cookIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    items: { type: [String], default: [] }, // what we have in the room
    phase: { type: String, enum: ['listing', 'voting', 'closed'], default: 'listing' },
    closesAt: { type: Date },
    winnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Option', default: null },
  },
  { timestamps: true }
);

mealSchema.index({ roomId: 1, date: 1, mealType: 1 }, { unique: true });

export default mongoose.model('Meal', mealSchema);
