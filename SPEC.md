# SPEC: EndGame (PS 02 Online Chess Arena)

Agreed at Phase 0 so every contributor (and every AI session) works from the same contract.
Source of truth for requirements: `PS02_Online_Chess_Arena_AI_Based.docx`.

## Stack and layout
MERN + Socket.io. `client/` (React 19 + Vite, Tailwind 4, Zustand, react-chessboard, chess.js,
Recharts, Stockfish WASM worker) and `server/` (Express 4, Socket.io 4, Mongoose 8, chess.js, zod).

```
server/src/  config/ models/ routes/ controllers/ middlewares/ validators/ services/ realtime/ utils/
server/scripts/  seed.js dev-db.js smoke.js        server/tests/  *.test.js
client/src/  components/{board,clock,movelist,review,game,layout,ui} pages/ hooks/ store/ lib/ workers/
```

## Invariants (non-negotiable)
1. `game.service.applyMove()` is the only code that changes a game. Socket handlers, AI routes, the ticker and tests call it.
2. Identity comes from the authenticated socket / JWT, never from a payload.
3. Clocks = `{ wMs, bMs, lastMoveAt }`; remaining = `xMs − (now − lastMoveAt)` for the side to move. Server time only.
4. Per-game serial execution (in-memory lock) + DB update conditioned on ply count.
5. `moveNo` must equal the server ply, or `STALE_MOVE`.
6. Ratings + FINISHED status are written in one transaction. AI games are always unrated.
7. The coach only sees engine facts; output naming moves outside them is rejected.

## Data model
users · games · analyses · ratinghistories · challenges (TTL) · reports · chats, as in PS02 §11.
Deviation: AI side stored as `white|black = null` + `aiColor` + `aiLevel` (instead of the string "AI").
Extra game fields: `ratingDeltaExact`, `initialFen`, `drawOffer`, `pgn`, `endedAt`.

## Events
See `docs/socket-events.md`. REST: see README → API Documentation.

## Decisions
- Elo, flat K = 32 (matches the walkthrough: 1200 beats 1260 → +19 / −19, exact ±18.74).
- Categories by base + 40 × increment: < 3 min bullet, < 8 min blitz, else rapid.
- Clocks start once both players have moved; 20 s abort window per side before that.
- Matchmaking band = min(400, 100 + 50 × ⌊wait / 10 s⌋); both players' bands must contain the gap.
- Timeout when the opponent cannot mate (lone K, K+B, K+N) → draw.
- Claim-win after the opponent has been disconnected ≥ 60 s.
- Cheat flag: average accuracy > 95% over ≥ 5 analysed rated games.
