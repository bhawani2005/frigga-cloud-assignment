import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import User from './models/User.js';
import Room from './models/Room.js';
import Duty from './models/Duty.js';
import Meal from './models/Meal.js';
import Status from './models/Status.js';
import Note from './models/Note.js';
import app from './app.js';
import { startReminders } from './jobs/reminders.js';
import { startMenuJobs } from './jobs/menu.js';

await connectDb();
await Promise.all([
  User.syncIndexes(),
  Room.syncIndexes(),
  Duty.syncIndexes(),
  Meal.syncIndexes(),
  Status.syncIndexes(),
  Note.syncIndexes(),
]);
app.listen(env.port, () => console.log(`API running on port ${env.port}`));
startReminders();
startMenuJobs();
