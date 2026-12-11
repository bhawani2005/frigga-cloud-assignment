export const SLOT = { lunch: 'Lunch', dinner: 'Dinner', day: 'Day' };

/** Groups a day's duties by type, so cooking shows once with a lunch and a dinner row. */
export function groupDuties(duties) {
  const map = new Map();
  for (const d of duties) {
    if (!map.has(d.type)) map.set(d.type, { type: d.type, userIds: d.userIds, slots: [] });
    map.get(d.type).slots.push(d);
  }
  return [...map.values()];
}
