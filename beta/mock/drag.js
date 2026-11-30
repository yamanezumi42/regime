// @ts-check
// 見本の並べ替え：つまみを押して上下へ。同じまとまりの中で動かす。
import { find, isGroup } from './tree.js';

/** @param {HTMLElement} app @param {() => any} getRoot @param {() => void} redraw */
export function wireDrag(app, getRoot, redraw) {
  app.addEventListener('pointerdown', (ev) => {
    const g = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-grip]'));
    if (!g) return;
    ev.preventDefault();
    const id = g.dataset.grip || '';
    const hit = find(getRoot(), id);
    if (!hit) return;
    // 開いたまとまりは閉じてから動かす（中身ごと動く）
    if (isGroup(hit.n) && hit.n.open) { hit.n.open = false; redraw(); }
    const row = /** @type {HTMLElement | null} */ (app.querySelector(`.mk-row[data-id="${id}"]`));
    const list = app.querySelector('#list');
    if (!row || !list) return;
    const sibs = hit.p.kids.filter((k) => k !== hit.n)
      .map((k) => /** @type {HTMLElement | null} */ (app.querySelector(`.mk-row[data-id="${k.id}"]`)))
      .filter(Boolean);
    const startY = ev.clientY;
    const startTop = app.scrollTop;
    const mark = document.createElement('div');
    mark.className = 'mk-mark';
    list.appendChild(mark);
    row.classList.add('is-drag');
    let to = hit.i;

    const move = (e) => {
      const dy = e.clientY - startY + (app.scrollTop - startTop);
      row.style.transform = `translateY(${dy}px)`;
      const box = app.getBoundingClientRect();
      if (e.clientY < box.top + 70) app.scrollTop -= 8;
      else if (e.clientY > box.bottom - 70) app.scrollTop += 8;
      to = 0;
      for (const s of sibs) {
        const r = /** @type {HTMLElement} */ (s).getBoundingClientRect();
        if (e.clientY > r.top + r.height / 2) to++;
      }
      const lr = list.getBoundingClientRect();
      let y;
      if (to < sibs.length) y = /** @type {HTMLElement} */ (sibs[to]).getBoundingClientRect().top;
      else {
        // 最後：同じまとまりの一番下（開いた中身の下）
        const last = sibs.length ? /** @type {HTMLElement} */ (sibs[sibs.length - 1]) : row;
        let el = last;
        const d = Number(getComputedStyle(last).getPropertyValue('--d')) || 0;
        while (el.nextElementSibling && el.nextElementSibling.classList.contains('mk-row')
          && Number(getComputedStyle(el.nextElementSibling).getPropertyValue('--d')) > d) el = /** @type {HTMLElement} */ (el.nextElementSibling);
        y = el.getBoundingClientRect().bottom;
      }
      mark.style.top = `${y - lr.top - 1}px`;
      mark.style.setProperty('--d', row.style.getPropertyValue('--d'));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const kids = hit.p.kids;
      kids.splice(kids.indexOf(hit.n), 1);
      kids.splice(to, 0, hit.n);
      redraw();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}
