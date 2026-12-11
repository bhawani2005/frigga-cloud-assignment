// Usage: npm run test-push [name]   Sends a test notification to that member (default: Ankit).
import { connectDb } from '../config/db.js';
import User from '../models/User.js';
import { sendToUsers } from '../services/notify.service.js';

const name = process.argv[2] || 'Ankit';
await connectDb();
const u = await User.findOne({ name: new RegExp(`^${name}$`, 'i') });
if (!u) { console.log('No such member'); process.exit(1); }
console.log(`${u.name} has ${u.fcmTokens?.length || 0} device(s) registered`);
await sendToUsers([u._id], { title: 'Room Duty test', body: 'Notifications are working 🎉' });
console.log('Sent. Check your screen.');
process.exit(0);
