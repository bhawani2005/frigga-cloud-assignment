import User from '../models/User.js';
import { getMessaging } from '../config/firebase.js';

const DEAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];

/** Sends a Firebase push notification to every device of the given users. */
export async function sendToUsers(userIds, { title, body, data = {} }) {
  const messaging = getMessaging();
  if (!messaging) {
    console.warn('Firebase not configured, skipping push:', title);
    return;
  }
  const users = await User.find({ _id: { $in: userIds }, 'fcmTokens.0': { $exists: true } });
  for (const user of users) {
    const res = await messaging.sendEachForMulticast({
      tokens: user.fcmTokens,
      notification: { title, body },
      data,
    });
    res.responses.forEach((r) => { if (!r.success) console.warn('Push failed:', r.error?.code, r.error?.message); });
    console.log(`Push "${title}" to ${user.name}: ${res.successCount} sent, ${res.failureCount} failed`);
    const dead = res.responses
      .map((r, i) => (!r.success && DEAD.includes(r.error?.code) ? user.fcmTokens[i] : null))
      .filter(Boolean);
    if (dead.length) await User.updateOne({ _id: user._id }, { $pullAll: { fcmTokens: dead } });
  }
}
