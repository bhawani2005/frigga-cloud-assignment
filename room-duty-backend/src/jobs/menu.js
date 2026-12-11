import cron from 'node-cron';
import Meal from '../models/Meal.js';
import { maybeAutoClose } from '../services/meal.service.js';

/** Every 5 minutes: close votes whose time is up (a tie stays open for the cook to decide). */
export function startMenuJobs() {
  cron.schedule('*/5 * * * *', async () => {
    const due = await Meal.find({ phase: 'voting', closesAt: { $lte: new Date() } });
    for (const meal of due) await maybeAutoClose(meal).catch(console.error);
  });
  console.log('Menu jobs scheduled');
}
