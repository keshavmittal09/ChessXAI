import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Puzzle as PuzzleIcon, ChevronRight, Eye } from 'lucide-react';
import Board from '@/components/board/Board';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import ClassBadge from '@/components/review/ClassBadge';
import { get } from '@/lib/api';
import { sounds } from '@/lib/sounds';

/** PUZ-1: "find the move you missed", built from your own analysed games. */
export default function Puzzles() {
  const [items, setItems] = useState(null);
  const [i, setI] = useState(0);
  const [fen, setFen] = useState(null);
  const [state, setState] = useState('solving'); // solving | solved | wrong | revealed

  useEffect(() => {
    get('/puzzles/me').then((d) => setItems(d.items)).catch(() => setItems([]));
  }, []);
  const p = items?.[i];
  const [prevId, setPrevId] = useState(null);
  if (p && prevId !== p.id) {
    setPrevId(p.id);
    setFen(p.fen);
    setState('solving');
  }

  const arrows = useMemo(
    () => (p && state === 'revealed' ? [{ startSquare: p.solutionUci.slice(0, 2), endSquare: p.solutionUci.slice(2, 4), color: 'rgba(70,167,88,0.85)' }] : []),
    [p, state],
  );

  if (!items) return <Spinner label="Finding your missed moves" />;
  if (!items.length)
    return (
      <Card title="Puzzles from your games">
        <p className="text-sm text-muted">No puzzles yet. Open a finished game in <b>Game Review</b>; once it is analysed, your mistakes and blunders appear here as puzzles.</p>
      </Card>
    );

  function onMove(from, to, promotion) {
    const uci = from + to + (promotion ?? '');
    const chess = new Chess(fen);
    try {
      chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    setFen(chess.fen());
    if (uci === p.solutionUci || (uci.length === 4 && p.solutionUci.startsWith(uci) && p.solutionUci.length === 5 && p.solutionUci[4] === 'q')) {
      setState('solved');
      sounds.end();
    } else {
      setState('wrong');
      sounds.capture();
      setTimeout(() => {
        setFen(p.fen);
        setState((s) => (s === 'wrong' ? 'solving' : s));
      }, 900);
    }
    return true;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(320px,600px)_1fr]">
      <div className="mx-auto w-full max-w-[600px]">
        <Board id="puzzle" fen={fen ?? p.fen} orientation={p.color === 'w' ? 'white' : 'black'} movable={state === 'solving' ? p.color : null} onMove={onMove} arrows={arrows} />
      </div>
      <aside className="space-y-3">
        <Card title={<span className="flex items-center gap-2"><PuzzleIcon className="text-accent" size={18} /> Find the move you missed</span>}>
          <p className="mb-2 text-sm">
            Puzzle {i + 1} of {items.length} · {p.color === 'w' ? 'White' : 'Black'} to move
          </p>
          <p className="mb-3 text-sm text-muted">
            In this game you played <b className="font-mono text-white">{p.playedSan}</b> <ClassBadge cls={p.classification} /> and lost {p.lossPawns.toFixed(1)} pawns. Find the engine’s move.
          </p>
          <p aria-live="polite" className={`mb-3 font-semibold ${state === 'solved' ? 'text-ok' : state === 'wrong' ? 'text-danger' : ''}`}>
            {state === 'solved' && `Correct! ${p.solutionSan} was the move.`}
            {state === 'wrong' && 'Not quite, try again.'}
            {state === 'revealed' && `The move was ${p.solutionSan}.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {state !== 'solved' && <Button variant="ghost" onClick={() => setState('revealed')}><Eye size={16} /> Show solution</Button>}
            <Button onClick={() => setI((x) => (x + 1) % items.length)}>Next <ChevronRight size={16} /></Button>
            <Link to={`/review/${p.gameId}`} className="inline-flex items-center rounded-md border border-line px-3 py-2 text-sm">Open game</Link>
          </div>
        </Card>
      </aside>
    </div>
  );
}
