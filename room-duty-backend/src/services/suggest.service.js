// Simple rules: a dish is suggested when every item it needs is available. No AI involved.
const ALIASES = {
  alu: 'potato', aloo: 'potato', potatoes: 'potato',
  baingan: 'brinjal', eggplant: 'brinjal', baigan: 'brinjal',
  tamatar: 'tomato', tomatoes: 'tomato',
  pyaz: 'onion', pyaaz: 'onion', onions: 'onion',
  matar: 'peas', mutter: 'peas',
  chawal: 'rice', bhat: 'rice',
  okra: 'bhindi', ladyfinger: 'bhindi',
  anda: 'egg', eggs: 'egg',
  gobi: 'cauliflower', patta: 'cabbage',
  flour: 'atta', wheat: 'atta', dal: 'dal', daal: 'dal', lentils: 'dal',
};

const DISHES = [
  ['Aloo-Brinjal curry + Rice', ['potato', 'brinjal', 'rice']],
  ['Aloo-Peas curry + Rice', ['potato', 'peas', 'rice']],
  ['Tomato-Aloo curry + Rice', ['tomato', 'potato', 'rice']],
  ['Aloo bhaja + Rice', ['potato', 'rice']],
  ['Aloo curry + Rice', ['potato', 'rice']],
  ['Brinjal bharta + Rice', ['brinjal', 'rice']],
  ['Brinjal fry + Rice', ['brinjal', 'rice']],
  ['Peas pulao', ['peas', 'rice']],
  ['Tomato rice', ['tomato', 'rice']],
  ['Dal tadka + Rice', ['dal', 'rice']],
  ['Dal fry + Rice', ['dal', 'onion', 'rice']],
  ['Khichdi', ['dal', 'rice']],
  ['Egg curry + Rice', ['egg', 'rice']],
  ['Egg fried rice', ['egg', 'onion', 'rice']],
  ['Bhindi fry + Rice', ['bhindi', 'rice']],
  ['Cabbage sabzi + Rice', ['cabbage', 'rice']],
  ['Cauliflower curry + Rice', ['cauliflower', 'rice']],
  ['Aloo paratha', ['atta', 'potato']],
  ['Roti + Aloo sabzi', ['atta', 'potato']],
  ['Roti + Dal', ['atta', 'dal']],
];

export const normalizeItem = (s) => {
  const k = String(s).trim().toLowerCase().replace(/\s+/g, ' ');
  return ALIASES[k] || k;
};

/** Returns up to `limit` dish names that can be made with the items, using more items first. */
export function suggestDishes(items, limit = 6) {
  const have = new Set(items.map(normalizeItem));
  return DISHES.filter(([, needs]) => needs.every((n) => have.has(n)))
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, limit)
    .map(([name]) => name);
}
