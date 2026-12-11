import mongoose from 'mongoose';

export const DEFAULT_ROOM_DUTIES = [
  { key: 'cook', label: 'Cooking', slots: ['lunch', 'dinner'], peopleCount: 1, rated: true, color: 'pink', deadlines: { lunch: '15:00', dinner: '23:00' } },
  { key: 'veg', label: 'Veg cutting', slots: ['lunch', 'dinner'], peopleCount: 1, rated: true, color: 'green' },
  { key: 'water', label: 'Water filling', slots: ['day'], peopleCount: 1, rated: false, color: 'blue', deadlines: { day: '13:30' } },
  { key: 'mop', label: 'Mopping', slots: ['lunch', 'dinner'], peopleCount: 1, rated: true, color: 'amber' },
];

const roomDutySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true, maxlength: 40 },
    slots: { type: [String], enum: ['lunch', 'dinner', 'day'], default: ['day'] },
    peopleCount: { type: Number, min: 1, max: 10, default: 1 },
    rated: { type: Boolean, default: true },
    color: { type: String, default: 'indigo' },
    deadlines: {
      day: { type: String, default: '' },
      lunch: { type: String, default: '' },
      dinner: { type: String, default: '' },
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    duties: { type: [roomDutySchema], default: () => DEFAULT_ROOM_DUTIES },
    fundTarget: { type: Number, default: 1000_00 }, // paise
    fundCollectorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Room', roomSchema);
