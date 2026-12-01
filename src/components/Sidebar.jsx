import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { initials } from '../data/bmsce';

export default function Sidebar({ links, open, onNavigate }) {
  const { user, logout } = useApp();
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('us_theme') === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('us_theme', theme); } catch { /* ignore unavailable storage */ }
  }, [theme]);

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-mark">U</div>
        <div>
          <div className="brand-name">UniServe</div>
          <div className="brand-sub">BMSCE</div>
        </div>
      </div>

      <nav className="nav">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon size={17} strokeWidth={1.75} /> {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-foot">
        <div className="me">
          <div className="avatar">{initials(user.name)}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
            <div className="small faint">{user.usn || user.title}</div>
          </div>
        </div>
        <button className="btn ghost sm theme-toggle" type="button" onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} aria-pressed={theme === 'dark'}>
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
        <button className="btn sm sidebar-logout" type="button" onClick={logout}>
          <LogOut size={15} /> Log out
        </button>
      </div>
    </aside>
  );
}
