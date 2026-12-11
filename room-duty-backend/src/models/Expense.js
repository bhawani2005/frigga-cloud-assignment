import mongoose from 'mongoose';

export const CATEGORIES = ['groceries', 'veg', 'trip', 'food', 'other'];

// Money is stored in paise (integers) so splits never drift.
const expenseSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true }, // paise
    category: { type: String, enum: CATEGORIES, default: 'other' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    splits: [{ _id: false, userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, share: Number }], // share in paise
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fromFund: { type: Boolean, default: false }, // paid from the shared room fund, nobody owes anybody
    date: { type: String, required: true },
  },
  { timestamps: true }
);

expenseSchema.index({ roomId: 1, createdAt: -1 });

export default mongoose.model('Expense', expenseSchema);
