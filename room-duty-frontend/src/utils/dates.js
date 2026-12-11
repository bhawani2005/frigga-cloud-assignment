const pad = (n) => String(n).padStart(2, '0');
export const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toStr(new Date());
export const addDays = (s, n) => { const d = new Date(`${s}T00:00:00`); d.setDate(d.getDate() + n); return toStr(d); };
export const dayNum = (s) => new Date(`${s}T00:00:00`).getDate();
export const longDay = (s) => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long' });
export const range = (a, b) => {
  const f = (s, o) => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', o);
  return `${f(a, { day: 'numeric' })} to ${f(b, { day: 'numeric', month: 'short' })}`;
};
