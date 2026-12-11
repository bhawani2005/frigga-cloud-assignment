import { useEffect } from 'react';
import { getToken } from '../api/client.js';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
let timer;

/** Opens the live stream; every change by anyone fires a "rd-live" event (debounced). */
export function startLive() {
  const token = getToken();
  if (!token || typeof EventSource === 'undefined') return () => {};
  const es = new EventSource(`${BASE}/live?token=${encodeURIComponent(token)}`);
  es.addEventListener('changed', () => {
    clearTimeout(timer);
    timer = setTimeout(() => window.dispatchEvent(new Event('rd-live')), 300);
  });
  return () => es.close();
}

/** Runs `fn` whenever someone changes something. */
export function useLive(fn) {
  useEffect(() => {
    window.addEventListener('rd-live', fn);
    return () => window.removeEventListener('rd-live', fn);
  }, [fn]);
}
