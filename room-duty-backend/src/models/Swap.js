import mongoose from 'mongoose';

const swapSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    date: { type: String, required: true },
    type: { type: String, required: true }, // room duty key
    dutyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Duty', required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'accepted', 'declined', 'cancelled'], default: 'pending' },
  },
  { timestamps: true }
);
export default mongoose.model('Swap', swapSchema);
