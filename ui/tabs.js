// @ts-check
// 下のタブ（flags.js で切った画面は出さない）と、何もない所の左右フリック（2027-01-01）。黄色い丸が指と一緒に滑る。
// 画面は1つずつ mount するので、移る時は前の画面の写し（押せない・読まれない）を横に置いて一緒に動かす。
// 指を置いても動かない所＝ボタン・リンク・入力・札（.sw・data-own）・スライダー。実行・入口ではタブ自体が無い。
import { H, pic } from './kit.js';
import { go, after, calm, hop, NA } from './move.js';

const LIST = [['home', 'ホーム', 'tab_home'], ['tasks', 'タスク', 'tab_task'], ['room', '部屋', 'tab_heya'], ['records', '記録', 'tab_kiroku']];
const NG = 'button,a,input,select,textarea,label,.sw,.k-slide,[data-own],[data-nogesture]';
const EDGE = 22; // 画面の左右の端は iOS の身振りに残す

/** @param {HTMLElement} nav index.html の .tabs @param {(name: string) => void} goTo @param {(name: string) => boolean} use 出す画面か（flags.js） */
export function makeTabs(nav, goTo, use) {
  const list = LIST.filter(([n]) => use(n));
  const names = list.map(([n]) => n);
  nav.innerHTML = `<i class="tabs-dot"></i><div>${list.map(([n, label, ic]) => `<a class="tab" data-ui="regime/tabs/${n}" href="#/${n}" aria-label="${label}">${pic(ic)}<span>${label}</span></a>`).join('')}</div>`;
  nav.style.setProperty('--tabs-n', String(list.length));
  const app = /** @type {HTMLElement} */ (document.getElementById('app'));
  const view = /** @type {HTMLElement} */ (document.getElementById('view'));
  const dot = /** @type {HTMLElement} */ (nav.querySelector('.tabs-dot'));
  /** @type {Map<string, HTMLElement>} */
  const last = new Map(); // 画面ごとの、最後に見えていた姿
  let now = '';
  let from = 0; // 指を離した時のずれ（px）
  let way = 0;
  /** @type {any} */
  let old = null; // 前の画面の写し
  /** @type {HTMLElement[]} */
  let side = [];

  const putDot = (x) => { dot.style.transform = `translateX(${Math.max(-0.12, Math.min(list.length - 0.88, x)) * 100}%)`; };
  const clearSide = () => { side.forEach((e) => e.remove()); side = []; };
  function ghost(name) {
    const g = H(`<div class="tabs-ghost" aria-hidden="true" inert></div>`);
    const c = last.get(name);
    g.append(c ? c : H(`<div class="tabs-blank">${pic(list[names.indexOf(name)][2])}</div>`));
    g.style.top = `${app.scrollTop}px`;
    app.append(g);
    return g;
  }

  /** 画面を外す前（main.js の show）。今の姿を写しておく */
  function leave(next) {
    way = 0;
    old?.remove();
    old = null;
    const i = names.indexOf(now);
    const j = names.indexOf(next);
    if (calm() || i < 0 || !view.firstElementChild) return;
    const c = /** @type {HTMLElement} */ (view.cloneNode(true));
    c.removeAttribute('id');
    c.style.transform = `translateY(${-app.scrollTop}px)`;
    c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    last.set(now, c);
    if (j < 0 || i === j) return;
    way = j - i;
    if (Math.abs(way) === 1) { old = ghost(now); old.style.top = '0px'; }
  }

  /** 新しい画面を出した後 */
  function enter(name) {
    const was = names.indexOf(now);
    const i = names.indexOf(name);
    now = name;
    clearSide();
    view.style.transform = '';
    nav.querySelectorAll('.tab').forEach((t) => { if (t.getAttribute('href') === `#/${name}`) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    const dx = from;
    from = 0;
    if (i < 0) return;
    putDot(i);
    if (!way || was < 0) return;
    const W = app.clientWidth || 1;
    const s = Math.sign(way);
    const g = old;
    old = null;
    go(dot, [{ transform: `translateX(${(was - dx / W) * 100}%)` }, { transform: `translateX(${i * 100}%)` }]);
    if (g) {
      go(view, [{ transform: `translateX(${s * W + dx}px)` }, { transform: 'none' }]);
      after(go(g, [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${-s * W}px)` }], { fill: 'both' }), () => g.remove());
    } else go(view, [{ transform: `translateX(${s * 22}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { d: NA * 0.8 }); // 飛ぶ時は、間の画面を見せない
    hop(nav.querySelector('.tab[aria-current] img'));
    way = 0;
  }

  /* ---- 何もない所の左右フリック ---- */
  /** @type {any} */
  let g = null;
  let ate = 0;
  app.addEventListener('pointerdown', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (!e.isPrimary || app.dataset.tabs !== '1' || t.closest(NG) || e.clientX < EDGE || e.clientX > innerWidth - EDGE) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, lx: e.clientX, v: 0, m: '', dx: 0 };
  });
  app.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.m) {
      if (Math.hypot(dx, dy) < 9) return;
      g.m = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      if (g.m === 'y') { g = null; return; }
      try { app.setPointerCapture(g.id); } catch { /* 無くても動く */ }
      const i = names.indexOf(now);
      clearSide();
      if (!calm()) [-1, 1].forEach((s) => { if (names[i + s]) { const n = ghost(names[i + s]); n.dataset.s = String(s); side.push(n); } });
    }
    g.v = 0.6 * g.v + 0.4 * (e.clientX - g.lx) / Math.max(1, e.timeStamp - g.t);
    g.lx = e.clientX;
    g.t = e.timeStamp;
    const i = names.indexOf(now);
    g.dx = (dx > 0 && !names[i - 1]) || (dx < 0 && !names[i + 1]) ? dx * 0.28 : dx; // 端では重くなる
    const W = app.clientWidth || 1;
    view.style.transform = `translateX(${g.dx}px)`;
    side.forEach((n) => { n.style.transform = `translateX(${Number(n.dataset.s) * W + g.dx}px)`; });
    putDot(i - g.dx / W);
  });
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const q = g;
    g = null;
    if (q.m !== 'x') return;
    ate = performance.now();
    const i = names.indexOf(now);
    const W = app.clientWidth || 1;
    const to = e.type !== 'pointercancel' && (Math.abs(q.dx) > W * 0.22 || (Math.abs(q.v) > 0.35 && Math.sign(q.v) === Math.sign(q.dx))) ? names[i - Math.sign(q.dx)] : '';
    if (to) { from = q.dx; goTo(to); return; }
    view.style.transform = '';
    putDot(i);
    go(view, [{ transform: `translateX(${q.dx}px)` }, { transform: 'none' }], { d: 0.2 });
    go(dot, [{ transform: `translateX(${(i - q.dx / W) * 100}%)` }, { transform: `translateX(${i * 100}%)` }], { d: 0.2 });
    const gs = side;
    side = [];
    gs.forEach((n) => after(go(n, [{ transform: n.style.transform }, { transform: `translateX(${Number(n.dataset.s) * W}px)` }], { d: 0.2, fill: 'both' }), () => n.remove()));
  };
  app.addEventListener('pointerup', up);
  app.addEventListener('pointercancel', up);
  app.addEventListener('click', (e) => { if (ate && performance.now() - ate < 80) { ate = 0; e.stopPropagation(); e.preventDefault(); } }, true);

  return { leave, enter };
}
