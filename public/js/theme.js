const STORAGE_KEY = 'rvl-theme';
const ANIMATION_MS = 450;

export const THEMES = [
  { id: 'auto', label: 'Auto', colors: null },
  { id: 'dark', label: 'Dark', colors: ['#0b0b12', '#e63946'] },
  { id: 'light', label: 'Light', colors: ['#f3f4f8', '#d62839'] },
  { id: 'amoled', label: 'Amoled', colors: ['#000000', '#ff4d5e'] },
  { id: 'ocean', label: 'Ocean', colors: ['#08131d', '#38bdf8'] },
  { id: 'forest', label: 'Forest', colors: ['#0a130d', '#4ade80'] },
  { id: 'sunset', label: 'Sunset', colors: ['#170e12', '#fb923c'] },
];

const lightQuery = matchMedia('(prefers-color-scheme: light)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function readPreference() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return THEMES.some((t) => t.id === saved) ? saved : 'auto';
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

  menu.innerHTML = '<div class="menu-title">Theme</div>';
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
      <span>${theme.label}</span>
      <svg class="icon check"><use href="#i-check"/></svg>`;
    menu.append(item);
  }

  const items = [...menu.querySelectorAll('.menu-item')];
  const isOpen = () => menu.classList.contains('open');

  function openMenu() {
    menu.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    menu.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
  }

  function select(id) {
    pref = id;
    writePreference(id);
    applyTheme(id, { animate: true });
    items.forEach((el) => el.setAttribute('aria-checked', String(el.dataset.theme === id)));
  }

  button.addEventListener('click', () => (isOpen() ? closeMenu() : openMenu()));

  menu.addEventListener('click', (e) => {
    const item = e.target.closest('.menu-item');
    if (item) select(item.dataset.theme);
  });

  document.addEventListener('click', (e) => {
    if (isOpen() && !menu.contains(e.target) && !button.contains(e.target)) closeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') {
      closeMenu();
      button.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const index = items.indexOf(document.activeElement);
      items[(index + step + items.length) % items.length].focus();
    }
  });

  lightQuery.addEventListener('change', () => {
    if (pref === 'auto') applyTheme(pref, { animate: true });
  });

  applyTheme(pref, { animate: false });
}
