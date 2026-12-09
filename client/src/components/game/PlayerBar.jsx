import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import Clock from '@/components/clock/Clock';

export default function PlayerBar({ player, color, ms, active, disconnected, thinking, captured }) {
  return (
    <div className={`my-2 flex items-center justify-between gap-2 border bg-[#0b2428e8] px-3 py-2 transition-colors ${active ? 'border-accent/70' : 'border-[#6a9d8c66]'}`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="font-display text-2xl leading-none" aria-hidden>{player?.isAI ? '♞' : color === 'w' ? '♔' : '♚'}</span>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            {player?.isAI ? (
              <span className="truncate font-semibold tracking-wider">{player.username}</span>
            ) : player ? (
              <Link to={`/u/${player.username}`} className="truncate font-semibold tracking-wide hover:underline">
                {player.username}
              </Link>
            ) : (
              <span className="text-muted">Waiting…</span>
            )}
            {disconnected && (
              <span className="flex items-center gap-1 text-xs text-danger">
                <WifiOff size={12} /> disconnected
              </span>
            )}
            {thinking && <span className="animate-pulse text-xs text-glow">thinking…</span>}
          </div>
          <div className="flex items-center gap-2">
            <small className="text-[10px] uppercase tracking-[0.2em] text-muted">{player?.isAI ? 'The Oracle' : player?.rating ? `${player.rating} Elo` : color === 'w' ? 'White' : 'Black'}</small>
            {captured && (
              <span className="truncate text-sm leading-none text-accent/90" aria-label={`Captured: ${captured}`}>
                {captured}
              </span>
            )}
          </div>
        </div>
      </div>
      {ms !== undefined && ms !== null && <Clock ms={ms} active={active} label={color === 'w' ? 'White' : 'Black'} />}
    </div>
  );
}
