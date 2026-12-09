import http from 'node:http';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';
import { createRealtime } from './realtime/index.js';
import { loadLiveGames, stopTicker } from './services/scheduler.service.js';

async function main() {
  await connectDb();
  const app = createApp();
  const server = http.createServer(app);
  createRealtime(server);
  const live = await loadLiveGames();
  server.listen(env.port, () => {
    console.log(`[server] http://localhost:${env.port}  (live games restored: ${live})`);
  });

  const shutdown = () => {
    stopTicker();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[server] failed to start:', err.message);
  if (/ECONNREFUSED|Server selection/i.test(err.message)) {
    console.error('Is MongoDB running? Start a local replica set with `npm run db` or set MONGO_URI to Atlas.');
  }
  process.exit(1);
});
