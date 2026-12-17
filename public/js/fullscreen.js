const doc = document;

const nativeElement = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;

/**
 * @param {{ player: HTMLElement, video: HTMLVideoElement, onChange: (active: boolean) => void }} opts
 */
export function createFullscreen({ player, video, onChange }) {
  const requestNative = player.requestFullscreen || player.webkitRequestFullscreen;
  const exitNative = doc.exitFullscreen || doc.webkitExitFullscreen;
  const allowed = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled;
  const hasNative = typeof requestNative === 'function' && allowed !== false;
  const hasVideoOnly = typeof video.webkitEnterFullscreen === 'function';

  let pseudo = false;
  let videoFullscreen = false;

  const isActive = () => Boolean(nativeElement()) || pseudo || videoFullscreen;

  function sync() {
    player.classList.toggle('is-fullscreen', isActive());
    onChange(isActive());
  }

  async function lockLandscape() {
    if (!matchMedia('(pointer: coarse)').matches) return;
    if (video.videoHeight > video.videoWidth) return;
    try {
      await screen.orientation.lock('landscape');
    } catch {}
  }

  function unlockOrientation() {
    try {
      screen.orientation.unlock();
    } catch {}
  }

  function setPseudo(on, { fromPopState = false } = {}) {
    if (pseudo === on) return;
    pseudo = on;
    player.classList.toggle('is-pseudo-fs', on);
    doc.documentElement.classList.toggle('fs-lock', on);

    if (on) {
      history.pushState({ rvlFullscreen: true }, '');
    } else if (!fromPopState && history.state?.rvlFullscreen) {
      history.back();
    }
    sync();
  }

  async function enter() {
    if (hasNative) {
      try {
        await requestNative.call(player, { navigationUI: 'hide' });
        lockLandscape();
        return;
      } catch {}
    }

    if (hasVideoOnly) {
      try {
        video.webkitEnterFullscreen();
        return;
      } catch {}
    }

    setPseudo(true);
  }

  async function exit() {
    if (pseudo) {
      setPseudo(false);
    } else if (nativeElement()) {
      try {
        await exitNative.call(doc);
      } catch {}
      unlockOrientation();
    } else if (videoFullscreen) {
      video.webkitExitFullscreen?.();
    }
  }

  const toggle = () => (isActive() ? exit() : enter());

  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
    doc.addEventListener(type, () => {
      if (!nativeElement()) unlockOrientation();
      sync();
    });
  }

  video.addEventListener('webkitbeginfullscreen', () => {
    videoFullscreen = true;
    video.controls = true;
    sync();
  });
  video.addEventListener('webkitendfullscreen', () => {
    videoFullscreen = false;
    video.controls = false;
    sync();
  });

  window.addEventListener('popstate', () => {
    if (pseudo) setPseudo(false, { fromPopState: true });
  });

  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pseudo) setPseudo(false);
  });

  return { toggle, enter, exit, isActive };
}
