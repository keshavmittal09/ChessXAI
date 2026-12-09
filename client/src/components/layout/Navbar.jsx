import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Crown, Menu, Volume2, VolumeX, X } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import { post } from '@/lib/api';

const linkCls = ({ isActive }) => `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-surface-2 text-white' : 'text-muted hover:text-white'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const { sound, toggle } = useSettings();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const links = [
    { to: '/', label: 'Play' },
    { to: '/ai', label: 'vs AI' },
    { to: '/leaderboard', label: 'Leaderboard' },
    ...(user ? [{ to: '/puzzles', label: 'Puzzles' }, { to: `/u/${user.username}`, label: 'Profile' }] : []),
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  async function doLogout() {
    await post('/auth/logout').catch(() => {});
    logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-bg/95 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2" aria-label="Main">
        <Link to="/" className="mr-3 flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <Crown className="text-accent" size={22} />
          <span>
            End<span className="text-accent">Game</span>
          </span>
        </Link>
        <div className="hidden flex-1 items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className={linkCls}>
              {l.label}
            </NavLink>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => toggle('sound')} className="rounded-md p-2 text-muted hover:text-white" aria-label={sound ? 'Mute sounds' : 'Unmute sounds'}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          {user ? (
            <>
              <span className="hidden text-sm text-muted sm:inline">{user.username}</span>
              <button onClick={doLogout} className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-surface-2">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-md px-3 py-1.5 text-sm text-muted hover:text-white">Log in</Link>
              <Link to="/signup" className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-black">Sign up</Link>
            </>
          )}
          <button className="p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="flex flex-col gap-1 border-t border-line/60 px-3 py-2 md:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className={linkCls} onClick={() => setOpen(false)}>
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
}
