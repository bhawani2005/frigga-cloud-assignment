import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../utils/theme.js';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function ThemeCard() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="card form">
      <b>Appearance</b>
      <div className="seg">
        <button type="button" className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>
          <Sun size={16} /> Light mode
        </button>
        <button type="button" className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>
          <Moon size={16} /> Dark mode
        </button>
      </div>
    </div>
  );
}
