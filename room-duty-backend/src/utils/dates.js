import { env } from '../config/env.js';

/** Today's date as YYYY-MM-DD in the room's timezone. */
export function todayStr(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: env.tz }).format(now);
}

export function addDays(dateStr, n) {
  const t = Date.parse(`${dateStr}T00:00:00Z`) + n * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay();
}

export const isValidDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

/** Monday of the week that contains dateStr (Sunday counts as the end of the week). */
export function weekStart(dateStr) {
  const day = weekday(dateStr);
  return addDays(dateStr, day === 0 ? -6 : 1 - day);
}

/** Converts a wall-clock time in `tz` (e.g. 2026-11-26 18:00 Asia/Kolkata) to a real Date. */
export function zonedToDate(dateStr, timeStr, tz) {
  const guess = new Date(`${dateStr}T${timeStr}:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(guess);
  const g = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(g.year, g.month - 1, g.day, g.hour === '24' ? 0 : g.hour, g.minute, g.second);
  return new Date(guess.getTime() - (asUtc - guess.getTime()));
}

/** Current date and hour in the room's timezone. */
export function nowInTz(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: env.tz, hour: '2-digit', hour12: false }).format(now)) % 24;
  return { date: todayStr(now), hour };
}
