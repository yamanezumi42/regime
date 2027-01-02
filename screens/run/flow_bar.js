// @ts-check
// 実行の画面の下の板（2027-01-01）：次の行の絵と名前・その先の丸3つ。最後の行では旗だけ。行が替わった時だけ書き直す。
import { disc, H } from '../../ui/kit.js';
import { go, after, NA, E_OUT } from '../../ui/move.js';

/** @param {HTMLElement} el .run-next @param {any} app */
export function nextBar(el, app) {
  let key = '-';
  /** @type {any} 前に出していた次の行 */
  let was = null;
  const c = (s) => s.color || 'c1';
  /** @param {any[]} steps @param {number} idx @param {number} dir 1＝次へ・-1＝前へ・0＝動かさない */
  return (steps, idx, dir) => {
    const list = steps.slice(idx + 1, idx + 5).filter((s) => !s.prep);
    const k = list.map((s) => [s.addr, s.name].join()).join('|');
    if (k === key) return;
    key = k;
    const n = list[0];
    const off = dir > 0 && was?.rest && !steps[idx]?.rest && !n?.rest ? was : null; // 早く済んで、次だった休憩が外れた（core/rest.js の replan）
    was = n;
    el.classList.toggle('is-end', !n);
    el.innerHTML = n
      ? `${disc(app.icons.row(n), { z: 56, color: c(n) })}<span data-v="next"></span>${list.slice(1, n.name.length > 6 ? 3 : 4).map((s) => disc(app.icons.row(s), { z: 36, color: c(s), cls: 'run-far' })).join('')}`
      : disc('hata', { z: 56, color: 'surface', attrs: 'role="img" aria-label="終了"' });
    if (n) /** @type {HTMLElement} */ (el.querySelector('[data-v="next"]')).textContent = n.name;
    if (dir) [...el.children].forEach((x, i) => go(x, [{ translate: `${dir * 42}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { d: NA, o: 0.04 + i * 0.02 }));
    if (off) takeOff(el, off, app);
  };
}

/** 休憩の札が板からはがれて、上へ抜ける */
function takeOff(el, s, app) {
  const e = H(`<div class="run-off">${disc(app.icons.row(s), { z: 56, color: s.color || 'c1' })}<b></b></div>`);
  /** @type {HTMLElement} */ (e.lastElementChild).textContent = s.name;
  el.append(e);
  after(go(e, [{ translate: '0 0', rotate: '0deg', opacity: 1 }, { translate: '0 0', rotate: '0deg', opacity: 1, offset: 0.3 }, { translate: '6px -26px', rotate: '-5deg', opacity: 1, offset: 0.55, easing: E_OUT }, { translate: '30px -150px', rotate: '-14deg', opacity: 0 }], { d: 1, fill: 'both' }), () => e.remove());
}
