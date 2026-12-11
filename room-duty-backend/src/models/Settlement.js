import mongoose from 'mongoose';

// "from" says they paid "to". It only counts once "to" confirms.
const settlementSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true }, // paise
    status: { type: String, enum: ['marked', 'confirmed', 'rejected'], default: 'marked' },
  },
  { timestamps: true }
);

settlementSchema.index({ roomId: 1, to: 1, status: 1 });
settlementSchema.index({ roomId: 1, from: 1, status: 1 });

export default mongoose.model('Settlement', settlementSchema);
