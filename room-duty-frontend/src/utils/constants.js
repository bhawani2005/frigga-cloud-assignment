import { Soup, Scissors, Droplet, Sparkles, Moon, Home, BookOpen, Briefcase, ClipboardList } from 'lucide-react';

export const COLOR_PALETTE = {
  pink: { bg: '#FDE2E8', fg: '#BE185D' },
  green: { bg: '#E3F5D0', fg: '#4D7C0F' },
  blue: { bg: '#DBEAFE', fg: '#1D4ED8' },
  amber: { bg: '#FEF0C7', fg: '#B45309' },
  violet: { bg: '#EDE9FE', fg: '#5B21B6' },
  teal: { bg: '#CCFBF1', fg: '#0F766E' },
  rose: { bg: '#FFE4E6', fg: '#BE123C' },
  indigo: { bg: '#E0E7FF', fg: '#3730A3' },
};

export const DEFAULT_DUTIES = [
  { key: 'cook', label: 'Cooking', slots: ['lunch', 'dinner'], peopleCount: 1, rated: true, color: 'pink', deadlines: { lunch: '15:00', dinner: '23:00' } },
  { key: 'veg', label: 'Veg cutting', slots: ['lunch', 'dinner'], peopleCount: 1, rated: true, color: 'green' },
  { key: 'water', label: 'Water filling', slots: ['day'], peopleCount: 1, rated: false, color: 'blue', deadlines: { day: '13:30' } },
  { key: 'mop', label: 'Mopping', slots: ['lunch', 'dinner'], peopleCount: 1, rated: true, color: 'amber' },
];

const BUILTIN_ICONS = {
  cook: Soup,
  veg: Scissors,
  water: Droplet,
  mop: Sparkles,
  rest: Moon,
};

export const DUTY = {
  cook: { label: 'Cooking', icon: Soup, ...COLOR_PALETTE.pink },
  veg: { label: 'Veg cutting', icon: Scissors, ...COLOR_PALETTE.green },
  water: { label: 'Water filling', icon: Droplet, ...COLOR_PALETTE.blue },
  mop: { label: 'Mopping', icon: Sparkles, ...COLOR_PALETTE.amber },
  rest: { label: 'Rest', icon: Moon, ...COLOR_PALETTE.violet },
};

export function getDutyMeta(type, roomDuties = []) {
  if (type === 'rest') return { ...DUTY.rest, letter: 'R' };
  const def = roomDuties?.find((d) => d.key === type);
  if (def) {
    const pal = COLOR_PALETTE[def.color] || DUTY[type] || COLOR_PALETTE.indigo;
    return {
      label: def.label,
      icon: BUILTIN_ICONS[type] || ClipboardList,
      bg: pal.bg,
      fg: pal.fg,
      letter: def.label.trim().charAt(0).toUpperCase() || 'D',
    };
  }
  const fallback = DUTY[type] || { label: type, icon: ClipboardList, ...COLOR_PALETTE.indigo };
  return { ...fallback, letter: fallback.label.trim().charAt(0).toUpperCase() || 'D' };
}

export const LOCATION = {
  room: { label: 'In room', icon: Home, bg: '#DCFCE7', fg: '#166534', dot: '#22C55E' },
  class: { label: 'In class', icon: BookOpen, bg: '#DBEAFE', fg: '#1E40AF', dot: '#3B82F6' },
  office: { label: 'In office', icon: Briefcase, bg: '#EDE9FE', fg: '#5B21B6', dot: '#8B5CF6' },
  none: { label: 'Not set', bg: '#F1F5F9', fg: '#64748B', dot: '#CBD5E1' },
};

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
