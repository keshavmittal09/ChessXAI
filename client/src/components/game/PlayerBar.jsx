import { Link } from 'react-router-dom';
import { Bot, WifiOff } from 'lucide-react';
import Clock from '@/components/clock/Clock';

export default function PlayerBar({ player, color, ms, active, disconnected, thinking, captured }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <span className={`h-3.5 w-3.5 shrink-0 rounded-sm border border-line ${color === 'w' ? 'bg-white' : 'bg-black'}`} aria-hidden />
        {player?.isAI ? (
          <span className="flex items-center gap-1 truncate font-semibold">
            <Bot size={16} className="text-accent" /> {player.username}
          </span>
        ) : player ? (
          <Link to={`/u/${player.username}`} className="truncate font-semibold hover:underline">
            {player.username}
          </Link>
        ) : (
          <span className="text-muted">Waiting…</span>
        )}
        {player?.rating && <span className="text-sm text-muted">({player.rating})</span>}
        {disconnected && (
          <span className="flex items-center gap-1 text-xs text-danger">
            <WifiOff size={12} /> disconnected
          </span>
        )}
        {thinking && <span className="animate-pulse text-xs text-accent">thinking…</span>}
        {captured && <span className="truncate text-sm text-muted" aria-label="Captured pieces">{captured}</span>}
      </div>
      {ms !== undefined && ms !== null && <Clock ms={ms} active={active} label={color === 'w' ? 'White' : 'Black'} />}
    </div>
  );
}
