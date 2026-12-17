const STORAGE_KEY = 'rvl-lang';

export const LANGS = [
  { id: 'en', label: 'English', short: 'EN', dir: 'ltr' },
  { id: 'fa', label: 'فارسی', short: 'فا', dir: 'rtl' },
];

const DICT = {
  en: {
    watching: 'watching',
    viewers: 'Viewers',
    connecting: 'connecting',
    live: 'live',
    reconnecting: 'reconnecting',
    theme: 'Theme',
    changeTheme: 'Change theme',
    language: 'Language',
    by: 'By',
    github: 'RealVideoLive on GitHub',
    hintPlay: 'play',
    hintFullscreen: 'fullscreen',
    hintMute: 'mute',
    seek: 'Seek',
    play: 'Play',
    pause: 'Pause',
    mute: 'Mute',
    unmute: 'Unmute',
    volume: 'Volume',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    join: 'Join',
    playFailed: 'Could not start playback. Tap play to try again.',
    videoFailed: 'The video could not be loaded. Check that public/video.mp4 exists.',
    playingMuted: 'Playing muted. Tap to unmute.',
    playbackStarted: 'Playback started. Tap to join in sync.',
    'theme.auto': 'Auto',
    'theme.dark': 'Dark',
    'theme.light': 'Light',
    'theme.amoled': 'Amoled',
    'theme.ocean': 'Ocean',
    'theme.forest': 'Forest',
    'theme.sunset': 'Sunset',
    'theme.violet': 'Violet',
    'theme.rose': 'Rose',
    'theme.sand': 'Sand',
  },
  fa: {
    watching: 'در حال تماشا',
    viewers: 'تماشاگران',
    connecting: 'در حال اتصال',
    live: 'زنده',
    reconnecting: 'اتصال مجدد',
    theme: 'تم',
    changeTheme: 'تغییر تم',
    language: 'زبان',
    by: 'توسط',
    github: 'RealVideoLive در گیت‌هاب',
    hintPlay: 'پخش',
    hintFullscreen: 'تمام‌صفحه',
    hintMute: 'بی‌صدا',
    seek: 'جابه‌جایی در ویدیو',
    play: 'پخش',
    pause: 'توقف',
    mute: 'قطع صدا',
    unmute: 'وصل صدا',
    volume: 'صدا',
    fullscreen: 'تمام‌صفحه',
    exitFullscreen: 'خروج از تمام‌صفحه',
    join: 'پیوستن',
    playFailed: 'پخش شروع نشد. برای تلاش دوباره روی پخش بزنید.',
    videoFailed: 'ویدیو بارگذاری نشد. مطمئن شوید فایل public/video.mp4 وجود دارد.',
    playingMuted: 'ویدیو بدون صدا پخش می‌شود. برای وصل صدا بزنید.',
    playbackStarted: 'پخش شروع شده است. برای همگام‌شدن بزنید.',
    'theme.auto': 'خودکار',
    'theme.dark': 'تیره',
    'theme.light': 'روشن',
    'theme.amoled': 'آمولد',
    'theme.ocean': 'اقیانوس',
    'theme.forest': 'جنگل',
    'theme.sunset': 'غروب',
    'theme.violet': 'بنفش',
    'theme.rose': 'گلبهی',
    'theme.sand': 'شنی',
  },
};

const listeners = new Set();
let current = 'en';

function detect() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.some((l) => l.id === saved)) return saved;
  } catch {}
  return (navigator.language || '').toLowerCase().startsWith('fa') ? 'fa' : 'en';
}

export const getLang = () => current;

export function t(key) {
  return DICT[current][key] ?? DICT.en[key] ?? key;
}

export function formatNumber(value) {
  return new Intl.NumberFormat(current === 'fa' ? 'fa-IR' : 'en-US').format(value);
}

function translateDom() {
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-aria]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  }
  for (const el of document.querySelectorAll('[data-i18n-title]')) {
    el.setAttribute('title', t(el.dataset.i18nTitle));
  }
}

function apply() {
  const lang = LANGS.find((l) => l.id === current);
  const root = document.documentElement;
  root.lang = lang.id;
  root.dir = lang.dir;
  translateDom();
}

/** Switches the interface language, saves it and tells every subscriber. */
export function setLang(id) {
  if (!LANGS.some((l) => l.id === id) || id === current) return;
  current = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {}
  apply();
  listeners.forEach((fn) => fn(id));
}

/** Calls fn whenever the language changes. */
export function onLangChange(fn) {
  listeners.add(fn);
}

export function initI18n() {
  current = detect();
  apply();
}
