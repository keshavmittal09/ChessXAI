import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Cpu, Download, FlipVertical2 } from 'lucide-react';
import Board from '@/components/board/Board';
import MoveList from '@/components/movelist/MoveList';
import EvalBar from '@/components/review/EvalBar';
import EvalGraph from '@/components/review/EvalGraph';
import CoachPanel from '@/components/review/CoachPanel';
import { CLASS_META } from '@/components/review/ClassBadge';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { useEngine } from '@/hooks/useEngine';
import { useAuth } from '@/store/auth';
import { API_URL, get, post } from '@/lib/api';
import { REASON_TEXT } from '@/lib/format';

const DEPTH = 12;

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

  const fens = useMemo(() => (game ? [game.initialFen, ...game.moves.map((m) => m.fen)] : []), [game]);

  const runAnalysis = useCallback(
    async (g) => {
      const positions = [g.initialFen, ...g.moves.map((m) => m.fen)];
      const evals = [];
      setProgress(0);
      for (let i = 0; i < positions.length; i++) {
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
        setProgress(Math.round(((i + 1) / positions.length) * 100));
      }
      const saved = await post(`/games/${g.id}/analysis`, { depth: DEPTH, evals });
      setAnalysis(saved);
      setProgress(null);
    },
    [engine],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const g = await get(`/games/${gameId}`);
        if (!alive) return;
        setGame(g);
        setPly(g.moves.length);
        if (!['FINISHED', 'VOIDED'].includes(g.status)) return setError('Game Review opens once the game has finished.');
        try {
          setAnalysis(await get(`/games/${gameId}/analysis`));
        } catch (e) {
          if (e.status === 404 && alive) await runAnalysis(g);
          else throw e;
        }
      } catch (e) {
        if (alive) setError(e.message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [gameId, runAnalysis]);

  useEffect(() => {
    const h = (e) => {
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      if (e.key === 'ArrowRight') setPly((p) => Math.min(fens.length - 1, p + 1));
      if (e.key === 'Home') setPly(0);
      if (e.key === 'End') setPly(fens.length - 1);
      if (e.key === 'f') setFlipped((f) => !f);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [fens.length]);

  if (error && !game) return <p className="p-8 text-center text-danger">{error}</p>;
  if (!game) return <Spinner label="Loading game" />;

  const myColor = me && (game.white?.id === me.id ? 'w' : game.black?.id === me.id ? 'b' : null);
  const orientation = ((myColor ?? 'w') === 'w') !== flipped ? 'white' : 'black';
  const move = ply > 0 ? game.moves[ply - 1] : null;
  const ev = analysis?.evals?.[ply];
  const bestHere = analysis?.evals?.[ply]?.bestUci;
  const prevBest = ply > 0 ? analysis?.evals?.[ply - 1]?.bestUci : null;
  const bestSan = (() => {
    if (!prevBest) return null;
    try {
      return new Chess(fens[ply - 1]).move({ from: prevBest.slice(0, 2), to: prevBest.slice(2, 4), promotion: prevBest[4] }).san;
    } catch {
      return null;
    }
  })();

  const counts = (color) => {
    const c = {};
    analysis?.classifications.forEach((cls, i) => {
      if (game.moves[i].by === color) c[cls] = (c[cls] ?? 0) + 1;
    });
    return c;
  };

  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">
          Game Review · {game.white?.username} vs {game.black?.username}
        </h1>
        <span className="text-sm text-muted">
          {game.result?.replace('1/2-1/2', '½-½')} {REASON_TEXT[game.endReason] ?? ''} · {game.timeControl.label} {game.rated ? 'rated' : 'casual'}
          {game.status === 'VOIDED' && <b className="ml-2 text-danger">VOIDED</b>}
        </span>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(320px,640px)_minmax(300px,1fr)]">
        <section className="mx-auto w-full max-w-[640px] space-y-2">
          <div className="flex gap-2">
            <EvalBar ev={ev} orientation={orientation} />
            <div className="min-w-0 flex-1">
              <Board
                id={`review-${gameId}`}
                fen={fens[ply]}
                orientation={orientation}
                lastMove={move ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : null}
                arrows={bestHere ? [{ startSquare: bestHere.slice(0, 2), endSquare: bestHere.slice(2, 4), color: 'rgba(70,167,88,0.8)' }] : []}
              />
            </div>
          </div>
          <div className="flex items-center justify-center gap-1" role="toolbar" aria-label="Move navigation">
            <Button variant="ghost" size="sm" onClick={() => setPly(0)} aria-label="First move"><ChevronFirst size={18} /></Button>
            <Button variant="ghost" size="sm" onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Previous move"><ChevronLeft size={18} /></Button>
            <span className="w-24 text-center text-sm tabular text-muted">{ply} / {fens.length - 1}</span>
            <Button variant="ghost" size="sm" onClick={() => setPly((p) => Math.min(fens.length - 1, p + 1))} aria-label="Next move"><ChevronRight size={18} /></Button>
            <Button variant="ghost" size="sm" onClick={() => setPly(fens.length - 1)} aria-label="Last move"><ChevronLast size={18} /></Button>
            <Button variant="outline" size="sm" onClick={() => setFlipped((f) => !f)} aria-label="Flip board"><FlipVertical2 size={16} /></Button>
            <a href={`${API_URL}/api/v1/games/${gameId}/pgn`} className="ml-1 inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-sm hover:bg-surface-2">
              <Download size={14} /> PGN
            </a>
          </div>
          {analysis ? (
            <EvalGraph evals={analysis.evals} moves={game.moves} classifications={analysis.classifications} current={ply} onSelect={setPly} />
          ) : (
            progress !== null && (
              <div className="rounded-md bg-surface p-3" role="status">
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2"><Cpu size={16} className="text-accent" /> Stockfish analysing at depth {DEPTH} (Web Worker)</span>
                  <span className="tabular">{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-surface-2">
                  <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted">You can browse the moves while this runs. The result is cached for everyone.</p>
              </div>
            )
          )}
          {error && <p className="text-sm text-danger">{error}</p>}
        </section>

        <aside className="flex min-w-0 flex-col gap-3">
          {analysis && (
            <div className="grid grid-cols-2 gap-2">
              {['w', 'b'].map((c) => (
                <div key={c} className={`rounded-lg bg-surface p-3 ${myColor === c ? 'ring-1 ring-accent' : ''}`}>
                  <p className="text-sm text-muted">{c === 'w' ? game.white?.username : game.black?.username} ({c === 'w' ? 'White' : 'Black'})</p>
                  <p className="text-3xl font-bold tabular">{analysis.accuracy?.[c] ?? '–'}%</p>
                  <p className="text-xs text-muted">accuracy</p>
                  <ul className="mt-2 space-y-0.5 text-xs">
                    {['Blunder', 'Mistake', 'Inaccuracy'].map((k) => (
                      <li key={k} className="flex justify-between">
                        <span style={{ color: CLASS_META[k].color }}>{CLASS_META[k].symbol} {k === 'Inaccuracy' ? 'Inaccuracies' : `${k}s`}</span>
                        <span className="tabular">{counts(c)[k] ?? 0}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-lg bg-surface">
            <MoveList moves={game.moves} current={ply} onSelect={setPly} classifications={analysis?.classifications} className="max-h-64 p-2" />
          </div>
          {analysis && (
            <CoachPanel
              key={gameId}
              gameId={gameId}
              ply={ply}
              move={move}
              cls={ply > 0 ? analysis.classifications[ply - 1] : null}
              loss={ply > 0 ? analysis.lossPawns[ply - 1] : 0}
              bestSan={bestSan}
              myColor={myColor}
              onJump={setPly}
            />
          )}
          {!me && <p className="text-sm text-muted"><Link to="/login" className="text-accent">Log in</Link> to use the AI coach.</p>}
        </aside>
      </div>
    </div>
  );
}
