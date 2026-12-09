import { useCallback, useEffect, useRef, useState } from 'react';
import PieceIcon from '@/components/board/PieceIcon';
import { Link, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Flag, FlipVertical2, Lightbulb, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import Board from '@/components/board/Board';
import MoveList from '@/components/movelist/MoveList';
import PlayerBar from '@/components/game/PlayerBar';
import Button from '@/components/ui/Button';
import ArenaLayout from '@/components/realm/ArenaLayout';
import DuelIntro from '@/components/realm/DuelIntro';
import SceneHeader from '@/components/realm/SceneHeader';
import Spinner from '@/components/ui/Spinner';
import { useEngine } from '@/hooks/useEngine';
import { useNow } from '@/hooks/useNow';
import { useAuth } from '@/store/auth';
import { get, post } from '@/lib/api';
import { capturedLabel } from '@/lib/material';
import { AI_LEVELS } from '@/lib/aiLevels';
import { StonePips } from '@/components/realm/SixStones';
import { playForSan, sounds } from '@/lib/sounds';
import { REASON_TEXT, resultHeadline } from '@/lib/format';

export default function PlayAI() {
  const [params, setParams] = useSearchParams();
  const gameId = params.get('game');
  const lv = Number(params.get('level'));
  const initialLevel = Number.isInteger(lv) && lv >= 1 && lv <= 8 ? lv : 4;
  return gameId ? <AiGame key={gameId} gameId={gameId} onNew={() => setParams({})} /> : <Setup initialLevel={initialLevel} onCreated={(id) => setParams({ game: id })} />;
}

const TIME_OPTIONS = [
  { tc: '1+0', name: 'Bullet' },
  { tc: '3+2', name: 'Blitz' },
  { tc: '5+0', name: 'Blitz' },
  { tc: '10+0', name: 'Rapid' },
];

/** "Prepare for battle": choose the Oracle's strength, time control and side. */
function Setup({ onCreated, initialLevel }) {
  const [level, setLevel] = useState(initialLevel);
  const [colour, setColour] = useState('white');
  const [tc, setTc] = useState('10+0');
  const [busy, setBusy] = useState(false);
  const meta = AI_LEVELS[level - 1];

  async function start(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const g = await post('/games/ai', { level, colour, timeControl: tc });
      onCreated(g.id);
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="ml-auto max-w-[680px] border-l border-accent/40 p-[clamp(16px,3vw,40px)]" style={{ background: 'linear-gradient(90deg,#102526e8,#102526b0)', backdropFilter: 'blur(3px)' }}>
      <SceneHeader caption="The Sanctum · Awaken the Oracle" kicker="EndGame / Prepare for battle" title="Choose your destiny." />
      <form onSubmit={start} className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-xs tracking-[0.2em] text-accent">
            ORACLE STRENGTH · <output className="text-glow">{level}</output> / 8
          </legend>
          <div className="realm-line !bg-transparent !px-0">
            <span className="font-display text-3xl">{meta.title}</span>
            <span className="text-sm text-muted">{meta.label} · ~{meta.approx} Elo</span>
          </div>
          <input aria-label="Oracle strength" type="range" min={1} max={8} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="mt-3 w-full" />
          <StonePips level={level} className="mt-3" />
          {meta.quote && <p className="realm-arrive mt-2 font-display text-base italic text-[#ffb27a] [text-shadow:0_0_14px_#ff7a2f66]">“{meta.quote}”</p>}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs tracking-[0.2em] text-accent">TIME CONTROL</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Time control">
            {TIME_OPTIONS.map((o) => (
              <button key={o.tc} type="button" role="radio" aria-checked={tc === o.tc} onClick={() => setTc(o.tc)} className="realm-chip">
                <b className="tabular">{o.tc}</b> · {o.name}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs tracking-[0.2em] text-accent">YOUR SIDE</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Your side">
            {[
              { v: 'white', l: 'White', icon: 'wK' },
              { v: 'black', l: 'Black', icon: 'bK' },
              { v: 'random', l: 'Random' },
            ].map((o) => (
              <button key={o.v} type="button" role="radio" aria-checked={colour === o.v} onClick={() => setColour(o.v)} className="realm-chip">
                {o.icon && <PieceIcon code={o.icon} className="h-5 w-5" />}
                {o.l}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="text-xs leading-relaxed text-muted">
          Stockfish runs in a Web Worker in your browser, so the board never freezes. AI games are unrated, but every move is still validated and saved by the server so you can review them.
        </p>
        <button type="submit" disabled={busy} className="realm-btn realm-btn-primary w-full !py-4">
          {busy ? 'Awakening…' : 'Awaken the Oracle / Start game ↗'}
        </button>
      </form>
    </div>
  );
}

function AiGame({ gameId, onNew }) {
  const me = useAuth((s) => s.user);
  const engine = useEngine();
  const [game, setGame] = useState(null);
  const [fen, setFen] = useState(null);
  const [moves, setMoves] = useState([]);
  const [clocks, setClocks] = useState(null); // { w, b, at, turn }
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState(null);
  const [over, setOver] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    get(`/games/${gameId}`)
      .then((g) => {
        setGame(g);
        setFen(g.fen);
        setMoves(g.moves);
        setClocks({ w: g.clocks.w, b: g.clocks.b, at: Date.now(), turn: g.turn });
        if (['FINISHED', 'ABORTED'].includes(g.status)) setOver({ result: g.result, reason: g.endReason, status: g.status });
      })
      .catch((e) => toast.error(e.message));
  }, [gameId]);

  const humanColor = game ? (game.aiColor === 'w' ? 'b' : 'w') : 'w';
  const aiColor = game?.aiColor;
  const turn = fen ? new Chess(fen).turn() : 'w';
  const live = game && !over;
  const now = useNow(100, Boolean(live && moves.length >= 1));

  const shown = { w: clocks?.w ?? 0, b: clocks?.b ?? 0 };
  if (live && clocks && moves.length >= 1) shown[turn] = Math.max(0, clocks[turn] - (now - clocks.at));

  const level = AI_LEVELS[(game?.aiLevel ?? 1) - 1];

  const submit = useCallback(
    async (uci, ply) => {
      const r = await post(`/games/ai/${gameId}/moves`, { uci, moveNo: ply });
      if (r.over) {
        setOver({ result: r.over.result, reason: r.over.endReason, status: r.over.status });
        sounds.end();
      }
      return r;
    },
    [gameId],
  );

  const applyLocal = useCallback(
    (from, to, promotion) => {
      const chess = new Chess(fen);
      let mv;
      try {
        mv = chess.move({ from, to, promotion });
      } catch {
        return null;
      }
      const mover = mv.color;
      setClocks((c) => {
        if (!c) return c;
        const spent = moves.length >= 1 ? Date.now() - c.at : 0;
        const inc = game.timeControl.incMs;
        return { ...c, [mover]: Math.max(0, c[mover] - spent + (moves.length >= 1 ? inc : 0)), at: Date.now(), turn: chess.turn() };
      });
      setFen(chess.fen());
      setMoves((m) => [...m, { san: mv.san, uci: mv.from + mv.to + (mv.promotion ?? ''), fen: chess.fen(), by: mover }]);
      playForSan(mv.san);
      return mv;
    },
    [fen, moves.length, game],
  );

  function onHumanMove(from, to, promotion) {
    if (!live || turn !== humanColor || busy.current) return false;
    const ply = moves.length;
    const prev = { fen, moves, clocks };
    const mv = applyLocal(from, to, promotion);
    if (!mv) return false;
    setHint(null);
    busy.current = true;
    submit(mv.from + mv.to + (mv.promotion ?? ''), ply)
      .catch((e) => {
        toast.error(e.message);
        setFen(prev.fen);
        setMoves(prev.moves);
        setClocks(prev.clocks);
      })
      .finally(() => (busy.current = false));
    return true;
  }

  // Engine reply. Runs entirely in the worker; the UI stays responsive.
  // Deferred with a timer so React StrictMode's mount/unmount/mount cycle cancels cleanly, and
  // "thinking" is always cleared in finally (the AI's own move re-runs this effect).
  useEffect(() => {
    if (!live || !fen || turn !== aiColor) return;
    const ply = moves.length;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const eng = engine.current;
      if (!eng || cancelled) return;
      setThinking(true);
      try {
        const chess = new Chess(fen);
        let uci;
        if (level.randomness && Math.random() < level.randomness) {
          const legal = chess.moves({ verbose: true });
          const m = legal[Math.floor(Math.random() * legal.length)];
          uci = m.from + m.to + (m.promotion ?? '');
          await new Promise((r) => setTimeout(r, 350));
        } else {
          const r = await eng.analyse(fen, { skill: level.skill, depth: level.depth, movetime: level.movetime });
          uci = r.bestmove;
        }
        if (cancelled || !uci) return;
        while (busy.current) await new Promise((r) => setTimeout(r, 30));
        const mv = applyLocal(uci.slice(0, 2), uci.slice(2, 4), uci[4]);
        if (mv) await submit(uci, ply);
      } catch (e) {
        toast.error(e.message);
      } finally {
        setThinking(false);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [live, fen, turn, aiColor, moves.length, level, engine, applyLocal, submit]);

  // Client-side flag for AI games (unrated); reported to the server.
  useEffect(() => {
    if (!live || moves.length < 1) return;
    if (shown[turn] <= 0) {
      post(`/games/ai/${gameId}/end`, { reason: turn === humanColor ? 'TIMEOUT' : 'AI_TIMEOUT' })
        .then((g) => g && setOver({ result: g.result, reason: g.endReason, status: g.status }))
        .catch(() => {});
      sounds.end();
      setOver((o) => o ?? { result: '…', reason: 'TIMEOUT' });
    }
  }, [shown[turn] <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  async function resign() {
    try {
      const g = await post(`/games/ai/${gameId}/end`, { reason: moves.length < 2 ? 'ABORT' : 'RESIGN' });
      setOver({ result: g?.result, reason: g?.endReason, status: g?.status });
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function getHint() {
    if (!engine.current || thinking) return;
    setThinking(true);
    const r = await engine.current.analyse(fen, { skill: 20, depth: 12 });
    setThinking(false);
    if (r.bestmove) setHint([{ startSquare: r.bestmove.slice(0, 2), endSquare: r.bestmove.slice(2, 4), color: 'rgba(185,255,220,0.9)' }]);
  }

  if (!game || !fen) return <Spinner label="Loading game" />;

  const orientation = (humanColor === 'w') !== flipped ? 'white' : 'black';
  const topColor = orientation === 'white' ? 'b' : 'w';
  const botColor = topColor === 'w' ? 'b' : 'w';
  const playerOf = (c) => (c === aiColor ? { username: `${level.title} · Stockfish L${game.aiLevel}`, isAI: true } : ((c === 'w' ? game.white : game.black) ?? { username: me?.username }));
  const last = moves.at(-1);

  const info = (
    <div className="space-y-3">
      <SceneHeader caption="Chapter IV · Moonlit duel" kicker={`${game.timeControl.label} · ${level.label} · unrated`} title={<>The<br />Oracle.</>} className="!mb-2" />
      <p className="text-sm text-muted">
        <b className="font-display text-lg text-text">{level.title}</b> · level {game.aiLevel} · ~{level.approx} Elo
      </p>
      {thinking && <p className="animate-pulse text-sm text-glow">The Oracle is viewing 14,000,605 futures… (Stockfish in a Web Worker, the board stays responsive)</p>}
      {over && (
        <div className="realm-panel space-y-2 p-3">
          <p className="font-display text-3xl">{over.status === 'ABORTED' ? 'Game aborted' : resultHeadline(over.result, humanColor)}</p>
          <p className="text-sm text-muted">{REASON_TEXT[over.reason] ?? ''}</p>
          <div className="flex flex-wrap gap-2">
            {over.status !== 'ABORTED' && <Link to={`/review/${gameId}`} className="realm-btn realm-btn-primary !py-2.5">Game Review</Link>}
            <Button variant="ghost" onClick={onNew}><RotateCcw size={14} /> New game</Button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {live && moves.length === 0 && <DuelIntro left="You" right={level.title} />}
      <ArenaLayout
        info={info}
        board={
          <>
            <PlayerBar player={playerOf(topColor)} color={topColor} captured={capturedLabel(fen, topColor)} ms={shown[topColor]} active={live && turn === topColor && moves.length >= 1} thinking={thinking && topColor === aiColor} />
            <div>
              <Board
                id={`ai-${gameId}`}
                fen={fen}
                orientation={orientation}
                movable={live && !thinking ? humanColor : null}
                onMove={onHumanMove}
                lastMove={last ? { from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) } : null}
                arrows={hint ?? []}
              />
            </div>
            <PlayerBar player={playerOf(botColor)} color={botColor} captured={capturedLabel(fen, botColor)} ms={shown[botColor]} active={live && turn === botColor && moves.length >= 1} thinking={thinking && botColor === aiColor} />
          </>
        }
        panel={
          <>
            <div>
              <p className="realm-caption">The duel / Journal</p>
              <h2 className="font-display text-2xl">Move history</h2>
            </div>
            <details open className="border-y border-line/70">
              <summary className="cursor-pointer select-none py-2 text-xs uppercase tracking-[0.2em] text-muted">Moves ({moves.length})</summary>
              <MoveList moves={moves} className="max-h-72 pb-2" />
            </details>
            <div className="flex flex-wrap gap-2">
              {live && (
                <>
                  <Button variant="ghost" onClick={getHint} disabled={thinking || turn !== humanColor}><Lightbulb size={14} /> Hint</Button>
                  <Button variant="danger" onClick={resign}><Flag size={14} /> {moves.length < 2 ? 'Abort' : 'Resign'}</Button>
                </>
              )}
              <Button variant="outline" onClick={() => setFlipped((f) => !f)}><FlipVertical2 size={14} /> Flip</Button>
            </div>
          </>
        }
      />
    </>
  );
}
