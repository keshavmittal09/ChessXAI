import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import { toast } from 'sonner';
import { useSocket } from './useSocket';
import { playForSan, sounds } from '@/lib/sounds';

const ERROR_TEXT = {
  ILLEGAL_MOVE: 'Illegal move',
  NOT_YOUR_TURN: 'Not your turn',
  STALE_MOVE: 'Out of sync; board refreshed',
  GAME_OVER: 'The game is over',
  PROMOTION_REQUIRED: 'Choose a promotion piece',
  RATE_LIMITED: 'Slow down',
};

/**
 * All live-game state for /game/:id and /watch/:id. The server snapshot is the truth;
 * the only local liberty is an optimistic FEN for our own just-played move, rolled back
 * if the server says no. Clocks render locally from the last server snapshot.
 */
export function useLiveGame(gameId) {
  const { socket, status } = useSocket();
  const navigate = useNavigate();
  const [game, setGame] = useState(null);
  const [clockBase, setClockBase] = useState(null); // { w, b, at }
  const [optimistic, setOptimistic] = useState(null); // { fen, from, to }
  const [chat, setChat] = useState([]);
  const [presence, setPresence] = useState({ w: { connected: true }, b: { connected: true } });
  const [viewers, setViewers] = useState(0);
  const [over, setOver] = useState(null);
  const [rematch, setRematch] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const gameRef = useRef(null);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    if (!gameId) return;
    const join = () => socket.emit('game:join', { gameId });
    if (socket.connected) join();

    const forThis = (fn) => (p) => p?.gameId === gameId || p?.id === gameId ? fn(p) : undefined;

    const onState = forThis((s) => {
      // Convert the server's absolute abort deadline into local time (clock-skew safe).
      setGame({ ...s, abortDeadline: s.abortDeadline ? Date.now() + (s.abortDeadline - s.serverTs) : null });
      setClockBase({ w: s.clocks.w, b: s.clocks.b, at: Date.now() });
      setOptimistic(null);
      setChat(s.chat ?? []);
      setPresence(s.presence ?? { w: { connected: true }, b: { connected: true } });
      setViewers(s.viewers ?? 0);
      if (['FINISHED', 'ABORTED', 'VOIDED'].includes(s.status)) {
        setOver((o) => o ?? { status: s.status, result: s.result, reason: s.endReason, ratingDelta: s.ratingDelta, ratingDeltaExact: s.ratingDeltaExact, ratingBefore: s.ratingBefore, silent: true });
      }
    });

    const onMoved = forThis((m) => {
      setGame((g) => {
        if (!g || m.moveNo <= g.moves.length) return g;
        return {
          ...g,
          moves: [...g.moves, { san: m.san, uci: m.uci, fen: m.fen, by: m.by }],
          fen: m.fen,
          turn: m.turn,
          status: 'ACTIVE',
          clockRunning: m.clockRunning,
          drawOffer: null,
          abortDeadline: m.moveNo >= 2 ? null : Date.now() + 20000,
        };
      });
      setClockBase({ w: m.clocks.w, b: m.clocks.b, at: Date.now() });
      setOptimistic((o) => {
        if (!o || o.uci !== m.uci) playForSan(m.san);
        else if (m.san.includes('+') || m.san.includes('#')) playForSan(m.san);
        return null;
      });
    });

    const onError = (e) => {
      if (e.gameId && e.gameId !== gameId) return;
      if (e.code === 'NOT_FOUND') return setNotFound(true);
      setOptimistic(null); // roll back
      if (e.code === 'STALE_MOVE') join();
      toast.error(ERROR_TEXT[e.code] ?? e.message);
    };

    const onOver = forThis((o) => {
      setGame((g) => (g ? { ...g, status: o.status, result: o.result, endReason: o.reason, ratingDelta: o.ratingDelta, drawOffer: null } : g));
      setClockBase((c) => (c ? { ...c, frozen: true } : c));
      setOver(o);
      sounds.end();
    });

    const onPresence = forThis((p) => setPresence((s) => ({ ...s, [p.color]: { connected: p.connected, since: p.since } })));
    const onViewers = forThis((v) => setViewers(v.count));
    const onChat = forThis((m) => setChat((c) => [...c, m]));
    const onDrawOffered = forThis((d) => {
      setGame((g) => (g ? { ...g, drawOffer: d.by } : g));
      if (gameRef.current?.yourColor && d.by !== gameRef.current.yourColor) {
        sounds.notify();
        toast('Your opponent offers a draw');
      }
    });
    const onDrawDeclined = forThis(() => {
      setGame((g) => (g ? { ...g, drawOffer: null } : g));
      toast('Draw offer declined');
    });
    const onRematchOffered = forThis((r) => setRematch(r.by === gameRef.current?.yourColor ? 'sent' : 'received'));
    const onMatch = (m) => {
      if (gameRef.current && ['FINISHED', 'ABORTED'].includes(gameRef.current.status)) navigate(`/game/${m.gameId}`);
    };

    socket.on('connect', join);
    socket.on('game:state', onState);
    socket.on('game:moved', onMoved);
    socket.on('game:error', onError);
    socket.on('game:over', onOver);
    socket.on('opponent:status', onPresence);
    socket.on('game:viewers', onViewers);
    socket.on('chat:message', onChat);
    socket.on('game:draw-offered', onDrawOffered);
    socket.on('game:draw-declined', onDrawDeclined);
    socket.on('game:rematch-offered', onRematchOffered);
    socket.on('match:found', onMatch);
    return () => {
      socket.emit('game:leave', { gameId });
      socket.off('connect', join);
      socket.off('game:state', onState);
      socket.off('game:moved', onMoved);
      socket.off('game:error', onError);
      socket.off('game:over', onOver);
      socket.off('opponent:status', onPresence);
      socket.off('game:viewers', onViewers);
      socket.off('chat:message', onChat);
      socket.off('game:draw-offered', onDrawOffered);
      socket.off('game:draw-declined', onDrawDeclined);
      socket.off('game:rematch-offered', onRematchOffered);
      socket.off('match:found', onMatch);
    };
  }, [gameId, socket, navigate]);

  // Reset per-game UI when navigating to a rematch.
  const [prevId, setPrevId] = useState(gameId);
  if (prevId !== gameId) {
    setPrevId(gameId);
    setGame(null);
    setOver(null);
    setRematch(null);
    setNotFound(false);
  }

  const live = game && ['WAITING', 'ACTIVE'].includes(game.status);

  const makeMove = useCallback(
    (from, to, promotion) => {
      const g = gameRef.current;
      if (!g || !g.yourColor || g.turn !== g.yourColor || !['WAITING', 'ACTIVE'].includes(g.status)) return false;
      const chess = new Chess(g.fen);
      let mv;
      try {
        mv = chess.move({ from, to, promotion });
      } catch {
        return false;
      }
      const uci = mv.from + mv.to + (mv.promotion ?? '');
      setOptimistic({ fen: chess.fen(), from, to, uci });
      playForSan(mv.san);
      socket.emit('game:move', { gameId, uci, moveNo: g.moves.length });
      return true;
    },
    [socket, gameId],
  );

  const emit = useCallback((event, extra = {}) => socket.emit(event, { gameId, ...extra }), [socket, gameId]);

  return {
    game,
    live,
    status,
    clockBase,
    displayFen: optimistic?.fen ?? game?.fen,
    lastMove: optimistic
      ? { from: optimistic.from, to: optimistic.to }
      : game?.moves.length
        ? { from: game.moves.at(-1).uci.slice(0, 2), to: game.moves.at(-1).uci.slice(2, 4) }
        : null,
    chat,
    presence,
    viewers,
    over,
    setOver,
    rematch,
    setRematch,
    notFound,
    makeMove,
    emit,
  };
}
