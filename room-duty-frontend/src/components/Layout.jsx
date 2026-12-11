import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { startLive } from '../lib/live.js';
import { Home, CalendarDays, Utensils, Wallet, FileText, Users } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/roster', label: 'Roster', icon: CalendarDays },
  { to: '/menu', label: 'Menu', icon: Utensils },
  { to: '/money', label: 'Money', icon: Wallet },
  { to: '/notes', label: 'Notes', icon: FileText },
  { to: '/team', label: 'Team', icon: Users },
];

export default function Layout() {
  useEffect(() => startLive(), []);
  return (
    <div className="app">
      <main className="page"><Outlet /></main>
      <nav className="nav">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            <Icon size={22} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
