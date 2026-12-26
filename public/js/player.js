import { createFullscreen } from './fullscreen.js';
import { t, onLangChange } from './i18n.js';

const SEEK_THRESHOLD_PLAYING = 1.5;
const SEEK_THRESHOLD_PAUSED = 0.25;
const REMOTE_GUARD_MS = 300;
const HIDE_DELAY_MS = 3000;
const DOUBLE_TAP_MS = 280;
const KEY_SEEK_SECONDS = 5;
const VOLUME_KEY = 'rvl-volume';

const byId = (id) => document.getElementById(id);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function formatTime(seconds) {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * Builds the custom player UI and the sync logic around the <video> element.
 * @param {{ send: (type: string, payload: object) => void }} deps
 * @returns {{ applyRemoteState: (state: { isPlaying: boolean, currentTime: number }) => void }}
 */
export function createPlayer({ send }) {
  const player = byId('player');
  const video = byId('video');
  const controls = byId('controls');
  const flashEl = byId('flash');
  const spinner = byId('spinner');
  const notice = byId('notice');
  const noticeText = byId('noticeText');
  const noticeBtn = byId('noticeBtn');
  const seekEl = byId('seek');
  const playBtn = byId('playBtn');
  const muteBtn = byId('muteBtn');
  const volumeEl = byId('volume');
  const curEl = byId('cur');
  const durEl = byId('dur');
  const fsBtn = byId('fsBtn');

  let remoteUntil = 0;
  let remoteSeekTarget = null;
  let remoteSeekTimer = null;
  let hideTimer = null;
  let tapTimer = null;
  let spinnerTimer = null;
  let rafId = 0;
  let dragging = false;
  let overControls = false;
  let wakeLock = null;
  let noticeAction = null;
  let noticeKeys = [];
  let lastTap = { time: 0, x: 0, y: 0 };
  let pausedByBrowser = false;
  let lastRemote = null;

  const isRemote = () => performance.now() < remoteUntil;

  const fullscreen = createFullscreen({
    player,
    video,
    onChange: (active) => {
      fsBtn.setAttribute('aria-label', t(active ? 'exitFullscreen' : 'fullscreen'));
      showUi();
    },
  });

  fsBtn.addEventListener('click', () => fullscreen.toggle());

  function showNotice(key, actionKey, action) {
    noticeKeys = [key, actionKey];
    noticeText.textContent = t(key);
    noticeAction = action || null;
    noticeBtn.hidden = !action;
    if (action) noticeBtn.textContent = t(actionKey);
    notice.classList.add('show');
  }

  function hideNotice() {
    notice.classList.remove('show');
    noticeAction = null;
  }

  noticeBtn.addEventListener('click', () => {
    const action = noticeAction;
    hideNotice();
    action?.();
  });

  function flash(icon) {
    flashEl.dataset.icon = icon;
    flashEl.classList.remove('show');
    void flashEl.offsetWidth;
    flashEl.classList.add('show');
  }

  function showSpinner() {
    clearTimeout(spinnerTimer);
    spinnerTimer = setTimeout(() => (spinner.hidden = false), 350);
  }

  function hideSpinner() {
    clearTimeout(spinnerTimer);
    spinner.hidden = true;
  }

  function bufferedEnd() {
    const t = video.currentTime;
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= t + 0.1 && video.buffered.end(i) >= t) {
        return video.buffered.end(i);
      }
    }
    return 0;
  }

  function updateProgress() {
    const duration = video.duration;
    const valid = Number.isFinite(duration) && duration > 0;
    const played = valid ? (video.currentTime / duration) * 100 : 0;
    const buffered = valid ? (bufferedEnd() / duration) * 100 : 0;

    if (!dragging) {
      seekEl.value = String(Math.round(played * 10));
      seekEl.style.setProperty('--p', `${played}%`);
      curEl.textContent = formatTime(video.currentTime);
    }
    seekEl.style.setProperty('--b', `${Math.max(buffered, played)}%`);
  }

  function startProgressLoop() {
    cancelAnimationFrame(rafId);
    const tick = () => {
      updateProgress();
      if (!video.paused && !video.ended) rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  seekEl.addEventListener('input', () => {
    dragging = true;
    const duration = video.duration;
    if (!Number.isFinite(duration)) return;
    const value = Number(seekEl.value);
    seekEl.style.setProperty('--p', `${value / 10}%`);
    curEl.textContent = formatTime((value / 1000) * duration);
  });

  seekEl.addEventListener('change', () => {
    const duration = video.duration;
    if (Number.isFinite(duration)) video.currentTime = (Number(seekEl.value) / 1000) * duration;
    dragging = false;
    showUi();
  });

  seekEl.addEventListener('pointercancel', () => {
    dragging = false;
  });

  seekEl.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    seekBy(e.key === 'ArrowRight' ? KEY_SEEK_SECONDS : -KEY_SEEK_SECONDS);
  });

  function seekBy(seconds) {
    const duration = Number.isFinite(video.duration) ? video.duration : Infinity;
    video.currentTime = clamp(video.currentTime + seconds, 0, duration);
  }

  function showUi() {
    player.dataset.ui = 'visible';
    clearTimeout(hideTimer);
    if (!video.paused && !dragging) hideTimer = setTimeout(hideUi, HIDE_DELAY_MS);
  }

  function hideUi() {
    const focused = document.activeElement;
    const keyboardInside = controls.contains(focused) && focused.matches(':focus-visible');
    if (video.paused || dragging || overControls || keyboardInside) return;
    player.dataset.ui = 'hidden';
  }

  controls.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') overControls = true;
  });
  controls.addEventListener('pointerleave', () => {
    overControls = false;
    showUi();
  });

  player.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') showUi();
  });
  player.addEventListener('focusin', showUi);
  player.addEventListener('contextmenu', (e) => e.preventDefault());

  function onPlayState() {
    const playing = !video.paused && !video.ended;
    player.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-label', t(playing ? 'pause' : 'play'));

    if (playing) startProgressLoop();
    else cancelAnimationFrame(rafId);

    updateProgress();
    showUi();
    syncWakeLock();
  }

  function playLocal() {
    return video.play().catch((err) => {
      if (err.name !== 'AbortError' && !video.error) {
        showNotice('playFailed');
      }
    });
  }

  function togglePlay() {
    if (video.paused) playLocal();
    else video.pause();
  }

  playBtn.addEventListener('click', togglePlay);

  async function syncWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      const shouldHold = !video.paused && document.visibilityState === 'visible';
      if (shouldHold && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => (wakeLock = null));
      } else if (!shouldHold && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch {}
  }

  document.addEventListener('visibilitychange', () => {
    syncWakeLock();
    if (!document.hidden && pausedByBrowser) {
      pausedByBrowser = false;
      send('state');
    }
  });

  function saveVolume() {
    try {
      localStorage.setItem(VOLUME_KEY, JSON.stringify({ v: video.volume, m: video.muted }));
    } catch {}
  }

  function loadVolume() {
    try {
      const saved = JSON.parse(localStorage.getItem(VOLUME_KEY));
      if (!saved) return;
      video.volume = clamp(Number(saved.v) || 0, 0, 1);
      video.muted = Boolean(saved.m);
    } catch {}
  }

  function updateVolumeUi() {
    const muted = video.muted || video.volume === 0;
    const level = muted ? 0 : video.volume;
    player.classList.toggle('is-muted', muted);
    muteBtn.setAttribute('aria-label', t(muted ? 'unmute' : 'mute'));
    volumeEl.value = String(level);
    volumeEl.style.setProperty('--p', `${level * 100}%`);
    volumeEl.style.setProperty('--b', `${level * 100}%`);
  }

  muteBtn.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 0.5;
    saveVolume();
  });

  volumeEl.addEventListener('input', () => {
    video.volume = Number(volumeEl.value);
    video.muted = video.volume === 0;
    saveVolume();
  });

  video.addEventListener('volumechange', updateVolumeUi);

  video.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const now = performance.now();
    const isDoubleTap =
      now - lastTap.time < DOUBLE_TAP_MS &&
      Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40;

    clearTimeout(tapTimer);

    if (isDoubleTap) {
      lastTap.time = 0;
      fullscreen.toggle();
      return;
    }

    lastTap = { time: now, x: e.clientX, y: e.clientY };
    tapTimer = setTimeout(() => {
      if (e.pointerType === 'mouse') togglePlay();
      else if (player.dataset.ui === 'visible' && !video.paused) hideUi();
      else showUi();
    }, DOUBLE_TAP_MS);
  });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, button, textarea, select, [role="menuitemradio"]')) return;

    switch (e.code) {
      case 'Space':
      case 'KeyK':
        e.preventDefault();
        togglePlay();
        break;
      case 'KeyF':
        fullscreen.toggle();
        break;
      case 'KeyM':
        video.muted = !video.muted;
        saveVolume();
        break;
      case 'ArrowLeft':
        seekBy(-KEY_SEEK_SECONDS);
        break;
      case 'ArrowRight':
        seekBy(KEY_SEEK_SECONDS);
        break;
      default:
        return;
    }
    showUi();
  });

  video.addEventListener('play', () => {
    onPlayState();
    if (isRemote()) return;
    flash('play');
    send('play', { currentTime: video.currentTime });
  });

  video.addEventListener('pause', () => {
    onPlayState();
    if (isRemote()) return;
    // Phones pause hidden tabs on their own: that must not pause everyone else.
    if (document.hidden) {
      pausedByBrowser = true;
      return;
    }
    if (!video.ended) flash('pause');
    send('pause', { currentTime: video.currentTime });
  });

  video.addEventListener('seeked', () => {
    updateProgress();
    hideSpinner();

    if (remoteSeekTarget !== null && Math.abs(video.currentTime - remoteSeekTarget) < 0.5) {
      remoteSeekTarget = null;
      return;
    }
    if (!isRemote()) send('seek', { currentTime: video.currentTime });
  });

  video.addEventListener('timeupdate', updateProgress);
  video.addEventListener('progress', updateProgress);
  video.addEventListener('waiting', showSpinner);
  for (const type of ['playing', 'canplay', 'loadeddata']) video.addEventListener(type, hideSpinner);

  for (const type of ['loadedmetadata', 'durationchange']) {
    video.addEventListener(type, () => {
      durEl.textContent = formatTime(video.duration);
      updateProgress();
    });
  }

  video.addEventListener('ended', showUi);
  // The first state can arrive before the duration is known.
  video.addEventListener('loadedmetadata', () => {
    if (lastRemote && lastRemote.currentTime >= video.duration) applyRemoteState(lastRemote);
  });

  video.addEventListener('error', () => {
    hideSpinner();
    showNotice('videoFailed');
  });

  function markRemoteSeek(time) {
    remoteSeekTarget = time;
    clearTimeout(remoteSeekTimer);
    remoteSeekTimer = setTimeout(() => (remoteSeekTarget = null), 5000);
  }

  async function playRemote() {
    flash('play');
    try {
      await video.play();
      hideNotice();
      return;
    } catch (err) {
      if (err.name !== 'NotAllowedError') return;
    }

    const wasMuted = video.muted;
    try {
      video.muted = true;
      await video.play();
      showNotice('playingMuted', 'unmute', () => {
        video.muted = false;
      });
    } catch {
      video.muted = wasMuted;
      showNotice('playbackStarted', 'join', playLocal);
    }
  }

  function applyRemoteState(state) {
    if (!state || typeof state.currentTime !== 'number') return;

    remoteUntil = performance.now() + REMOTE_GUARD_MS;
    lastRemote = state;

    if (Number.isFinite(video.duration) && state.currentTime >= video.duration) {
      state = { isPlaying: false, currentTime: video.duration };
    }

    const threshold = state.isPlaying ? SEEK_THRESHOLD_PLAYING : SEEK_THRESHOLD_PAUSED;
    if (Math.abs(video.currentTime - state.currentTime) > threshold) {
      markRemoteSeek(state.currentTime);
      video.currentTime = state.currentTime;
    }

    if (state.isPlaying && video.paused) {
      playRemote();
    } else if (!state.isPlaying) {
      hideNotice();
      if (!video.paused) {
        flash('pause');
        video.pause();
      }
    }
  }

  onLangChange(() => {
    playBtn.setAttribute('aria-label', t(video.paused ? 'play' : 'pause'));
    fsBtn.setAttribute('aria-label', t(fullscreen.isActive() ? 'exitFullscreen' : 'fullscreen'));
    updateVolumeUi();
    const [key, actionKey] = noticeKeys;
    if (key) noticeText.textContent = t(key);
    if (actionKey) noticeBtn.textContent = t(actionKey);
  });

  loadVolume();
  updateVolumeUi();
  onPlayState();
  if (video.readyState < 2) showSpinner();

  return { applyRemoteState };
}
