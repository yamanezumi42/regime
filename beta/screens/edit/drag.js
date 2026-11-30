// @ts-check
// 右端の三本線のつまみで並べ替える（SPEC §3-1）。指を離した時に新しい順を返す。

/**
 * @param {HTMLElement} list 行（li[data-id]）の親
 * @param {(ids: string[]) => void} done 並びが変わった時だけ呼ぶ
 */
export function wireDrag(list, done) {
  /** @type {{ li: HTMLElement, y0: number, id: number, before: string[] } | null} */
  let d = null;

  const rows = () => /** @type {HTMLElement[]} */ ([...list.querySelectorAll(':scope > li[data-id]')]);
  const ids = () => rows().map((li) => li.dataset.id || '');

  list.addEventListener('pointerdown', (ev) => {
    const g = /** @type {HTMLElement} */ (ev.target).closest('.ed-grip');
    if (!g) return;
    const li = /** @type {HTMLElement} */ (g.closest('li[data-id]'));
    if (!li) return;
    ev.preventDefault();
    d = { li, y0: ev.clientY, id: ev.pointerId, before: ids() };
    li.classList.add('is-drag');
    try { g.setPointerCapture(ev.pointerId); } catch { /* 古い端末 */ }
  });

  list.addEventListener('pointermove', (ev) => {
    if (!d || ev.pointerId !== d.id) return;
    ev.preventDefault();
    const dy = ev.clientY - d.y0;
    d.li.style.transform = `translateY(${dy}px)`;
    const all = rows();
    const i = all.indexOf(d.li);
    const mid = d.li.getBoundingClientRect().top + d.li.offsetHeight / 2;
    const prev = all[i - 1];
    const next = all[i + 1];
    if (prev && mid < prev.getBoundingClientRect().top + prev.offsetHeight / 2) {
      list.insertBefore(d.li, prev);
      d.y0 -= prev.offsetHeight;
      d.li.style.transform = `translateY(${ev.clientY - d.y0}px)`;
    } else if (next && mid > next.getBoundingClientRect().top + next.offsetHeight / 2) {
      list.insertBefore(next, d.li);
      d.y0 += next.offsetHeight;
      d.li.style.transform = `translateY(${ev.clientY - d.y0}px)`;
    }
  });

  const end = (ev) => {
    if (!d || ev.pointerId !== d.id) return;
    d.li.classList.remove('is-drag');
    d.li.style.transform = '';
    const after = ids();
    const changed = after.join('|') !== d.before.join('|');
    d = null;
    if (changed) done(after);
  };
  list.addEventListener('pointerup', end);
  list.addEventListener('pointercancel', end);
}
