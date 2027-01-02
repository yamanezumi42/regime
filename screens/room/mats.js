// @ts-check
// 実行の画面の素材（2027-01-01）：袋1つと合計の数。増えた時だけ、その素材がリュズの所から袋へ飛び込む。袋を押すと種類ごとの数が出る。
import { pic } from '../../ui/kit.js';
import { fly, hop, ring, mid, go, E_BACK } from '../../ui/move.js';

const SHOW_MS = 4000;

/** @param {HTMLElement} el 置く所（ボタン） @param {any} app @param {() => Element | null} [from] 飛んで来る所 @returns {() => void} 毎こま呼ぶ */
export function matRow(el, app, from = () => null) {
  const { room } = app;
  if (!room) return () => {};
  el.hidden = false;
  el.innerHTML = `${pic('fukuro')}<b class="mat-all"></b><span class="mat-pop" hidden>${room.mats.map((m) => `<span class="mat" data-mat="${m}"><img src="${room.icon(m)}" alt="${room.name(m)}"><b></b></span>`).join('')}</span>`;
  const bag = /** @type {HTMLElement} */ (el.firstElementChild);
  const all = /** @type {HTMLElement} */ (el.querySelector('.mat-all'));
  const pop = /** @type {HTMLElement} */ (el.querySelector('.mat-pop'));
  const cells = [...el.querySelectorAll('.mat')].map((c) => ({ b: /** @type {HTMLElement} */ (c.querySelector('b')), n: -1 }));
  let timer = 0;
  el.addEventListener('click', () => {
    clearTimeout(timer);
    pop.hidden = !pop.hidden;
    if (pop.hidden) return;
    go(pop, [{ scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1 }], { d: 0.18, e: E_BACK });
    timer = window.setTimeout(() => { pop.hidden = true; }, SHOW_MS);
  });
  let doc = null;
  const sum = () => { all.textContent = String(cells.reduce((a, x) => a + Math.max(0, x.n), 0)); };
  return () => {
    room.tick();
    if (doc === room.doc()) return;
    doc = room.doc();
    room.mats.forEach((m, i) => {
      const x = cells[i];
      const n = doc.stock[m] || 0;
      if (n === x.n) return;
      const up = x.n >= 0 && n > x.n;
      x.n = n;
      x.b.textContent = String(n);
      const at = up ? from() : null;
      if (!at) { sum(); return; }
      fly(pic(room.icon(m)), mid(at), mid(bag), () => { sum(); hop(bag, 0, 1.28); hop(all, 0, 1.3); ring(mid(bag), 42); });
    });
  };
}
