import stateManager from './stateManager.js';
import logger from './logger.js';
import { MAX_MESSAGES_PER_SECOND, BROADCAST_THROTTLE_MS } from './config.js';
import { throttle } from '../utils/throttle.js';
import { safeEmit, safeBroadcast } from '../utils/safeEmit.js';

const clientBudget = new WeakMap();

/** Per-client rate limit. Allows short bursts, so commands bunched up by the network are not lost. */
function canSync(ws) {
  const now = Date.now();
  let budget = clientBudget.get(ws);
  if (!budget || now - budget.since >= 1000) clientBudget.set(ws, (budget = { since: now, used: 0 }));
  return ++budget.used <= MAX_MESSAGES_PER_SECOND;
}

// If two people act inside one throttle window, both must get the merged state.
let pendingSender;

const throttledBroadcast = throttle((wss) => {
  safeBroadcast(wss, { type: 'sync', state: stateManager.getState() }, pendingSender);
  pendingSender = undefined;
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

  // A client that was asleep asks for the live position.
  if (msg.type === 'state') {
    sendInitialState(ws);
    return;
  }

  const handler = handlers.get(msg.type);
  if (!handler) {
    logger.warn(`Unknown message type: ${msg.type}`);
    return;
  }

  const patch = handler(msg.payload);
  if (!patch || !stateManager.updateState(patch)) return;

  pendingSender = pendingSender === undefined || pendingSender === ws ? ws : null;
  throttledBroadcast(wss);
}

function sendInitialState(ws) {
  safeEmit(ws, { type: 'sync', state: stateManager.getState() });
}

export default { handleClientMessage, sendInitialState };
