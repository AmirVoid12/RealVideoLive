import { attachMenu } from './menu.js';
import { LANGS, getLang, setLang, onLangChange } from './i18n.js';

/**
 * Wires the language button and its menu.
 * @param {{ button: HTMLButtonElement, menu: HTMLElement, code: HTMLElement }} els
 */
export function initLang({ button, menu, code }) {
  const picker = attachMenu({ button, menu });

  function render() {
    const current = getLang();
    code.textContent = LANGS.find((l) => l.id === current).short;
    menu.querySelectorAll('.menu-item').forEach((el) => {
      el.setAttribute('aria-checked', String(el.dataset.lang === current));
    });
  }

  for (const lang of LANGS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'menu-item';
    item.dataset.lang = lang.id;
    item.lang = lang.id;
    item.setAttribute('role', 'menuitemradio');
    item.innerHTML = `<span class="lang-code">${lang.short}</span><span>${lang.label}</span>
      <svg class="icon check"><use href="#i-check"/></svg>`;
    menu.append(item);
  }

  menu.addEventListener('click', (e) => {
    const item = e.target.closest('.menu-item');
    if (!item) return;
    setLang(item.dataset.lang);
    picker.close();
  });

  onLangChange(render);
  render();
}
