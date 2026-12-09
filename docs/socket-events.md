# Socket.io events

Connect to the backend URL with `io(API_URL, { auth: { token: <JWT> } })`. The handshake is verified
by `io.use` middleware with the same JWT as REST; the user id is attached to the socket and every
handler reads identity from there, never from the payload. No token = anonymous **spectator**
(can watch, cannot move or chat). A banned user's handshake is rejected with `BANNED`.

Per-socket rate limits: 10 moves/s, 2 chat messages/s, 5 game actions/s, 3 queue joins/s.

## Client → Server

| Event | Payload | Notes |
|---|---|---|
| `queue:join` | `{ timeControl: "1+0" \| "3+2" \| "5+0" \| "10+0", rated: boolean }` | Banned user → `queue:error {code:"BANNED", status:403}` + disconnect |
| `queue:leave` | `{}` | |
| `game:join` | `{ gameId }` | Joins the room; server replies `game:state` (full snapshot). Used on first load, refresh and every reconnect |
| `game:leave` | `{ gameId }` | |
| `game:move` | `{ gameId, uci: "e2e4", promotion?: "q", moveNo }` | `moveNo` must equal the server's ply count, else `STALE_MOVE` |
| `game:resign` | `{ gameId }` | Before move 2 this aborts instead (unrated) |
| `game:abort` | `{ gameId }` | Only before both sides have moved |
| `game:draw-offer` | `{ gameId }` | If the opponent already offered, it's a draw by agreement |
| `game:draw-accept` / `game:draw-decline` | `{ gameId }` | |
| `game:claim-win` | `{ gameId }` | Only when the opponent has been disconnected ≥ 60 s |
| `game:rematch` | `{ gameId }` | When both players send it, a new game with swapped colours starts (`match:found`) |
| `chat:message` | `{ gameId, text }` | Players only; text trimmed to 200 chars, control chars stripped, profanity masked |

## Server → Client

| Event | Payload |
|---|---|
| `match:found` | `{ gameId, colour: "white" \| "black", opponent: { username, rating } }` |
| `queue:joined` / `queue:status` | `{ timeControl, rated, waitedMs, band, suggestAI }` (band widens ±100 → ±400; `suggestAI` after 60 s) |
| `queue:left` | `{}` |
| `queue:error` | `{ code, message, status? }` |
| `game:state` | Full snapshot: `{ id, white, black, mode, rated, timeControl, status, fen, turn, moves[{san,uci,fen,by,timeLeftMs}], clocks{w,b}, clockRunning, abortDeadline, drawOffer, result, endReason, ratingBefore, ratingDelta, ratingDeltaExact, serverTs, yourColor, role, chat[], presence{w,b}, viewers }` |
| `game:moved` | `{ gameId, san, uci, fen, by, clocks: { w, b }, clockRunning, turn, moveNo, serverTs }` |
| `game:error` | `{ code: "ILLEGAL_MOVE" \| "NOT_YOUR_TURN" \| "GAME_OVER" \| "STALE_MOVE" \| "PROMOTION_REQUIRED" \| "NOT_A_PLAYER" \| "TIMEOUT" \| "RATE_LIMITED" \| "UNAUTHENTICATED" \| ..., message, gameId, fen?, moveNo? }` (fen/moveNo let the client roll back) |
| `game:over` | `{ gameId, status, result: "1-0" \| "0-1" \| "1/2-1/2" \| null, reason, ratingBefore: {w,b}, ratingDelta: {w,b}, ratingDeltaExact: {w,b} }` |
| `opponent:status` | `{ gameId, color, connected, since }` |
| `game:viewers` | `{ gameId, count }` |
| `game:draw-offered` | `{ gameId, by }` |
| `game:draw-declined` | `{ gameId }` |
| `game:rematch-offered` | `{ gameId, by }` |
| `chat:message` | `{ gameId, userId, username, text, at }` (sent to the players' room only) |
| `analysis:ready` | `{ gameId }` |
| `challenge:received` | `{ token, from, timeControl, rated }` |
| `lobby:stats` | `{ online, liveGames, inQueue }` (every 3 s) |
| `session:ended` | `{ reason: "BANNED" }`, then the socket is disconnected |

## Anti-cheat demo (devtools)

The app exposes its own socket as `window.arenaSocket` (this grants nothing; any user can open a
socket). In a live game, open the browser console and send a move that is illegal or out of turn:

```js
const gameId = location.pathname.split('/').pop();
arenaSocket.on('game:error', (e) => console.log('server rejected:', e));
arenaSocket.emit('game:move', { gameId, uci: 'e2e5', moveNo: 0 }); // illegal
arenaSocket.emit('game:move', { gameId, uci: 'e7e5', moveNo: 0 }); // black moving on white's turn
```

The server answers `game:error` with `ILLEGAL_MOVE` / `NOT_YOUR_TURN`, the app shows a toast, and the
board does not change. `npm run smoke` (server running) performs the same attacks from Node and
prints PASS/FAIL for each.
