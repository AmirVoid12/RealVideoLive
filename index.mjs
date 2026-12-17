import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import syncEngine from './core/syncEngine.js';
import logger from './core/logger.js';
import { safeBroadcast } from './utils/safeEmit.js';
import { PORT, VIDEO_CACHE_SECONDS, HEARTBEAT_INTERVAL_MS } from './core/config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.mp4')) {
      res.setHeader('Cache-Control', `public, max-age=${VIDEO_CACHE_SECONDS}`);
      res.setHeader('Accept-Ranges', 'bytes');
    }
  },
}));

function broadcastViewers() {
  safeBroadcast(wss, { type: 'viewers', count: wss.clients.size });
}

wss.on('connection', (ws) => {
  logger.info(`Client connected. Total: ${wss.clients.size}`);

  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  syncEngine.sendInitialState(ws);
  broadcastViewers();

  ws.on('message', (raw) => {
    try {
      syncEngine.handleClientMessage(ws, wss, raw.toString());
    } catch (err) {
      logger.error('Message handling error:', err.message);
    }
  });

  ws.on('close', () => {
    logger.info(`Client disconnected. Total: ${wss.clients.size}`);
    broadcastViewers();
  });
  ws.on('error', (err) => logger.error('WebSocket error:', err.message));
});

wss.on('error', (err) => logger.error('WSS error:', err.message));

const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, HEARTBEAT_INTERVAL_MS);

wss.on('close', () => clearInterval(heartbeat));

process.on('uncaughtException', (err) => logger.error('Uncaught exception:', err.message));
process.on('unhandledRejection', (reason) => logger.error('Unhandled rejection:', reason));

function shutdown() {
  logger.info('Shutting down...');
  wss.clients.forEach((client) => client.close());
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  logger.info(`RealVideoLive running on http://localhost:${PORT}`);
});
