/** True when the member is away (gone home) on that date (YYYY-MM-DD). */
export const isAway = (u, date) => !!u.away && (!u.awayUntil || date <= u.awayUntil);
