import stateManager from './stateManager.js';
import logger from './logger.js';
import { CLIENT_SYNC_COOLDOWN_MS, BROADCAST_THROTTLE_MS } from './config.js';
import { throttle } from '../utils/throttle.js';
import { safeEmit, safeBroadcast } from '../utils/safeEmit.js';

const clientLastSync = new WeakMap();

/** Per-client rate limit, so one socket cannot flood the shared state. */
function canSync(ws) {
  const now = Date.now();
  const last = clientLastSync.get(ws) || 0;
  if (now - last < CLIENT_SYNC_COOLDOWN_MS) return false;
  clientLastSync.set(ws, now);
  return true;
}

const throttledBroadcast = throttle((wss, state, sender) => {
  safeBroadcast(wss, { type: 'sync', state }, sender);
}, BROADCAST_THROTTLE_MS);

const timeFrom = (payload) => payload?.currentTime ?? stateManager.getState().currentTime;

const handlers = new Map([
  ['play', (payload) => ({ isPlaying: true, currentTime: timeFrom(payload) })],
  ['pause', (payload) => ({ isPlaying: false, currentTime: timeFrom(payload) })],
  ['seek', (payload) =>
    typeof payload?.currentTime === 'number' ? { currentTime: payload.currentTime } : null],
]);

function handleClientMessage(ws, wss, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }

  if (!msg || typeof msg.type !== 'string') return;

  // Keepalive from the client. Answered before the rate limit and never touches the state.
  if (msg.type === 'ping') {
    safeEmit(ws, { type: 'pong' });
    return;
  }

  if (!canSync(ws)) return;

  const handler = handlers.get(msg.type);
  if (!handler) {
    logger.warn(`Unknown message type: ${msg.type}`);
    return;
  }

  const patch = handler(msg.payload);
  if (!patch || !stateManager.updateState(patch)) return;

  throttledBroadcast(wss, stateManager.getState(), ws);
}

function sendInitialState(ws) {
  safeEmit(ws, { type: 'sync', state: stateManager.getState() });
}

export default { handleClientMessage, sendInitialState };
