import { attachMenu } from './menu.js';
import { t, onLangChange } from './i18n.js';

const STORAGE_KEY = 'rvl-theme';
const ANIMATION_MS = 450;

export const THEMES = [
  { id: 'auto', colors: null },
  { id: 'dark', colors: ['#0f1115', '#7c9cff'] },
  { id: 'light', colors: ['#f4f6fb', '#3b5bdb'] },
  { id: 'amoled', colors: ['#000000', '#f5f5f5'] },
  { id: 'ocean', colors: ['#04263a', '#2fd4e8'] },
  { id: 'forest', colors: ['#0c2a1b', '#a3e063'] },
  { id: 'sunset', colors: ['#33121c', '#ff9f45'] },
  { id: 'violet', colors: ['#1f0f42', '#e37bff'] },
  { id: 'rose', colors: ['#fdeef2', '#d6336c'] },
  { id: 'sand', colors: ['#f6eddc', '#a8611a'] },
];

const lightQuery = matchMedia('(prefers-color-scheme: light)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function readPreference() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return THEMES.some((th) => th.id === saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

function writePreference(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {}
}

const resolve = (pref) => (pref === 'auto' ? (lightQuery.matches ? 'light' : 'dark') : pref);

function syncThemeColorMeta() {
  const meta = document.querySelector('meta[name="theme-color"]');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (meta && bg) meta.setAttribute('content', bg);
}

let animationTimer = null;

function applyTheme(pref, { animate }) {
  const root = document.documentElement;

  if (animate && !reduceMotion.matches) {
    root.classList.add('theme-animating');
    clearTimeout(animationTimer);
    animationTimer = setTimeout(() => root.classList.remove('theme-animating'), ANIMATION_MS);
  }

  root.dataset.theme = resolve(pref);
  syncThemeColorMeta();
}

/**
 * Wires the theme button and its menu.
 * @param {{ button: HTMLButtonElement, menu: HTMLElement }} els
 */
export function initTheme({ button, menu }) {
  let pref = readPreference();
  attachMenu({ button, menu });

  function renderMenu() {
    menu.innerHTML = `<div class="menu-title">${t('theme')}</div>`;
    for (const theme of THEMES) {
      const [bg, accent] = theme.colors || [];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'menu-item';
      item.dataset.theme = theme.id;
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('aria-checked', String(theme.id === pref));
      item.innerHTML = `
        <span class="swatch ${theme.colors ? '' : 'swatch-auto'}"
              ${theme.colors ? `style="--sw-bg:${bg};--sw-accent:${accent}"` : ''}></span>
        <span>${t(`theme.${theme.id}`)}</span>
        <svg class="icon check"><use href="#i-check"/></svg>`;
      menu.append(item);
    }
  }

  function select(id) {
    pref = id;
    writePreference(id);
    applyTheme(id, { animate: true });
    menu
      .querySelectorAll('.menu-item')
      .forEach((el) => el.setAttribute('aria-checked', String(el.dataset.theme === id)));
  }

  menu.addEventListener('click', (e) => {
    const item = e.target.closest('.menu-item');
    if (item) select(item.dataset.theme);
  });

  lightQuery.addEventListener('change', () => {
    if (pref === 'auto') applyTheme(pref, { animate: true });
  });

  onLangChange(renderMenu);
  renderMenu();
  applyTheme(pref, { animate: false });
}
