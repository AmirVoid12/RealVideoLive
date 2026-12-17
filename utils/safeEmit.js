import { WebSocket } from 'ws';
import logger from '../core/logger.js';

/**
 * Sends JSON to one client. Never throws.
 * @param {WebSocket} ws
 * @param {unknown} data
 * @returns {boolean} true if the message was sent
 */
export function safeEmit(ws, data) {
  try {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
      return true;
    }
  } catch (err) {
    logger.error('safeEmit failed:', err.message);
  }
  return false;
}

/**
 * Sends JSON to every connected client, optionally skipping one.
 * @param {import('ws').WebSocketServer} wss
 * @param {unknown} data
 * @param {WebSocket | null} excludeWs
 */
export function safeBroadcast(wss, data, excludeWs = null) {
  wss.clients.forEach((client) => {
    if (client !== excludeWs) safeEmit(client, data);
  });
}
