import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Bot, Flag, FlipVertical2, Lightbulb, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import Board from '@/components/board/Board';
import MoveList from '@/components/movelist/MoveList';
import PlayerBar from '@/components/game/PlayerBar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Segmented from '@/components/ui/Segmented';
import Spinner from '@/components/ui/Spinner';
import { useEngine } from '@/hooks/useEngine';
import { useNow } from '@/hooks/useNow';
import { useAuth } from '@/store/auth';
import { get, post } from '@/lib/api';
import { AI_LEVELS } from '@/lib/aiLevels';
import { playForSan, sounds } from '@/lib/sounds';
import { REASON_TEXT, resultHeadline } from '@/lib/format';

export default function PlayAI() {
  const [params, setParams] = useSearchParams();
  const gameId = params.get('game');
  return gameId ? <AiGame key={gameId} gameId={gameId} onNew={() => setParams({})} /> : <Setup onCreated={(id) => setParams({ game: id })} />;
}

function Setup({ onCreated }) {
  const [level, setLevel] = useState(4);
  const [colour, setColour] = useState('white');
  const [tc, setTc] = useState('10+0');
  const [busy, setBusy] = useState(false);
  const meta = AI_LEVELS[level - 1];

  async function start() {
    setBusy(true);
    try {
      const g = await post('/games/ai', { level, colour, timeControl: tc });
      onCreated(g.id);
    } catch (e) {
      toast.error(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <Card title={<span className="flex items-center gap-2"><Bot className="text-accent" /> Play vs Stockfish</span>}>
        <div className="space-y-5">
          <div>
            <label htmlFor="lvl" className="mb-1 flex justify-between text-sm">
              <span>Level <b className="text-accent">{level}</b> · {meta.label}</span>
              <span className="text-muted">~{meta.approx} Elo</span>
            </label>
            <input id="lvl" type="range" min={1} max={8} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="w-full accent-[#F5A524]" />
          </div>
          <div className="text-sm">
            <span className="mb-1 block">Your colour</span>
            <Segmented label="Colour" value={colour} onChange={setColour} options={[{ value: 'white', label: 'White' }, { value: 'random', label: 'Random' }, { value: 'black', label: 'Black' }]} />
          </div>
          <div className="text-sm">
            <span className="mb-1 block">Time control</span>
            <Segmented label="Time control" value={tc} onChange={setTc} options={['3+2', '5+0', '10+0'].map((v) => ({ value: v, label: v }))} />
          </div>
          <Button onClick={start} disabled={busy} size="lg" className="w-full">{busy ? 'Starting…' : 'Start game'}</Button>
          <p className="text-xs text-muted">The engine runs in a Web Worker in your browser. AI games are unrated, but every move is still validated and saved by the server so you can review them.</p>
        </div>
      </Card>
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
  const aiPlyStarted = useRef(-1);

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
  useEffect(() => {
    if (!live || !fen || turn !== aiColor || !engine.current) return;
    const ply = moves.length;
    if (aiPlyStarted.current === ply) return;
    aiPlyStarted.current = ply;
    let cancelled = false;
    (async () => {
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
          const r = await engine.current.analyse(fen, { skill: level.skill, depth: level.depth, movetime: level.movetime });
          uci = r.bestmove;
        }
        if (cancelled || !uci) return;
        while (busy.current) await new Promise((r) => setTimeout(r, 30));
        const mv = applyLocal(uci.slice(0, 2), uci.slice(2, 4), uci[4]);
        if (mv) await submit(uci, ply);
      } catch (e) {
        toast.error(e.message);
      } finally {
        if (!cancelled) setThinking(false);
      }
    })();
    return () => {
      cancelled = true;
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
    if (r.bestmove) setHint([{ startSquare: r.bestmove.slice(0, 2), endSquare: r.bestmove.slice(2, 4), color: 'rgba(245,165,36,0.85)' }]);
  }

  if (!game || !fen) return <Spinner label="Loading game" />;

  const orientation = (humanColor === 'w') !== flipped ? 'white' : 'black';
  const topColor = orientation === 'white' ? 'b' : 'w';
  const botColor = topColor === 'w' ? 'b' : 'w';
  const playerOf = (c) => (c === 'w' ? game.white : game.black) ?? (c === aiColor ? { username: `Stockfish L${game.aiLevel}`, isAI: true } : { username: me?.username });
  const last = moves.at(-1);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(320px,640px)_minmax(280px,1fr)]">
      <section className="mx-auto w-full max-w-[640px]">
        <PlayerBar player={playerOf(topColor)} color={topColor} ms={shown[topColor]} active={live && turn === topColor && moves.length >= 1} thinking={thinking && topColor === aiColor} />
        <Board
          id={`ai-${gameId}`}
          fen={fen}
          orientation={orientation}
          movable={live && !thinking ? humanColor : null}
          onMove={onHumanMove}
          lastMove={last ? { from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) } : null}
          arrows={hint ?? []}
        />
        <PlayerBar player={playerOf(botColor)} color={botColor} ms={shown[botColor]} active={live && turn === botColor && moves.length >= 1} thinking={thinking && botColor === aiColor} />
      </section>
      <aside className="flex flex-col gap-3">
        <div className="rounded-lg bg-surface p-3 text-sm">
          <b>Stockfish level {game.aiLevel}</b> <span className="text-muted">· {level.label} · {game.timeControl.label} · unrated</span>
          {thinking && <p className="mt-1 animate-pulse text-accent">Engine thinking… (Web Worker, board stays responsive)</p>}
        </div>
        {over && (
          <div className="rounded-lg border border-accent/40 bg-accent/10 p-3">
            <p className="text-lg font-bold">{over.status === 'ABORTED' ? 'Game aborted' : resultHeadline(over.result, humanColor)}</p>
            <p className="text-sm text-muted">{REASON_TEXT[over.reason] ?? ''}</p>
            <div className="mt-2 flex gap-2">
              {over.status !== 'ABORTED' && <Link to={`/review/${gameId}`} className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-black">Game Review</Link>}
              <Button size="sm" variant="ghost" onClick={onNew}><RotateCcw size={14} /> New game</Button>
            </div>
          </div>
        )}
        <div className="rounded-lg bg-surface">
          <MoveList moves={moves} className="max-h-72 p-2" />
        </div>
        <div className="flex flex-wrap gap-2">
          {live && (
            <>
              <Button variant="ghost" onClick={getHint} disabled={thinking || turn !== humanColor}><Lightbulb size={16} /> Hint</Button>
              <Button variant="danger" onClick={resign}><Flag size={16} /> {moves.length < 2 ? 'Abort' : 'Resign'}</Button>
            </>
          )}
          <Button variant="outline" onClick={() => setFlipped((f) => !f)}><FlipVertical2 size={16} /> Flip</Button>
        </div>
      </aside>
    </div>
  );
}
