// Timing rules for the performance score. Change times here only.
// Done by the deadline = 100. Each minute late takes off PENALTY_PER_MIN points (never below 0).
export const PENALTY_PER_MIN = 2;

export const DEADLINES = {
  water: { day: '13:30' }, // water filling should be done between 1:00 and 1:30 pm
  cook: { lunch: '15:00', dinner: '23:00' }, // lunch ready 2:30 to 3:00 pm, dinner ready 10 to 11 pm
};

// Duties that the other members rate with stars (water is scored by time only).
export const RATED_TYPES = ['cook', 'veg', 'mop'];

// Duties that happen at lunch and at dinner. Everything else is once a day.
export const SLOTS = {
  cook: ['lunch', 'dinner'],
  veg: ['lunch', 'dinner'],
  mop: ['lunch', 'dinner'],
  water: ['day'],
  rest: ['day'],
};

// A person needs at least this many scored duties in the week to be "top performer".
export const MIN_SCORED_FOR_TOP = 3;
