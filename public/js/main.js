import { initTheme } from './theme.js';
import { createSocket } from './socket.js';
import { createPlayer } from './player.js';

const statusEl = document.getElementById('status');
const statusText = document.getElementById('statusText');
const viewersEl = document.getElementById('viewers');

initTheme({
  button: document.getElementById('themeBtn'),
  menu: document.getElementById('themeMenu'),
});

function setStatus(state) {
  statusEl.dataset.state = state;
  statusText.textContent = state === 'live' ? 'live' : state;
}

const socket = createSocket({
  onStatus: setStatus,
  onViewers: (count) => {
    viewersEl.textContent = String(count);
  },
  onState: (state) => player.applyRemoteState(state),
});

const player = createPlayer({ send: socket.send });

socket.connect();
