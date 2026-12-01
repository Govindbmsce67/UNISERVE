import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from '../components/Sidebar';

// One layout used by all three roles; only the links differ.
export default function AppLayout({ links }) {
  const [open, setOpen] = useState(false);
  const studentTheme = links[0]?.to === '/student';
  return (
    <div className={`shell${studentTheme ? ' student-shell' : ''}`}>
      <Sidebar links={links} open={open} onNavigate={() => setOpen(false)} />
      <div className="main">
        <div className="topbar">
          <strong>UniServe</strong>
          <button className="btn ghost sm" onClick={() => setOpen((o) => !o)} aria-label="Menu"><Menu size={18} /></button>
        </div>
        <div className="content"><Outlet /></div>
      </div>
    </div>
  );
}
