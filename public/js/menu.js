/**
 * Adds open/close, outside click, Escape and arrow-key behaviour to a dropdown menu.
 * @param {{ button: HTMLButtonElement, menu: HTMLElement }} els
 * @returns {{ open: () => void, close: () => void, isOpen: () => boolean }}
 */
export function attachMenu({ button, menu }) {
  const isOpen = () => menu.classList.contains('open');

  function open() {
    menu.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
  }

  function close() {
    menu.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
  }

  button.addEventListener('click', () => (isOpen() ? close() : open()));

  document.addEventListener('click', (e) => {
    if (isOpen() && !menu.contains(e.target) && !button.contains(e.target)) close();
  });

  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') {
      close();
      button.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = [...menu.querySelectorAll('.menu-item')];
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const index = items.indexOf(document.activeElement);
      items[(index + step + items.length) % items.length].focus();
    }
  });

  return { open, close, isOpen };
}
