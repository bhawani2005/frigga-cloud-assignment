import { useEffect } from 'react';
import { getToken } from '../api/client.js';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
let timer;

function notifyChanged() {
  clearTimeout(timer);
  timer = setTimeout(() => window.dispatchEvent(new Event('rd-live')), 300);
}

/** Opens an authenticated SSE stream using Authorization header (never puts JWT in URL). */
export function startLive() {
  const token = getToken();
  if (!token || typeof fetch === 'undefined') return () => {};

  let aborted = false;
  let ctrl = null;
  let retryTimer = null;

  const connect = async () => {
    if (aborted) return;
    ctrl = new AbortController();
    try {
      const res = await fetch(`${BASE}/live`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        if (res.status === 401) return;
        throw new Error(`SSE ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (!aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const frames = buf.split('\n\n');
        buf = frames.pop() || '';
        for (const frame of frames) {
          if (frame.includes('event: changed')) notifyChanged();
        }
      }
    } catch {
      /* reconnect below unless aborted */
    }
    if (!aborted) retryTimer = setTimeout(connect, 3000);
  };

  connect();

  return () => {
    aborted = true;
    clearTimeout(retryTimer);
    ctrl?.abort();
  };
}

/** Runs `fn` whenever someone changes something. */
export function useLive(fn) {
  useEffect(() => {
    window.addEventListener('rd-live', fn);
    return () => window.removeEventListener('rd-live', fn);
  }, [fn]);
}
