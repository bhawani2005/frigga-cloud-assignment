import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    mealId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meal', required: true, index: true },
    name: { type: String, required: true, trim: true },
    source: { type: String, enum: ['suggested', 'custom'], default: 'custom' },
    suggestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Option', optionSchema);
