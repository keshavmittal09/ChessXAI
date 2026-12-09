# EndGame: Online Chess Arena (AI Based), PS 02 | Team CHESSXAI

Real-time rated chess with server-refereed clocks, Elo ratings and matchmaking, Stockfish AI opponents
running in a Web Worker, and a Game Review where an engine scores every move and an AI coach explains
the mistakes in plain language.

## Team

| Name | Roll No. | GitHub | Primary responsibility |
|------|----------|--------|------------------------|
| Keshav Mittal | 2415800042 | [@keshavmittal09](https://github.com/keshavmittal09) | Realtime: socket auth, game handlers, per-game lock, server clocks, reconnection, spectating |
| Krishna Bansal | 2415800046 | [@Krishnabansal144](https://github.com/Krishnabansal144) | Game logic: matchmaking, end-condition detection, Elo + transactions, AI-game saving, challenges |
| Khushi Saraswat | 2415800044 | [@Khushi-saraswat-007](https://github.com/Khushi-saraswat-007) | Frontend lead: board UX, clocks, game room, lobby, sounds, mobile layout |
| Kratika Rathi | 2415800045 | [@kratikarathi123](https://github.com/kratikarathi123) | Analysis / AI: Stockfish worker, review page, classification + accuracy, AI coach, puzzles |
| Khush Agnihotri | 2415800043 | [@Khushagnihotri](https://github.com/Khushagnihotri) | Platform: auth, admin & moderation, reports, seed data, docs (README, Postman, socket docs) |

## Live Links

- Frontend: https://endgamechessxai.vercel.app
- Backend: https://endgame-api-y799.onrender.com/api/v1/health (free tier, first request can take ~50 s to wake)
- Demo video: _to be added_

## Tech Stack

**MERN + Socket.io.** React 19 (Vite), Node.js, Express 4, MongoDB (Mongoose 8), Socket.io 4.

| Layer | Libraries |
|---|---|
| Frontend | React 19, Vite, React Router 7, Zustand, Tailwind CSS 4, react-chessboard 5, chess.js, Recharts, socket.io-client, axios, sonner, lucide-react, WebAudio (sounds, no assets) |
| Engine | Stockfish 19 lite (WASM, single-threaded) in a Web Worker |
| Backend | Express, Socket.io, Mongoose, chess.js (server validation), zod, helmet, cors, express-rate-limit, bcryptjs, jsonwebtoken, compression |
| AI coach | Google Gemini (optional; falls back to engine-grounded templates) |
| Tooling | Vitest, ESLint 9, Prettier, mongodb-memory-server (local replica set), GitHub Actions CI |

## Features

**P0 (all done)**
- [x] AUTH-1 Signup/login/logout with JWT; protected routes; Socket.io handshake verifies the same JWT
- [x] PLAY-1 Matchmaking for 1+0, 3+2, 5+0, 10+0; band ±100 widening by 50 every 10 s (±400 at 60 s, then "Play AI instead")
- [x] PLAY-2 Server-validated moves (chess.js), promotion picker, castling, en passant; illegal moves rejected
- [x] PLAY-3 Server-owned clocks with increment; a 250 ms ticker detects timeouts even if the loser never sends anything
- [x] PLAY-4 Checkmate, stalemate, threefold, 50-move, insufficient material, resign, timeout (incl. timeout vs insufficient material = draw), draw agreement, abort
- [x] PLAY-5 Reconnection with full state restore (FEN, moves, clocks, chat) after refresh or network drop
- [x] AI-1 Stockfish WASM in a Web Worker with 8 levels (skill level + depth + movetime)
- [x] AI-2 "Thinking…" state; engine never blocks the UI thread
- [x] RATE-1 Elo per category (bullet/blitz/rapid) in one MongoDB transaction with the game result; rating history stored
- [x] REV-1 Game Review: eval per position, eval bar + clickable eval graph, classifications, accuracy % per side
- [x] PROF-1 Profile: ratings per category, rating graph, results donut, recent games, PGN export

**P1 (all done)**
- [x] PLAY-6 Challenge a friend by link (casual/rated, time control, colour), or send directly to a username
- [x] REV-2 Analysis computed once per game and cached (server validates and stores it)
- [x] COACH-1 "Explain this move" from structured engine data (best move, eval before/after, PV); output rejected if it names a move not in the engine line
- [x] SPEC-1 Spectate live games (`/watch/:id`), live games list + online count on the home page, viewer counts
- [x] CHAT-1 In-game chat with profanity filter, mute opponent, disable chat
- [x] ADM-1 Admin: KPIs, reports queue, users table with ban/unban, void game (ratings reverted)

**P2 / bonus**
- [x] PLAY-7 Draw offers (premoves and takebacks not done)
- [x] COACH-2 Post-game summary: 3 key moments + 1 thing to practise
- [x] CHEAT-1 Accounts with >95% average accuracy over 5+ analysed rated games are auto-flagged for admin review
- [x] PUZ-1 Puzzles generated from your own blunders ("find the move you missed")
- [x] Rematch, claim win after opponent is disconnected 60 s, hint button vs AI, sounds with toggle, low-time beep
- [ ] Redis adapter / multi-instance scaling (not done)
- [ ] Glicko-2 (Elo is used, as allowed)

## Architecture

```
 Browser (React + Vite)                                Node.js server (Express + Socket.io)
 ┌──────────────────────────────┐   REST /api/v1     ┌──────────────────────────────────────┐
 │ Pages: Lobby, Game, PlayAI,  │ ─────────────────▶ │ routes → validators (zod) → controllers│
 │ Review, Profile, Admin, ...  │   JWT Bearer       │                                        │
 │                              │                    │ services/game.service.js  ◀── the ONLY │
 │ socket.io-client ────────────┼──── WebSocket ───▶ │   applyMove(), finishGame()   writer   │
 │   (same JWT in handshake)    │ ◀── game:moved ─── │ realtime/ (io auth, game + queue       │
 │                              │     game:over      │   handlers, presence, rate limits)     │
 │ Web Worker: Stockfish WASM   │                    │ clock ticker (250 ms) · matchmaking    │
 │  (AI moves + review evals)   │                    │ per-game async lock                    │
 └──────────────────────────────┘                    └──────────────┬─────────────────────────┘
                                                                     │ Mongoose (transactions)
                                                      ┌──────────────▼──────────────┐   Gemini
                                                      │ MongoDB replica set / Atlas │   (coach,
                                                      │ users games analyses chats  │  optional)
                                                      │ ratinghistories challenges  │
                                                      │ reports                     │
                                                      └─────────────────────────────┘
```

**The server is the referee.** The client only *proposes* moves. `game.service.applyMove()` is the single
function that changes a game: it checks the game is live, the socket's user (never the payload) is the
side to move, `moveNo` matches the server's ply (stale/double sends rejected), validates the move with
chess.js, charges the clock from **server timestamps only**, then persists with an atomic update
conditioned on the previous ply count. All handlers for one game run through an in-memory per-game queue.
Clocks are stored as `remaining + lastMoveAt`, never ticked in the DB; a single 250 ms ticker ends
games on flag-fall or abort even if nobody sends anything. `finishGame()` writes the result, both
players' ratings, rating history and PGN in **one MongoDB transaction**, and is idempotent (a resign
racing a flag-fall rates only once).

**Elo choice:** flat K = 32 (`ELO_K`), matching the PS02 worked example. `newRating = round(R + K·(S − E))`;
both the rounded deltas and the exact deltas (e.g. ±18.74) are stored on the game and shown on the result screen.

**Clock rule:** the clocks start once both sides have made their first move (Lichess convention); before
that, each side has a 20 s abort window (`ABORT_WINDOW_MS`). Aborted games are unrated.

**Review pipeline:** the browser runs Stockfish (depth 12) in a Web Worker with a progress bar and
posts raw evals; the server re-validates every engine move against the real positions and computes the
classifications and accuracy **itself**, so accuracy cannot be faked. The result is cached per game.

**AI coach:** receives only structured facts (FEN, played move, best move, PV, refutation, eval before/after).
The reply is checked: if it mentions any move not in those facts it is discarded and an engine-grounded
template explanation is used instead. Without `AI_API_KEY` the template is always used.

**Frontend & UI/UX system ("Ascendant Realms").** The UI follows the team's approved design system:
a moonlit realm with a serif display face, sage/mint palette and named scenes. Tokens live in
`client/src/index.css` (`@theme`), and shared primitives (`realm-panel`, `realm-btn`, `realm-chip`,
`realm-board`) mean every page inherits the look; pages contain no hard-coded colours.

| Route | Scene | Purpose |
|---|---|---|
| `/` | The Journey | Scroll-driven landing (canvas world, 4 chapters, Oracle difficulty picker) |
| `/login`, `/signup` | The Gateway | Auth with client + server validation |
| `/play` | The Battlefield | Matchmaking, live stats, live games, friend challenge |
| `/ai` | The Oracle | Battle setup (8 named levels) → AI arena |
| `/game/:id`, `/watch/:id` | The Arena / Observatory | 3-column arena: scene info, board, journal + chat |
| `/review/:id` | Chamber of Wisdom | Eval bar/graph, accuracy, AI coach |
| `/puzzles`, `/leaderboard`, `/u/:name`, `/admin` | Trials, Hall of Legends, Your Legacy, Command Centre | |

Performance: only the landing ships in the first bundle; every other scene is a lazy chunk. The realm
backdrop canvas draws **once** on board scenes (game/review/watch/puzzles), runs at ~30 fps elsewhere,
pauses in hidden tabs, caps device-pixel-ratio at 1.5, and honours `prefers-reduced-motion`.

## Local Setup

Requires **Node.js 20+**. No MongoDB install needed: `npm run db` starts a local single-node replica set
(transactions need a replica set) and downloads `mongod` on first run. Or point `MONGO_URI` to Atlas.

```bash
git clone https://github.com/keshavmittal09/ChessXAI.git && cd ChessXAI

# 1. Backend
cd server && npm install && cp .env.example .env      # defaults work locally
npm run db          # terminal 1: local MongoDB replica set on :27017 (leave running)
npm run seed        # terminal 2: demo users + 32 finished games
npm run dev         # terminal 2: API + Socket.io on http://localhost:5000

# 2. Frontend
cd ../client && npm install && cp .env.example .env   # also copies the Stockfish WASM into public/
npm run dev         # http://localhost:5173
```

Checks: `cd server && npm test` (29 unit tests: Elo, clocks, classification, matchmaking, end rules,
coach grounding), `npm run smoke` (two live socket clients: matchmaking, illegal/out-of-turn/stale moves,
reconnect, spectator, resign + Elo), `npm run lint` in both apps.

## Test Credentials

| Email | Password | Role | Notes |
|---|---|---|---|
| admin@demo.com | Admin@123 | ADMIN | Admin panel `/admin` |
| riya@demo.com | Riya@1234 | PLAYER | Blitz 1200 (walkthrough) |
| kabir@demo.com | Kabir@1234 | PLAYER | Blitz 1260 (walkthrough) |
| arjun@demo.com | Arjun@1234 | PLAYER | ~1550 |
| meera@demo.com | Meera@1234 | PLAYER | ~1820 |
| sana@demo.com | Sana@1234 | PLAYER | ~1400 |
| dev@demo.com | Dev@12345 | PLAYER | ~980 |
| vikram@demo.com | Vikram@123 | PLAYER | ~2000, flagged + reported (moderation demo) |

Spectators need no account: open any `/watch/:id` link.

## API Documentation

- REST: Postman collection at [`docs/EndGame.postman_collection.json`](docs/EndGame.postman_collection.json) (login request stores the token automatically)
- Socket.io: every event with payloads in [`docs/socket-events.md`](docs/socket-events.md), including the devtools anti-cheat demo
- Conventions: base `/api/v1`; `Authorization: Bearer <token>`; success `{ success: true, data }`; error
  `{ success: false, error: { code, message, details? } }`; lists accept `?page&limit&sort&search` and return `{ items, page, limit, total, totalPages }`

| Method | Endpoint | Access |
|---|---|---|
| POST | /auth/register, /auth/login, /auth/logout | Public (rate limited) |
| GET | /auth/me | Auth |
| GET | /games/live, /games/:id, /games/:id/pgn | Public |
| POST | /games/ai, /games/ai/:id/moves, /games/ai/:id/end | Player |
| GET/POST | /games/:id/analysis | Player |
| POST | /challenges, /challenges/:token/accept · GET /challenges/:token | Player / Public |
| POST | /coach/explain, /coach/summary | Player |
| GET | /users/:username, /users/:username/games, /leaderboard?category= | Public |
| GET | /puzzles/me | Player |
| POST | /reports | Player |
| GET/PATCH | /admin/stats, /admin/reports(/:id), /admin/users(/:id), /admin/games, /admin/games/:id/void | Admin |

## Deployment

Step-by-step checklist (about 15 minutes): **[DEPLOY.md](DEPLOY.md)**.

- **Backend → Render** (Web Service, root `server`, build `npm install`, start `npm start`). Env: `MONGO_URI`
  (Atlas), `JWT_SECRET`, `CLIENT_URL` (the Vercel URL), `AI_API_KEY`, `NODE_ENV=production`. Sockets need a
  long-running server, so not serverless.
- **Frontend → Vercel** (root `client`, framework Vite). Env: `VITE_API_URL` = Render URL. `client/vercel.json`
  rewrites all routes to `index.html`.
- **DB → MongoDB Atlas** (M0 works; Atlas is a replica set, so transactions work).

## Known Limitations

- The per-game lock and matchmaking queue are in-memory, so the server is single-instance. Running several
  instances needs the Socket.io Redis adapter plus a distributed lock or sticky routing by gameId.
  The conditional (ply-checked) DB update still prevents corrupt state.
- Premoves and takebacks (PLAY-7) are not implemented; draw offers are.
- AI-game clocks are enforced in the browser (AI games are unrated by design); every AI-game move is still validated by the server.
- Review analysis runs in the player's browser (depth 12). There is no server-side engine pool.
- Without `AI_API_KEY` the coach uses engine-grounded template text instead of LLM prose.
- Ratings use Elo, not Glicko-2.

## Credits

- Chess pieces: the **Merida** set by Armando Hernandez Marroquin (GPLv2+), as distributed by lichess.org. See `client/public/pieces/LICENSE.txt`.
- Engine: [Stockfish](https://stockfishchess.org) (GPLv3), compiled to WebAssembly and run in a Web Worker.
