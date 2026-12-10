import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { registerJobs } from './jobs/index.js';
import { startWorker, stopWorker } from './services/jobQueue.js';
import { startScheduler, stopScheduler } from './services/scheduler.js';
import { initSocket } from './services/socket.js';

await connectDB();

registerJobs();
if (env.WORKER_ENABLED) {
  startWorker({ concurrency: env.QUEUE_CONCURRENCY, pollMs: env.QUEUE_POLL_MS });
  startScheduler();
}

const server = http.createServer(app);
const io = initSocket(server);

server.listen(env.PORT, () => {
  console.log(`API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  // Disconnects the sockets, then closes the HTTP server.
  io.close(async () => {
    stopScheduler();
    await stopWorker();
    await disconnectDB();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
