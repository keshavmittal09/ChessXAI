import { emitToGame } from './emitter.js';
import * as presence from './presence.js';

/** game:over for finished or aborted games; one place so every exit path looks the same. */
export function broadcastOver(game) {
  if (!game) return;
  const gameId = String(game._id);
  emitToGame(gameId, 'game:over', {
    gameId,
    status: game.status,
    result: game.result,
    reason: game.endReason,
    ratingBefore: game.ratingBefore?.w !== undefined ? game.ratingBefore : null,
    ratingDelta: game.ratingDelta?.w !== undefined ? game.ratingDelta : null,
    ratingDeltaExact: game.ratingDeltaExact?.w !== undefined ? game.ratingDeltaExact : null,
    serverTs: Date.now(),
  });
  setTimeout(() => presence.forget(gameId), 5 * 60_000).unref?.();
}
