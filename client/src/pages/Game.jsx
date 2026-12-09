import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Eye, Flag, FlipVertical2, Handshake, X, Trophy, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import Board from '@/components/board/Board';
import MoveList from '@/components/movelist/MoveList';
import PlayerBar from '@/components/game/PlayerBar';
import Chat from '@/components/game/Chat';
import ConnectionBadge from '@/components/game/ConnectionBadge';
import ResultModal from '@/components/game/ResultModal';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';
import { useLiveGame } from '@/hooks/useLiveGame';
import { useNow } from '@/hooks/useNow';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import { sounds } from '@/lib/sounds';
import { post } from '@/lib/api';
import { REASON_TEXT } from '@/lib/format';

const CLAIM_MS = 60_000;

export default function Game({ spectate = false }) {
  const { id } = useParams();
  const me = useAuth((s) => s.user);
  const g = useLiveGame(id);
  const { game, live, clockBase } = g;
  const [flipped, setFlipped] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const now = useNow(100, Boolean(live));
  const lowTimeSound = useSettings((s) => s.lowTimeSound);
  const lastBeep = useRef(null);

  const myColor = spectate ? null : game?.yourColor ?? null;
  const bottom = myColor ?? 'w';
  const top = bottom === 'w' ? 'b' : 'w';
  const orientation = (flipped ? top : bottom) === 'w' ? 'white' : 'black';
  const shownBottom = flipped ? top : bottom;
  const shownTop = flipped ? bottom : top;

  // Local clock rendering from the last server snapshot (server is still the referee).
  const clocks = { w: clockBase?.w ?? 0, b: clockBase?.b ?? 0 };
  if (game && clockBase && live && game.clockRunning && !clockBase.frozen) {
    clocks[game.turn] = Math.max(0, clockBase[game.turn] - (now - clockBase.at));
  }

  useEffect(() => {
    if (!myColor || !live || !lowTimeSound || game?.turn !== myColor) return;
    const s = Math.ceil(clocks[myColor] / 1000);
    if (s <= 10 && s > 0 && lastBeep.current !== s) {
      lastBeep.current = s;
      sounds.lowTime();
    }
  });

  useEffect(() => {
    if (g.over && !g.over.silent) setShowResult(true);
  }, [g.over]);

  if (g.notFound) return <p className="p-8 text-center text-muted">Game not found. <Link className="text-accent" to="/">Back to lobby</Link></p>;
  if (!game) return <Spinner label="Loading game" />;

  const player = (c) => (c === 'w' ? game.white : game.black);
  const oppColor = myColor === 'w' ? 'b' : 'w';
  const oppAway = myColor && g.presence?.[oppColor] && !g.presence[oppColor].connected ? g.presence[oppColor].since : null;
  const claimIn = oppAway ? Math.max(0, CLAIM_MS - (now - oppAway)) : null;
  const abortIn = live && game.abortDeadline ? Math.max(0, game.abortDeadline - now) : null;
  const canAbort = myColor && live && game.moves.length < 2;
  const theyOffered = live && game.drawOffer && myColor && game.drawOffer !== myColor;
  const iOffered = live && game.drawOffer && game.drawOffer === myColor;

  async function sendReport(e) {
    e.preventDefault();
    const reason = new FormData(e.currentTarget).get('reason');
    try {
      await post('/reports', { reportedUsername: player(oppColor)?.username, gameId: game.id, reason });
      toast.success('Report sent to moderators');
      setReportOpen(false);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(320px,640px)_minmax(280px,1fr)]">
      <section aria-label="Board" className="mx-auto w-full max-w-[640px]">
        <PlayerBar
          player={player(shownTop)}
          color={shownTop}
          ms={clocks[shownTop]}
          active={live && game.clockRunning && game.turn === shownTop}
          disconnected={live && g.presence?.[shownTop] && !g.presence[shownTop].connected}
        />
        <Board
          id={`game-${id}`}
          fen={g.displayFen}
          orientation={orientation}
          movable={live && myColor ? myColor : null}
          onMove={g.makeMove}
          lastMove={g.lastMove}
        />
        <PlayerBar
          player={player(shownBottom)}
          color={shownBottom}
          ms={clocks[shownBottom]}
          active={live && game.clockRunning && game.turn === shownBottom}
          disconnected={live && g.presence?.[shownBottom] && !g.presence[shownBottom].connected}
        />
      </section>

      <aside className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-surface p-3 text-sm">
          <span className="font-semibold">
            {game.timeControl.label ?? `${game.timeControl.baseMs / 60000}+${game.timeControl.incMs / 1000}`} · {game.rated ? 'Rated' : 'Casual'} {game.timeControl.category}
          </span>
          <span className="flex items-center gap-1 text-muted" title="Spectators">
            <Eye size={14} /> {g.viewers}
          </span>
          {!myColor && <span className="rounded bg-surface-2 px-2 py-0.5 text-xs">Spectating</span>}
          <span className="ml-auto">
            <ConnectionBadge status={g.status} />
          </span>
        </div>

        {live && (
          <div aria-live="polite" className="space-y-2">
            {abortIn !== null && (
              <p className="rounded-md bg-surface-2 px-3 py-2 text-sm">
                {game.turn === myColor ? 'Make your first move' : `Waiting for ${game.turn === 'w' ? 'White' : 'Black'} to move`} ·{' '}
                <b className="tabular text-accent">{Math.ceil(abortIn / 1000)}s</b> before the game aborts
              </p>
            )}
            {oppAway && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm">
                <span>
                  Opponent disconnected{claimIn > 0 ? <> · claim win in <b className="tabular">{Math.ceil(claimIn / 1000)}s</b></> : ''}
                </span>
                {claimIn === 0 && (
                  <Button size="sm" onClick={() => g.emit('game:claim-win')}>
                    <Trophy size={14} /> Claim win
                  </Button>
                )}
              </div>
            )}
            {theyOffered && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
                <span>Your opponent offers a draw</span>
                <span className="flex gap-2">
                  <Button size="sm" onClick={() => g.emit('game:draw-accept')}>Accept</Button>
                  <Button size="sm" variant="ghost" onClick={() => g.emit('game:draw-decline')}>Decline</Button>
                </span>
              </div>
            )}
          </div>
        )}

        {!live && game.status !== 'WAITING' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface p-3 text-sm">
            <span>
              <b>{game.status === 'ABORTED' ? 'Aborted' : game.result?.replace('1/2-1/2', '½-½')}</b>{' '}
              <span className="text-muted">{REASON_TEXT[game.endReason] ?? ''}</span>
            </span>
            {game.status === 'FINISHED' && me && (
              <Link to={`/review/${game.id}`} className="rounded-md bg-accent px-3 py-1 font-semibold text-black">
                Game Review
              </Link>
            )}
          </div>
        )}

        <div className="rounded-lg bg-surface">
          <MoveList moves={game.moves} className="max-h-56 p-2 lg:max-h-72" />
        </div>

        <div className="flex flex-wrap gap-2">
          {canAbort ? (
            <Button variant="ghost" onClick={() => g.emit('game:abort')}>
              <X size={16} /> Abort
            </Button>
          ) : (
            myColor &&
            live && (
              <>
                <Button variant="ghost" onClick={() => g.emit('game:draw-offer')} disabled={iOffered}>
                  <Handshake size={16} /> {iOffered ? 'Draw offered' : 'Offer draw'}
                </Button>
                <Button variant="danger" onClick={() => setConfirmResign(true)}>
                  <Flag size={16} /> Resign
                </Button>
              </>
            )
          )}
          <Button variant="outline" onClick={() => setFlipped((f) => !f)} aria-label="Flip board">
            <FlipVertical2 size={16} /> Flip
          </Button>
          {myColor && (
            <Button variant="outline" onClick={() => setReportOpen(true)}>
              <ShieldAlert size={16} /> Report
            </Button>
          )}
          {!live && myColor && (
            <Button onClick={() => g.emit('game:rematch')} disabled={g.rematch === 'sent'}>
              {g.rematch === 'sent' ? 'Rematch offered' : g.rematch === 'received' ? 'Accept rematch' : 'Rematch'}
            </Button>
          )}
        </div>

        {myColor && <Chat messages={g.chat} onSend={(text) => g.emit('chat:message', { text })} disabled={!me} meId={me?.id} />}
      </aside>

      <Modal open={confirmResign} onClose={() => setConfirmResign(false)} title="Resign this game?">
        <p className="mb-4 text-muted">Your opponent will be awarded the win.</p>
        <div className="flex gap-2">
          <Button
            variant="danger"
            onClick={() => {
              g.emit('game:resign');
              setConfirmResign(false);
            }}
          >
            Resign
          </Button>
          <Button variant="ghost" onClick={() => setConfirmResign(false)}>
            Keep playing
          </Button>
        </div>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={`Report ${player(oppColor)?.username ?? 'player'}`}>
        <form onSubmit={sendReport} className="space-y-3">
          <textarea name="reason" required minLength={5} maxLength={500} rows={4} placeholder="What happened?" className="w-full rounded-md bg-surface-2 p-2 text-sm" />
          <Button type="submit">Send report</Button>
        </form>
      </Modal>

      <ResultModal
        open={Boolean(g.over) && showResult && !g.over.silent}
        onClose={() => setShowResult(false)}
        over={g.over}
        myColor={myColor}
        white={game.white}
        black={game.black}
        reviewId={me && game.status === 'FINISHED' ? game.id : null}
        onRematch={myColor ? () => g.emit('game:rematch') : null}
        rematchState={g.rematch}
      />
    </div>
  );
}
