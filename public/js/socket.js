const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;
const RESUME_RECONNECT_AFTER_MS = 20000;

const MIN_SEND_GAP_MS = 110;

const KEEPALIVE_INTERVAL_MS = 30000;
const KEEPALIVE_TIMEOUT_MS = 10000;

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
  let keepaliveTimer = null;
  let keepaliveDeadline = null;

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
      startKeepalive(socket);
    };

    socket.onmessage = (event) => {
      // Any traffic from the server proves the connection is alive.
      clearTimeout(keepaliveDeadline);
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg?.type === 'sync' && msg.state) onState(msg.state);
      else if (msg?.type === 'viewers' && Number.isInteger(msg.count)) onViewers(msg.count);
    };

    socket.onclose = () => handleClosed(socket);
  }

  function handleClosed(socket) {
    if (ws !== socket) return;
    ws = null;
    stopKeepalive();
    queue = [];
    clearTimeout(sendTimer);
    sendTimer = null;
    onStatus('reconnecting');

    reconnectTimer = setTimeout(connect, delay);
    delay = Math.min(delay * 1.6, RECONNECT_MAX_MS);
  }

  /**
   * Sends a ping every 30 s. Browsers cannot see protocol-level pings, so this is a small
   * JSON message. If nothing comes back in time the socket is treated as dead
   * (phone went to sleep, lost network) and we reconnect right away instead of waiting
   * for the browser to notice.
   */
  function startKeepalive(socket) {
    stopKeepalive();
    keepaliveTimer = setInterval(() => {
      if (ws !== socket || socket.readyState !== WebSocket.OPEN) return;
      try {
        socket.send(JSON.stringify({ type: 'ping' }));
      } catch {}
      clearTimeout(keepaliveDeadline);
      keepaliveDeadline = setTimeout(() => dropDead(socket), KEEPALIVE_TIMEOUT_MS);
    }, KEEPALIVE_INTERVAL_MS);
  }

  function stopKeepalive() {
    clearInterval(keepaliveTimer);
    clearTimeout(keepaliveDeadline);
    keepaliveTimer = keepaliveDeadline = null;
  }

  function dropDead(socket) {
    if (ws !== socket) return;
    socket.onclose = null;
    try {
      socket.close();
    } catch {}
    delay = RECONNECT_BASE_MS;
    handleClosed(socket);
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
      dropDead(ws);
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
