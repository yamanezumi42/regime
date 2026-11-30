// @ts-check
// 見本の指の動き：
//  長押し → 上下で並べ替え（まとまりをまたいでよい）・左右で段を上げ下げ。
//  左へはじく → 右端に「編集」とごみ箱が出る。
import { find, height, range, target, LV } from './tree.js';

const HOLD = 380;     // 長押しと見なす ms
const SLOP = 8;       // これより動いたら長押しではない
const STEP = 36;      // 横にこれだけずらすと1段
const OPEN = 136;     // はじいて出る幅（編集＋ごみ箱）

/**
 * @param {HTMLElement} app
 * @param {{root:()=>any, rows:()=>any[], swiped:()=>string, setSwiped:(id:string)=>void, drop:(n:any, t:any, L:number)=>void}} api
 */
export function wireGestures(app, api) {
  /** @type {any} */
  let g = null;

  const swallowClick = () => {
    // 指を離した直後の1回の click だけ捨てる
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); window.removeEventListener('click', stop, true); };
    window.addEventListener('click', stop, true);
    setTimeout(() => window.removeEventListener('click', stop, true), 300);
  };

  app.addEventListener('contextmenu', (e) => e.preventDefault());
  // 並べ替えとはじく間は、画面を流さない（iOS は touchmove を止めないと流れる）
  document.addEventListener('touchmove', (e) => { if (g && (g.mode === 'drag' || g.mode === 'swipe')) e.preventDefault(); }, { passive: false });

  app.addEventListener('pointerdown', (ev) => {
    const t = /** @type {HTMLElement} */ (ev.target);
    if (g || t.closest('input, .mk-acts, .mk-ed')) return;
    const li = /** @type {HTMLElement | null} */ (t.closest('.mk-row'));
    if (!li) return;
    const id = li.dataset.id || '';
    const isRoot = li.classList.contains('is-root');
    g = { mode: 'wait', id, li, isRoot, x0: ev.clientX, y0: ev.clientY, pid: ev.pointerId, timer: 0,
      base: api.swiped() === id ? -OPEN : 0 };
    if (!isRoot) g.timer = setTimeout(() => startDrag(), HOLD);
  });

  function startDrag() {
    if (!g || g.mode !== 'wait') return;
    const hit = find(api.root(), g.id);
    if (!hit) { g = null; return; }
    if (api.swiped()) api.setSwiped('');
    const list = /** @type {HTMLElement} */ (app.querySelector('#list'));
    const all = /** @type {HTMLElement[]} */ ([...list.querySelectorAll('.mk-row')]);
    const rows = api.rows();
    // 動かす行の中身（開いていれば）は隠す＝中身ごと動く
    const others = [];
    for (const el of all) {
      const r = rows[Number(el.dataset.row)];
      if (r.n === hit.n) continue;
      if (r.path.includes(hit.n)) { el.style.display = 'none'; continue; }
      others.push({ el, r });
    }
    for (const s of list.querySelectorAll('.mk-ed')) /** @type {HTMLElement} */ (s).style.display = 'none';
    const mark = document.createElement('div');
    mark.className = 'mk-mark';
    list.appendChild(mark);
    g.li.classList.add('is-drag');
    Object.assign(g, { mode: 'drag', n: hit.n, h: height(hit.n), others, list, mark, top0: app.scrollTop, y: g.y0, x: g.x0, raf: 0 });
    g.dot = g.li.querySelector('.mk-dot');
    place();
    const loop = () => { if (!g || g.mode !== 'drag') return; autoScroll(); g.raf = requestAnimationFrame(loop); };
    g.raf = requestAnimationFrame(loop);
  }

  function autoScroll() {
    if (Math.abs(g.y - g.y0) < 24) return; // 端の行を長押ししただけでは流さない
    const box = app.getBoundingClientRect();
    const head = app.querySelector('.mk-head');
    const topEdge = (head ? head.getBoundingClientRect().bottom : box.top) + 40;
    let v = 0;
    if (g.y < topEdge) v = -Math.min(14, (topEdge - g.y) / 3 + 2);
    else if (g.y > box.bottom - 60) v = Math.min(14, (g.y - box.bottom + 60) / 3 + 2);
    if (v) { const s = app.scrollTop; app.scrollTop += v; if (app.scrollTop !== s) place(); }
  }

  function place() {
    const dy = g.y - g.y0 + (app.scrollTop - g.top0);
    g.li.style.transform = `translateY(${dy}px)`;
    let k = 0;
    for (const o of g.others) {
      const b = o.el.getBoundingClientRect();
      if (g.y > b.top + b.height / 2) k++;
    }
    const rows = g.others.map((o) => o.r);
    const rg = range(rows, k, g.h, g.n.lv);
    const dx = g.x - g.x0;
    const steps = dx > 0 ? Math.floor(dx / STEP) : -Math.floor(-dx / STEP);
    const L = Math.max(rg.lo, Math.min(rg.hi, rg.def + steps));
    const t = target(api.root(), rows, k, L);
    g.k = k; g.L = L; g.t = t;
    g.li.style.setProperty('--d', String(L - 1));
    if (g.dot) g.dot.className = `mk-dot lv${L}`;
    g.li.dataset.lv = LV[L];
    const lr = g.list.getBoundingClientRect();
    const y = t.mark < 0 ? (g.others[0] ? g.others[0].el.getBoundingClientRect().top : lr.top)
      : g.others[t.mark].el.getBoundingClientRect().bottom;
    g.mark.style.top = `${y - lr.top - 1}px`;
    g.mark.style.setProperty('--d', String(L - 1));
  }

  window.addEventListener('pointermove', (ev) => {
    if (!g || ev.pointerId !== g.pid) return;
    const dx = ev.clientX - g.x0, dy = ev.clientY - g.y0;
    if (g.mode === 'wait') {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      clearTimeout(g.timer);
      const canSwipe = Math.abs(dx) > Math.abs(dy) && (dx < 0 || g.base < 0);
      if (!canSwipe) { g = null; return; }
      g.mode = 'swipe';
      g.line = g.li.querySelector('.mk-line');
      g.max = g.isRoot ? OPEN / 2 : OPEN;
      if (api.swiped() && api.swiped() !== g.id) api.setSwiped('');
    }
    if (g.mode === 'swipe') {
      g.dx = Math.max(-g.max - 20, Math.min(0, g.base + dx));
      g.line.style.transition = 'none';
      g.line.style.transform = `translateX(${g.dx}px)`;
    } else if (g.mode === 'drag') {
      g.x = ev.clientX; g.y = ev.clientY;
      place();
    }
  });

  const end = (ev, cancel) => {
    if (!g || ev.pointerId !== g.pid) return;
    const cur = g;
    g = null;
    clearTimeout(cur.timer);
    if (cur.mode === 'swipe') {
      swallowClick();
      const open = !cancel && cur.dx < -cur.max / 3;
      cur.line.style.transition = '';
      cur.line.style.transform = open ? `translateX(${-cur.max}px)` : '';
      api.setSwiped(open ? cur.id : '');
    } else if (cur.mode === 'drag') {
      cancelAnimationFrame(cur.raf);
      swallowClick();
      cur.mark.remove();
      api.drop(cur.n, cancel ? null : cur.t, cur.L);
    }
  };
  window.addEventListener('pointerup', (e) => end(e, false));
  window.addEventListener('pointercancel', (e) => end(e, !g || g.mode !== 'drag'));
}

