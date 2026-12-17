const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;
const RESUME_RECONNECT_AFTER_MS = 20000;

const MIN_SEND_GAP_MS = 110;

/**
 * WebSocket wrapper with auto reconnect and an ordered send queue.
 * @param {{
 *   onState: (state: object) => void,
 *   onViewers: (count: number) => void,
 *   onStatus: (status: 'connecting' | 'live' | 'reconnecting') => void,
 * }} handlers
 */
export function createSocket({ onState, onViewers, onStatus }) {
  let ws = null;
  let delay = RECONNECT_BASE_MS;
  let reconnectTimer = null;
  let sendTimer = null;
  let lastSent = 0;
  let queue = [];
  let everConnected = false;
  let hiddenAt = 0;

  function connect() {
    clearTimeout(reconnectTimer);
    if (ws) return;

    onStatus(everConnected ? 'reconnecting' : 'connecting');

    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${proto}://${location.host}`);
    ws = socket;

    socket.onopen = () => {
      everConnected = true;
      delay = RECONNECT_BASE_MS;
      onStatus('live');
    };

    socket.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg?.type === 'sync' && msg.state) onState(msg.state);
      else if (msg?.type === 'viewers' && Number.isInteger(msg.count)) onViewers(msg.count);
    };

    socket.onclose = () => {
      if (ws !== socket) return;
      ws = null;
      queue = [];
      clearTimeout(sendTimer);
      sendTimer = null;
      onStatus('reconnecting');

      reconnectTimer = setTimeout(connect, delay);
      delay = Math.min(delay * 1.6, RECONNECT_MAX_MS);
    };
  }

  function flush() {
    if (sendTimer || queue.length === 0) return;

    const wait = Math.max(0, MIN_SEND_GAP_MS - (Date.now() - lastSent));
    sendTimer = setTimeout(() => {
      sendTimer = null;
      const item = queue.shift();
      if (ws?.readyState === WebSocket.OPEN) {
        lastSent = Date.now();
        try {
          ws.send(JSON.stringify(item));
        } catch {}
      }
      flush();
    }, wait);
  }

  /** Queues a message. Back-to-back seeks are merged so only the last one is sent. */
  function send(type, payload) {
    const last = queue[queue.length - 1];
    if (type === 'seek' && last?.type === 'seek') queue[queue.length - 1] = { type, payload };
    else queue.push({ type, payload });
    flush();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      return;
    }
    if (!ws) {
      delay = RECONNECT_BASE_MS;
      connect();
    } else if (hiddenAt && Date.now() - hiddenAt > RESUME_RECONNECT_AFTER_MS) {
      ws.close();
    }
  });

  window.addEventListener('online', () => {
    if (!ws) {
      delay = RECONNECT_BASE_MS;
      connect();
    }
  });

  return { connect, send };
}
