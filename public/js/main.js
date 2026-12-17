import { initI18n, onLangChange, t, formatNumber } from './i18n.js';
import { initLang } from './lang.js';
import { initTheme } from './theme.js';
import { createSocket } from './socket.js';
import { createPlayer } from './player.js';

const statusEl = document.getElementById('status');
const statusText = document.getElementById('statusText');
const viewersEl = document.getElementById('viewers');

const viewersPill = document.getElementById('viewersPill');
let state = 'connecting';
let count = null;

initI18n();
initLang({
  button: document.getElementById('langBtn'),
  menu: document.getElementById('langMenu'),
  code: document.getElementById('langCode'),
});
initTheme({
  button: document.getElementById('themeBtn'),
  menu: document.getElementById('themeMenu'),
});

function setStatus(next) {
  state = next;
  statusEl.dataset.state = next;
  statusText.textContent = t(next);
}

function setViewers(next) {
  if (count !== null && next !== count) {
    viewersPill.classList.remove('bump-up', 'bump-down');
    void viewersPill.offsetWidth;
    viewersPill.classList.add(next > count ? 'bump-up' : 'bump-down');
  }
  count = next;
  viewersEl.textContent = formatNumber(next);
}

onLangChange(() => {
  setStatus(state);
  viewersEl.textContent = formatNumber(count ?? 0);
});
setStatus(state);
viewersEl.textContent = formatNumber(0);

const socket = createSocket({
  onStatus: setStatus,
  onViewers: setViewers,
  onState: (state) => player.applyRemoteState(state),
});

const player = createPlayer({ send: socket.send });

socket.connect();
