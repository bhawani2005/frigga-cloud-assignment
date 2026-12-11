import mongoose from 'mongoose';

const voteSchema = new mongoose.Schema(
  {
    mealId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meal', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    optionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Option', required: true },
  },
  { timestamps: true }
);

voteSchema.index({ mealId: 1, userId: 1 }, { unique: true }); // one vote per person per meal

export default mongoose.model('Vote', voteSchema);
