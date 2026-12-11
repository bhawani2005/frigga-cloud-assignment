import admin from 'firebase-admin';
import { env } from './env.js';

let messaging = null;

/** Returns Firebase Cloud Messaging, or null when Firebase is not configured. */
export function getMessaging() {
  if (messaging) return messaging;
  if (!env.firebaseServiceAccountBase64) return null;
  const json = JSON.parse(Buffer.from(env.firebaseServiceAccountBase64, 'base64').toString('utf8'));
  admin.initializeApp({ credential: admin.credential.cert(json) });
  messaging = admin.messaging();
  return messaging;
}
