import mongoose from 'mongoose';

// Money a member puts into the shared room fund (paise).
const schema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['marked', 'confirmed'], default: 'confirmed' }, // marked = member says paid, waiting for the collector
    month: { type: String, required: true }, // YYYY-MM it counts for
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
schema.index({ roomId: 1, month: 1, userId: 1 });
export default mongoose.model('Contribution', schema);
