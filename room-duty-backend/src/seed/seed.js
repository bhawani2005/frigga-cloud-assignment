import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import User from '../models/User.js';

// Order matters: it decides each person's place in the weekly duty rotation.
const MEMBERS = ['Abijit', 'Ankit', 'Bhawani', 'Sudip', 'Papun', 'Dinesh'];
const ADMIN = 'Ankit';

await connectDb();
for (const [order, name] of MEMBERS.entries()) {
  await User.updateOne({ name }, { $setOnInsert: { name, order, role: name === ADMIN ? 'admin' : 'member' } }, { upsert: true });
}
console.log('Seeded members:', MEMBERS.join(', '));
await mongoose.disconnect();
