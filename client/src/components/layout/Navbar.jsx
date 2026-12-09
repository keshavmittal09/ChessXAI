import { useState } from 'react';
import PieceIcon from '@/components/board/PieceIcon';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Maximize, Menu, Volume2, VolumeX, X } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import { post } from '@/lib/api';

const tabCls = ({ isActive }) =>
  `group flex flex-col items-center border-b px-3 py-1.5 transition-colors ${isActive ? 'border-b-2 border-glow text-[#d6ffea]' : 'border-sage/30 text-text/85 hover:border-accent hover:text-white'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const { sound, toggle } = useSettings();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  // Realm names from the design, each with a plain label underneath.
  const links = [
    { to: '/play', label: 'The Battlefield', hint: 'Play' },
    { to: '/ai', label: 'The Oracle', hint: 'vs AI' },
    ...(user ? [{ to: '/puzzles', label: 'The Trials', hint: 'Puzzles' }] : []),
    { to: '/leaderboard', label: 'Hall of Legends', hint: 'Leaderboard' },
    ...(user ? [{ to: `/u/${user.username}`, label: 'Your Legacy', hint: 'Profile' }] : []),
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Command Centre', hint: 'Admin' }] : []),
  ];

  async function doLogout() {
    await post('/auth/logout').catch(() => {});
    logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-accent/15" style={{ background: 'linear-gradient(#081b20f0, #081b20c0)', backdropFilter: 'blur(8px)' }}>
      <nav className="mx-auto flex max-w-[1400px] items-center gap-3 px-3 py-2.5 sm:px-[3vw]" aria-label="Main">
        <Link to="/" className="mr-2 flex shrink-0 items-center gap-2 text-sm font-bold tracking-[0.4em]" title="Back to the journey">
          <PieceIcon code="wN" className="h-6 w-6" /> ENDGAME
        </Link>
        <div className="hidden flex-1 flex-wrap items-end justify-center gap-1 lg:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to !== '/ai'} className={tabCls}>
              <span className="text-[12px] tracking-wider">{l.label}</span>
              <span className="text-[9px] uppercase tracking-[0.25em] text-muted group-hover:text-accent">{l.hint}</span>
            </NavLink>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => toggle('sound')} className="cursor-pointer p-2 text-muted hover:text-white" aria-label={sound ? 'Mute sounds' : 'Unmute sounds'} title={sound ? 'Mute sounds' : 'Unmute sounds'}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} className="hidden cursor-pointer p-2 text-muted hover:text-white sm:block" aria-label="Toggle fullscreen" title="Fullscreen">
            <Maximize size={17} />
          </button>
          {user ? (
            <>
              <span className="hidden text-xs tracking-[0.2em] text-muted sm:inline">{user.username.toUpperCase()}</span>
              <button onClick={doLogout} className="realm-btn !px-3 !py-2 !text-[11px]">Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="realm-btn !px-3 !py-2 !text-[11px]">Login / Join</Link>
            </>
          )}
          <button className="cursor-pointer p-2 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="grid grid-cols-2 gap-1 border-t border-accent/15 px-3 py-2 lg:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to !== '/ai'} className={tabCls} onClick={() => setOpen(false)}>
              <span className="text-[12px] tracking-wider">{l.label}</span>
              <span className="text-[9px] uppercase tracking-[0.25em] text-muted">{l.hint}</span>
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
}
