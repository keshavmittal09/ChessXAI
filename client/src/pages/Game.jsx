import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BellOff, BellRing, Eye, Flag, FlipVertical2, Handshake, X, Trophy, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import Board from '@/components/board/Board';
import MoveList from '@/components/movelist/MoveList';
import PlayerBar from '@/components/game/PlayerBar';
import Chat from '@/components/game/Chat';
import ConnectionBadge from '@/components/game/ConnectionBadge';
import ResultModal from '@/components/game/ResultModal';
import ArenaLayout from '@/components/realm/ArenaLayout';
import DuelIntro from '@/components/realm/DuelIntro';
import SceneHeader from '@/components/realm/SceneHeader';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';
import { useLiveGame } from '@/hooks/useLiveGame';
import { useNow } from '@/hooks/useNow';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import { capturedLabel } from '@/lib/material';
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
  const toggleSetting = useSettings((s) => s.toggle);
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

  if (g.notFound) return <p className="p-8 text-center text-muted">Game not found. <Link className="text-accent" to="/play">Back to lobby</Link></p>;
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

  const tcLabel = game.timeControl.label ?? `${game.timeControl.baseMs / 60000}+${game.timeControl.incMs / 1000}`;
  const opponentName = player(oppColor)?.username ?? 'Rival';

  const info = (
    <div className="space-y-3">
      <SceneHeader
        caption={myColor ? 'The Colosseum · Moonlit duel' : 'The Observatory · Above the realm'}
        kicker={`${tcLabel} · ${game.rated ? 'Rated' : 'Casual'} ${game.timeControl.category ?? ''}`}
        title={myColor ? <>The<br />Arena.</> : <>The<br />Observatory.</>}
        className="!mb-2"
      />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <ConnectionBadge status={g.status} />
        <span className="flex items-center gap-1 text-muted" title="Spectators">
          <Eye size={14} /> {g.viewers} watching
        </span>
        {!myColor && <span className="border border-accent/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-accent">Spectating</span>}
      </div>

      {live && (
        <div aria-live="polite" className="space-y-2">
          {abortIn !== null && (
            <p className="realm-line !px-3 text-sm">
              <span>
                {game.turn === myColor ? 'Make your first move' : `Waiting for ${game.turn === 'w' ? 'White' : 'Black'} to move`} ·{' '}
                <b className="tabular text-glow">{Math.ceil(abortIn / 1000)}s</b> before the game aborts
              </span>
            </p>
          )}
          {oppAway && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-danger/40 bg-danger/10 px-3 py-2 text-sm">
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
            <div className="flex flex-wrap items-center justify-between gap-2 border border-glow/40 bg-glow/10 px-3 py-2 text-sm">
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
        <div className="realm-panel space-y-2 p-3 text-sm">
          <p>
            <b className="font-display text-2xl">{game.status === 'ABORTED' ? 'Aborted' : game.result?.replace('1/2-1/2', '½-½')}</b>{' '}
            <span className="text-muted">{REASON_TEXT[game.endReason] ?? ''}</span>
          </p>
          {game.status === 'FINISHED' && me && (
            <Link to={`/review/${game.id}`} className="realm-btn realm-btn-primary w-full !py-3">
              Enter the Chamber of Wisdom · Review
            </Link>
          )}
        </div>
      )}
    </div>
  );

  const board = (
    <>
      <PlayerBar
        player={player(shownTop)}
        color={shownTop}
        captured={capturedLabel(g.displayFen, shownTop)}
        ms={clocks[shownTop]}
        active={live && game.clockRunning && game.turn === shownTop}
        disconnected={live && g.presence?.[shownTop] && !g.presence[shownTop].connected}
      />
      <div>
        <Board id={`game-${id}`} fen={g.displayFen} orientation={orientation} movable={live && myColor ? myColor : null} onMove={g.makeMove} lastMove={g.lastMove} />
      </div>
      <PlayerBar
        player={player(shownBottom)}
        color={shownBottom}
        captured={capturedLabel(g.displayFen, shownBottom)}
        ms={clocks[shownBottom]}
        active={live && game.clockRunning && game.turn === shownBottom}
        disconnected={live && g.presence?.[shownBottom] && !g.presence[shownBottom].connected}
      />
    </>
  );

  const panel = (
    <>
      <div>
        <p className="realm-caption">The duel / Journal</p>
        <h2 className="font-display text-2xl">Move history</h2>
      </div>
      <details open className="border-y border-line/70">
        <summary className="cursor-pointer select-none py-2 text-xs uppercase tracking-[0.2em] text-muted">Moves ({game.moves.length})</summary>
        <MoveList moves={game.moves} className="max-h-56 pb-2 lg:max-h-64" />
      </details>

      <div className="flex flex-wrap gap-2">
        {canAbort ? (
          <Button variant="ghost" onClick={() => g.emit('game:abort')}>
            <X size={14} /> Abort
          </Button>
        ) : (
          myColor &&
          live && (
            <>
              <Button variant="ghost" onClick={() => g.emit('game:draw-offer')} disabled={iOffered}>
                <Handshake size={14} /> {iOffered ? 'Draw offered' : 'Offer draw'}
              </Button>
              <Button variant="danger" onClick={() => setConfirmResign(true)}>
                <Flag size={14} /> Resign
              </Button>
            </>
          )
        )}
        {!live && myColor && (
          <Button onClick={() => g.emit('game:rematch')} disabled={g.rematch === 'sent'}>
            {g.rematch === 'sent' ? 'Rematch offered' : g.rematch === 'received' ? 'Accept rematch' : 'Rematch'}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => toggleSetting('lowTimeSound')} aria-pressed={lowTimeSound} title="Beep each second under 10 s">
          {lowTimeSound ? <BellRing size={14} /> : <BellOff size={14} />} Low-time beep
        </Button>
        <Button size="sm" variant="outline" onClick={() => setFlipped((f) => !f)} aria-label="Flip board">
          <FlipVertical2 size={14} /> Flip
        </Button>
        {myColor && (
          <Button size="sm" variant="outline" onClick={() => setReportOpen(true)}>
            <ShieldAlert size={14} /> Report
          </Button>
        )}
      </div>

      {myColor && <Chat messages={g.chat} onSend={(text) => g.emit('chat:message', { text })} disabled={!me} meId={me?.id} />}
    </>
  );

  return (
    <>
      {live && myColor && game.moves.length === 0 && <DuelIntro left="You" right={opponentName} />}
      <ArenaLayout info={info} board={board} panel={panel} />

      <Modal open={confirmResign} onClose={() => setConfirmResign(false)} title="Resign this game?">
        <p className="mb-2 font-display italic text-glow/90">“The hardest choices require the strongest wills.”</p>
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
          <textarea name="reason" required minLength={5} maxLength={500} rows={4} placeholder="What happened?" className="w-full bg-surface-2 p-2 text-sm" />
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
    </>
  );
}
