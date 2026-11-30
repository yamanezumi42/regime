// @ts-check
// 見本の指の動き：
//  長押し → 上下で並べ替え（まとまりをまたいでよい）・左右で段を上げ下げ。ほかの行は滑って場所を空ける。
//  左へはじく → 右端に鉛筆とごみ箱が出る（夜は鉛筆だけ）。短く押す＝時間の欄の開け閉め（edit.js）。
import { find, height, range, target, LV } from './tree.js';

const HOLD = 380;     // 長押しと見なす ms
const SLOP = 8;       // これより動いたら長押しではない
const STEP = 36;      // 横にこれだけずらすと1段
const IND = 22;       // 1段の字下げ（edit.css の --d × 22px と同じ）
const SETTLE = 150;   // 指を離してから収まるまで ms
const LIFT = 'scale(1.03)'; // 持ち上げたカードの浮き

/**
 * @param {HTMLElement} app
 * @param {{root:()=>any, rows:()=>any[], swiped:()=>string, off:()=>boolean, setSwiped:(id:string)=>void, drop:(n:any, t:any, L:number)=>void}} api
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
    if (g || api.off() || t.closest('input, .mk-acts, .mk-ed')) return;
    const li = /** @type {HTMLElement | null} */ (t.closest('.mk-row'));
    if (!li) return;
    const id = li.dataset.id || '';
    const isRoot = li.classList.contains('is-root');
    g = { mode: 'wait', id, li, isRoot, x0: ev.clientX, y0: ev.clientY, pid: ev.pointerId, timer: 0,
      base: api.swiped() === id ? -openW(li) : 0 };
    if (!isRoot) g.timer = setTimeout(() => startDrag(), HOLD);
  });

  // 持ち上げた行は指に吸い付き、ほかの行は滑って場所を空ける（iOS の並べ替えの動き）。
  // 位置は持ち上げた時の並びで測り、動かすのは transform だけ（並びの計算をやり直さない）。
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
    let oi = 0;
    for (const el of all) {
      const r = rows[Number(el.dataset.row)];
      if (r.n === hit.n) { oi = others.length; continue; }
      if (r.path.includes(hit.n)) { el.style.display = 'none'; continue; }
      others.push({ el, r, top: 0, h: 0, s: 0 });
    }
    for (const s of list.querySelectorAll('.mk-ed')) /** @type {HTMLElement} */ (s).style.display = 'none';
    const lt = list.getBoundingClientRect().top;
    for (const o of others) { const b = o.el.getBoundingClientRect(); o.top = b.top - lt; o.h = b.height; }
    const lb = g.li.getBoundingClientRect();
    g.li.classList.add('is-drag');
    for (const o of others) o.el.classList.add('is-slide');
    Object.assign(g, { mode: 'drag', n: hit.n, h: height(hit.n), lv0: hit.n.lv, others, oi, list, H: lb.height, T0: lb.top - lt,
      line: g.li.querySelector('.mk-line'), dot: g.li.querySelector('.mk-dot'), y: g.y0, x: g.x0, raf: 0, ly0: g.y0 - lt });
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
    const ly = g.y - g.list.getBoundingClientRect().top;   // 指の位置（並びの中の座標）
    const dy = ly - g.ly0;
    g.li.style.transform = `translateY(${dy}px)`;
    // 持ち上げた行の真ん中が、ほかの行の真ん中を越えたら入れ替わる
    const mid = g.T0 + dy + g.H / 2;
    let k = 0;
    for (const o of g.others) if (mid > o.top + o.h / 2) k++;
    g.others.forEach((o, j) => {
      const s = j >= k && j < g.oi ? g.H : (j < k && j >= g.oi ? -g.H : 0);
      if (s !== o.s) { o.s = s; o.el.style.transform = s ? `translateY(${s}px)` : ''; }
    });
    const rows = g.others.map((o) => o.r);
    const rg = range(rows, k, g.h, g.n.lv);
    const dx = g.x - g.x0;
    const steps = dx > 0 ? Math.floor(dx / STEP) : -Math.floor(-dx / STEP);
    const L = Math.max(rg.lo, Math.min(rg.hi, rg.def + steps));
    g.k = k; g.L = L; g.t = target(api.root(), rows, k, L);
    // 横：段の字下げの位置へ滑り、余りの分だけ指について行く
    const rest = dx - (L - g.lv0) * IND;
    g.lineX = (L - g.lv0) * IND + Math.max(-IND, Math.min(IND, rest * 0.35));
    g.line.style.transform = `translateX(${g.lineX}px) ${LIFT}`;
    if (g.dot) g.dot.className = `mk-dot lv${L}`;
    g.li.dataset.lv = LV[L];
  }

  /** はじいて出る幅（鉛筆＋ごみ箱、夜は鉛筆だけ） */
  function openW(li) {
    const a = /** @type {HTMLElement | null} */ (li.querySelector('.mk-acts'));
    return a ? a.offsetWidth + 4 : 0;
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
      g.max = openW(g.li);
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
      // 今の指の位置から、落ちる場所へまっすぐ短く滑って下りる（同じ所なら、ほぼその場で下りるだけ）
      const k = cur.k;
      const top = k < cur.oi ? cur.others[k].top : k > cur.oi ? cur.others[k - 1].top + cur.others[k - 1].h - cur.H : cur.T0;
      cur.li.classList.add('is-settle');
      cur.li.style.transform = `translateY(${cancel ? 0 : top - cur.T0}px)`;
      cur.line.style.transform = cancel ? '' : `translateX(${(cur.L - cur.lv0) * IND}px)`;
      setTimeout(() => api.drop(cur.n, cancel ? null : cur.t, cur.L), SETTLE);
    }
  };
  window.addEventListener('pointerup', (e) => end(e, false));
  window.addEventListener('pointercancel', (e) => end(e, !g || g.mode !== 'drag'));
}

