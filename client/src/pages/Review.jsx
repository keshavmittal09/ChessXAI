import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Cpu, Download, FlipVertical2, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import Board from '@/components/board/Board';
import MoveList from '@/components/movelist/MoveList';
import EvalBar from '@/components/review/EvalBar';
import EvalGraph from '@/components/review/EvalGraph';
import CoachPanel from '@/components/review/CoachPanel';
import { CLASS_META } from '@/components/review/ClassBadge';
import Button from '@/components/ui/Button';
import ArenaLayout from '@/components/realm/ArenaLayout';
import SceneHeader from '@/components/realm/SceneHeader';
import Spinner from '@/components/ui/Spinner';
import { useEngine } from '@/hooks/useEngine';
import { useAuth } from '@/store/auth';
import { API_URL, get, post } from '@/lib/api';
import { formatEvalCp, REASON_TEXT } from '@/lib/format';

const DEPTH = 12;
const BAD = new Set(['Inaccuracy', 'Mistake', 'Blunder']);

const sanOf = (fen, uci) => {
  if (!uci) return null;
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return null;
  }
};

export default function Review() {
  const { gameId } = useParams();
  const me = useAuth((s) => s.user);
  const engine = useEngine();
  const [game, setGame] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const fens = useMemo(() => (game ? [game.initialFen, ...game.moves.map((m) => m.fen)] : []), [game]);

  // Runs Stockfish over every position in the Web Worker; `alive()` stops a superseded run
  // (route change, StrictMode remount) so two analyses never compete for the engine.
  const runAnalysis = useCallback(
    async (g, alive) => {
      const positions = [g.initialFen, ...g.moves.map((m) => m.fen)];
      const evals = [];
      setProgress(0);
      for (let i = 0; i < positions.length; i++) {
        if (!alive()) return;
        const chess = new Chess(positions[i]);
        if (chess.isCheckmate()) evals.push({ cp: chess.turn() === 'w' ? -10000 : 10000, pv: [] });
        else if (chess.isGameOver()) evals.push({ cp: 0, pv: [] });
        else {
          const r = await engine.current.analyse(positions[i], { depth: DEPTH, skill: 20 });
          const sign = chess.turn() === 'w' ? 1 : -1; // engine scores are side-to-move POV
          evals.push({
            ...(typeof r.mate === 'number' ? { mate: sign * r.mate } : { cp: sign * (r.cp ?? 0) }),
            bestUci: r.bestmove,
            pv: r.pv.slice(0, 10),
          });
        }
        if (alive()) setProgress(Math.round(((i + 1) / positions.length) * 100));
      }
      if (!alive()) return;
      const saved = await post(`/games/${g.id}/analysis`, { depth: DEPTH, evals });
      if (alive()) {
        setAnalysis(saved);
        setProgress(null);
      }
    },
    [engine],
  );

  useEffect(() => {
    let alive = true;
    setError('');
    (async () => {
      try {
        const g = await get(`/games/${gameId}`);
        if (!alive) return;
        setGame(g);
        if (!['FINISHED', 'VOIDED'].includes(g.status)) return setError('Game Review opens once the game has finished.');
        if (g.moves.length === 0) return setError('No moves were played in this game.');
        try {
          const a = await get(`/games/${gameId}/analysis`);
          if (alive) setAnalysis(a);
        } catch (e) {
          if (e.status === 404 && alive) await runAnalysis(g, () => alive);
          else throw e;
        }
      } catch (e) {
        if (alive) {
          setError(e.message || 'Analysis failed');
          setProgress(null);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [gameId, runAnalysis, attempt]);

  // Moves the viewer should look at: mistakes by "me" (or by anyone when spectating).
  const myColor = me && game ? (game.white?.id === me.id ? 'w' : game.black?.id === me.id ? 'b' : null) : null;
  const badPlies = useMemo(() => {
    if (!analysis || !game) return [];
    return analysis.classifications.map((c, i) => ({ c, ply: i + 1, by: game.moves[i].by })).filter((x) => BAD.has(x.c) && (!myColor || x.by === myColor)).map((x) => x.ply);
  }, [analysis, game, myColor]);
  const nextBad = useCallback((dir) => setPly((p) => (dir > 0 ? badPlies.find((x) => x > p) : [...badPlies].reverse().find((x) => x < p)) ?? p), [badPlies]);

  useEffect(() => {
    const h = (e) => {
      if (e.target.closest('input, textarea')) return;
      // These keys drive the board here, so they must not also scroll the page.
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      if (e.key === 'ArrowRight') setPly((p) => Math.min(fens.length - 1, p + 1));
      if (e.key === 'Home') setPly(0);
      if (e.key === 'End') setPly(fens.length - 1);
      if (e.key === 'f') setFlipped((f) => !f);
      if (e.key === 'n') nextBad(1);
      if (e.key === 'p') nextBad(-1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [fens.length, nextBad]);

  if (error && !game) return <p className="p-8 text-center text-danger">{error}</p>;
  if (!game) return <Spinner label="Loading game" />;

  const orientation = ((myColor ?? 'w') === 'w') !== flipped ? 'white' : 'black';
  const move = ply > 0 ? game.moves[ply - 1] : null;
  const ev = analysis?.evals?.[ply];
  const cls = ply > 0 ? analysis?.classifications?.[ply - 1] : null;
  const prevBest = ply > 0 ? analysis?.evals?.[ply - 1]?.bestUci : null;
  const bestSan = ply > 0 ? sanOf(fens[ply - 1], prevBest) : null;
  // Arrow = the move that should have been played instead (only when the played move was not best).
  const showBetter = move && prevBest && prevBest !== move.uci && cls && cls !== 'Best';
  const arrows = showBetter
    ? [{ startSquare: prevBest.slice(0, 2), endSquare: prevBest.slice(2, 4), color: 'rgba(127,214,164,0.9)' }]
    : ply === 0 && analysis?.evals?.[0]?.bestUci
      ? [{ startSquare: analysis.evals[0].bestUci.slice(0, 2), endSquare: analysis.evals[0].bestUci.slice(2, 4), color: 'rgba(127,214,164,0.6)' }]
      : [];

  const counts = (color) => {
    const c = {};
    analysis?.classifications.forEach((k, i) => {
      if (game.moves[i].by === color) c[k] = (c[k] ?? 0) + 1;
    });
    return c;
  };
  const nameOf = (c) => (c === 'w' ? game.white?.username ?? 'White' : game.black?.username ?? 'Black');

  const info = (
    <div className="space-y-4">
      <SceneHeader caption="The Archive · Echoes of the past" kicker={`${game.timeControl.label} · ${game.rated ? 'rated' : game.mode === 'AI' ? 'vs AI' : 'casual'}`} title={<>Chamber of<br />Wisdom.</>} className="!mb-1" />
      <p className="text-sm">
        <b>{nameOf('w')}</b> <span className="text-muted">vs</span> <b>{nameOf('b')}</b>
        <br />
        <span className="text-muted">
          {game.result?.replace('1/2-1/2', '½-½')} {REASON_TEXT[game.endReason] ?? ''}
        </span>
        {game.status === 'VOIDED' && <b className="ml-2 text-danger">VOIDED</b>}
      </p>
      {analysis && (
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
          {['w', 'b'].map((c) => (
            <div key={c} className={`realm-panel p-3 ${myColor === c ? '!border-glow/60' : ''}`}>
              <p className="truncate text-xs uppercase tracking-[0.2em] text-muted">
                {nameOf(c)} · {c === 'w' ? 'White' : 'Black'}
              </p>
              <p className="font-display text-4xl text-accent tabular">{analysis.accuracy?.[c] ?? '–'}%</p>
              <p className="text-[10px] uppercase tracking-[0.25em] text-muted">accuracy</p>
              <ul className="mt-2 space-y-0.5 text-xs">
                {['Best', 'Inaccuracy', 'Mistake', 'Blunder'].map((k) => (
                  <li key={k} className="flex justify-between">
                    <span style={{ color: CLASS_META[k].color }}>
                      {CLASS_META[k].symbol} {k === 'Inaccuracy' ? 'Inaccuracies' : k === 'Best' ? 'Best moves' : `${k}s`}
                    </span>
                    <span className="tabular">{counts(c)[k] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const board = (
    <div className="space-y-3">
      <div className="flex gap-2">
        <EvalBar ev={ev} orientation={orientation} />
        <div className="min-w-0 flex-1">
          <Board id={`review-${gameId}`} fen={fens[ply]} orientation={orientation} lastMove={move ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : null} arrows={arrows} />
        </div>
      </div>
      <div className="space-y-2">
        <div role="toolbar" aria-label="Move navigation" className="grid grid-cols-[1fr_1fr_minmax(96px,auto)_1fr_1fr] border border-sage/60 bg-[#0b2226d9]">
          <NavBtn onClick={() => setPly(0)} disabled={ply === 0} label="First move" title="Start (Home)"><ChevronFirst size={20} /></NavBtn>
          <NavBtn onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0} label="Previous move" title="Previous (←)"><ChevronLeft size={20} /></NavBtn>
          <span className="flex flex-col items-center justify-center border-r border-sage/40 px-2 text-sm tabular" aria-live="polite">
            <span>Move {ply} / {fens.length - 1}</span>
            {ev && <span className="text-[11px] text-accent">{formatEvalCp(ev)}</span>}
          </span>
          <NavBtn onClick={() => setPly((p) => Math.min(fens.length - 1, p + 1))} disabled={ply >= fens.length - 1} label="Next move" title="Next (→)"><ChevronRight size={20} /></NavBtn>
          <NavBtn onClick={() => setPly(fens.length - 1)} disabled={ply >= fens.length - 1} label="Last move" title="End" last><ChevronLast size={20} /></NavBtn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => nextBad(-1)} disabled={!badPlies.some((x) => x < ply)} title="Previous mistake (p)"><SkipBack size={14} /> Previous mistake</Button>
          <Button variant="primary" className="flex-1" onClick={() => nextBad(1)} disabled={!badPlies.some((x) => x > ply)} title="Next mistake (n)">Next mistake <SkipForward size={14} /></Button>
          <Button variant="outline" onClick={() => setFlipped((f) => !f)} aria-label="Flip board" title="Flip (f)"><FlipVertical2 size={14} /> Flip</Button>
          <a href={`${API_URL}/api/v1/games/${gameId}/pgn`} className="inline-flex items-center gap-1.5 border border-accent/50 px-4 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-accent hover:text-ink">
            <Download size={14} /> PGN
          </a>
        </div>
      </div>
      {analysis ? (
        <div className="realm-panel p-2">
          <EvalGraph evals={analysis.evals} moves={game.moves} classifications={analysis.classifications} current={ply} onSelect={setPly} />
        </div>
      ) : progress !== null ? (
        <div className="realm-panel p-3" role="status">
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2"><Cpu size={16} className="text-glow" /> Viewing alternate futures · Stockfish on every position (depth {DEPTH}, Web Worker)</span>
            <span className="tabular">{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden bg-surface-2">
            <div className="h-full bg-glow transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">Browse the moves while this runs. The result is saved and shared, so it only happens once per game.</p>
        </div>
      ) : null}
      {error && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-danger">
          {error}
          {game.moves.length > 0 && ['FINISHED', 'VOIDED'].includes(game.status) && (
            <Button size="sm" variant="ghost" onClick={() => setAttempt((a) => a + 1)}><RotateCcw size={13} /> Retry</Button>
          )}
        </p>
      )}
    </div>
  );

  const panel = (
    <>
      <div>
        <p className="realm-caption">Echoes / Journal</p>
        <h2 className="font-display text-2xl">Moves</h2>
      </div>
      <div className="border-y border-line/70">
        <MoveList moves={game.moves} current={ply} onSelect={setPly} classifications={analysis?.classifications} className="max-h-52 py-2" />
      </div>
      {analysis && me && (
        <CoachPanel
          key={gameId}
          gameId={gameId}
          ply={ply}
          move={move}
          cls={cls}
          loss={ply > 0 ? analysis.lossPawns[ply - 1] : 0}
          bestSan={bestSan}
          note={ply > 0 ? analysis.notes?.[ply - 1] : null}
          coached={analysis.coached}
          summary={analysis.summary?.[myColor ?? 'w']}
          onJump={setPly}
          onFirstMistake={badPlies.length ? () => setPly(badPlies[0]) : null}
        />
      )}
      {!me && (
        <p className="text-sm text-muted">
          <Link to="/login" className="text-glow">Log in</Link> to use the AI coach.
        </p>
      )}
    </>
  );

  return <ArenaLayout info={info} board={board} panel={panel} />;
}

function NavBtn({ children, label, last, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={`flex h-11 cursor-pointer items-center justify-center text-accent transition-colors hover:bg-accent hover:text-ink disabled:cursor-default disabled:text-sage/50 disabled:hover:bg-transparent ${last ? '' : 'border-r border-sage/40'}`}
    >
      {children}
    </button>
  );
}
