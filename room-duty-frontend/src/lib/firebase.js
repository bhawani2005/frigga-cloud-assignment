import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { api } from '../api/client.js';

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const pushConfigured = () => !!cfg.apiKey || !!window.NATIVE_FCM_TOKEN;

/** Asks permission, gets this device's FCM token and saves it on the server. Call from a button tap. */
export async function enablePush() {
  // Inside the Android app (WebView) the app hands us a native FCM token.
  if (window.NATIVE_FCM_TOKEN) { await api.post('/users/me/fcm-token', { token: window.NATIVE_FCM_TOKEN }); return window.NATIVE_FCM_TOKEN; }
  if (!pushConfigured() || !(await isSupported())) throw new Error('Push is not available on this device');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications were blocked');
  await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${new URLSearchParams(cfg)}`);
  const reg = await navigator.serviceWorker.ready; // wait until the worker is active
  const messaging = getMessaging(initializeApp(cfg));
  // Messages that arrive while the app tab is open are not shown by the browser, so show them ourselves.
  onMessage(messaging, (m) => reg.showNotification(m.notification?.title || 'Room Duty', { body: m.notification?.body, icon: '/icon.svg' }));
  const token = await getToken(messaging, { vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error('Could not get a push token');
  await api.post('/users/me/fcm-token', { token });
  return token;
}
