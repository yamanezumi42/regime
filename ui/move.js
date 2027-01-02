// @ts-check
// 動き（2027-01-01・見本/新しい見た目/道具/動かす.js の go・hazumu・wa・tobu・nami・hirogaru・niku）。
// 動かすのは transform・translate・scale・rotate・opacity だけ。動きを減らす設定では何も動かさず、すぐ次へ進む。常に動く物は作らない。
import { H } from './kit.js';
import { mark } from '../icons/marks.js';

export const HA = 0.12;
export const NA = 0.25;
export const E_IN = 'cubic-bezier(.16,1,.3,1)';
export const E_BACK = 'cubic-bezier(.34,1.45,.5,1)';
export const E_OUT = 'cubic-bezier(.5,0,.8,.4)';

/** 動きを減らす（端末の設定・開いて確かめの台本 window.__regimeCalm） */
export const calm = () => /** @type {any} */ (window).__regimeCalm === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** q＝{ d 秒, o 待ち, e 緩急, fill } @returns {Animation | null} */
export function go(el, frames, q = /** @type {any} */ ({})) {
  if (!el || calm() || !el.animate) return null;
  return el.animate(frames, { duration: (q.d || NA) * 1000, delay: (q.o || 0) * 1000, easing: q.e || E_IN, fill: q.fill || 'backwards' });
}
/** 動きの終わりに1回だけ（動かさない時はすぐ） */
export function after(a, f) {
  if (!a) { f(); return; }
  let n = 0;
  a.onfinish = a.oncancel = () => { if (!n++) f(); };
}
// 長押しの途中で画面が替わる時：指を離した時の click が、指の下に来た次の画面のボタンを押さないようにする（次に指を置くまで効かせない）
export function deafen() {
  const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
  addEventListener('click', eat, true);
  addEventListener('pointerdown', () => removeEventListener('click', eat, true), { capture: true, once: true });
}
export const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/** 弾む */
export const hop = (el, o = 0, k = 1.16) => go(el, [{ scale: 1 }, { scale: k, offset: 0.3 }, { scale: 1 }], { o, e: E_BACK });
/** 左右に小さく振る（まだできない物を押した時） */
export const nope = (el) => go(el, [{ translate: '0 0' }, { translate: '-4px 0' }, { translate: '4px 0' }, { translate: '0 0' }], { d: 0.2 });
/** 中身が下から順に */
export const wave = (list, y = 12, o = 0) => [...list].filter(Boolean).slice(0, 12).forEach((e, i) => go(e, [{ translate: `0 ${y}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { d: HA * 1.5, o: o + Math.min(0.11, i * 0.016) }));
/** 奥から出る（札・台） */
export const grow = (el, o = 0, k = 0.72) => go(el, [{ scale: k, opacity: 0 }, { scale: 1, opacity: 1 }], { d: HA * 1.5, o, e: E_BACK });

/** 輪が広がって消える */
export function ring([x, y], r = 46, o = 0) {
  if (calm()) return;
  const e = H('<div class="k-ring"></div>');
  document.body.append(e);
  after(go(e, [{ translate: `${x}px ${y}px`, scale: 0.2, opacity: 1 }, { translate: `${x}px ${y}px`, scale: r / 30, opacity: 0 }], { d: NA * 1.3, o, fill: 'both' }), () => e.remove());
}

/** html の絵が a から b へ弧を描いて飛ぶ。着いたら f */
export function fly(html, a, b, f = () => {}, d = 0.42) {
  if (calm()) { f(); return; }
  const e = H(`<div class="k-fly">${html}</div>`);
  document.body.append(e);
  const fr = [];
  const h = Math.min(120, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.24) + 14;
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    const q = k * k * (3 - 2 * k) * 0.35 + (1 - (1 - k) ** 3) * 0.65;
    fr.push({ transform: `translate(${a[0] + (b[0] - a[0]) * q}px,${a[1] + (b[1] - a[1]) * q - h * 4 * q * (1 - q)}px) scale(${(1 - 0.25 * k) * (1 + 0.5 * Math.sin(k * Math.PI))})` });
  }
  after(go(e, fr, { d, e: 'linear', fill: 'both' }), () => { e.remove(); f(); });
}

/* ---- 場面の移り変わり：覆い終わったら次の画面に替え、画面が出たら外す（main.js の show が uncover を呼ぶ） ---- */
/** @type {HTMLElement | null} */
let cover = null;
function put(e, a) {
  cover?.remove();
  cover = e;
  setTimeout(() => { if (cover === e) uncover(); }, 5000); // 画面が替わらなかった時も、覆いを残さない
  return new Promise((res) => after(a, () => res(true)));
}

/** 押した所の丸が、その色のまま画面いっぱいに広がる（color＝親の変数の名前） */
export function spread([x, y], color) {
  if (calm()) return Promise.resolve(true);
  const e = H(`<div class="k-cover k-spread" style="--b:var(--c-${color})"></div>`);
  document.body.append(e);
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20;
  return put(e, go(e, [{ transform: `translate(${x}px,${y}px) scale(.9)` }, { transform: `translate(${x}px,${y}px) scale(${r / 30})` }], { d: 0.32, e: 'cubic-bezier(.5,0,.2,1)', fill: 'both' }));
}
/** 肉球の判子が押されて、そのまま広がる。覆い終わってから数え始めるので、長さ＝START から数字が出るまでの待ち（0.3秒以内に） */
export function paw([x, y], color) {
  if (calm()) return Promise.resolve(true);
  const e = H(`<div class="k-cover k-paw" style="--b:var(--c-${color})">${mark('niku')}</div>`);
  document.body.append(e);
  const T = (s, r, X = x, Y = y) => `translate(${X}px,${Y}px) rotate(${r}deg) scale(${s})`;
  const big = Math.hypot(innerWidth, innerHeight) / 20;
  return put(e, go(e, [{ transform: T(0.2, -24), easing: E_BACK }, { transform: T(1.15, 0), offset: 0.36, easing: 'cubic-bezier(.6,0,.5,1)' }, { transform: T(big, 8, innerWidth / 2, innerHeight / 2 - big * 18) }], { d: 0.18, e: 'linear', fill: 'both' }));
}
/** 覆いを外す（次の画面が1回描かれてから） */
export function uncover() {
  const e = cover;
  cover = null;
  if (e) requestAnimationFrame(() => requestAnimationFrame(() => e.remove()));
}
/** 今の画面が下へ退く。終わったら f */
export function leave(el, f) {
  after(go(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(26px)', opacity: 0 }], { d: HA, e: E_OUT, fill: 'both' }), f);
}
