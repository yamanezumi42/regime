// @ts-check
// 直しモード 段2：動かす・大きさ（SPEC_直しモード §1-4）。見せるだけ＝CSS の translate・scale を一時的に当てる。
// 本物の css・データは変えない。外す・やめる・送る・画面を移ると、当てた物を全部外す（元の inline の値へ戻す）。
// 指の受け取り：覆いとつまみの pointerdown → 覆いに指を捕まえて（setPointerCapture）引いた量を mv へ。動かさずに離せば「押した」。
import { MV0, moved, targetRect, dragMv } from '../core/tweak.js';

const SLOP = 6; // これより動かなければ押しただけ

/** 当てる。m.prev に元の inline の値を控える */
export function show(m) {
  const el = m.el;
  if (!el || !el.isConnected) return;
  if (!m.prev) m.prev = { translate: el.style.translate, scale: el.style.scale, transition: el.style.transition };
  const v = { ...MV0, ...(m.mv || {}) };
  el.style.transition = 'none'; // 測る時に動きの途中の値を読まないように
  el.style.translate = v.dx || v.dy ? `${v.dx}px ${v.dy}px` : m.prev.translate;
  el.style.scale = v.s !== 1 ? String(v.s) : m.prev.scale;
}

/** 外す（元の inline の値へ） */
export function hide(m) {
  if (m.el && m.prev) Object.assign(m.el.style, m.prev);
  m.prev = null;
}

/** 当てた物を除いた元の枠（x, y, w, h） */
export function baseRect(m) {
  const el = m.el;
  const on = !!m.prev;
  const keep = on ? { translate: el.style.translate, scale: el.style.scale } : null;
  if (on) { el.style.translate = m.prev.translate; el.style.scale = m.prev.scale; }
  const r = el.getBoundingClientRect();
  if (keep) Object.assign(el.style, keep);
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/** 元の枠と直したい枠 */
export function frames(m) {
  const r0 = baseRect(m);
  return { r0, r1: moved(m.mv) ? targetRect(r0, m.mv) : r0 };
}

/** 帯の小さなボタン（←↑↓→・刻み・戻す）。扱った時は true */
export function nudge(st, a) {
  const m = st.marks[st.cur];
  if (a === 'step') { st.step = st.step === 1 ? 4 : 1; return true; }
  const d = { nl: [-1, 0], nr: [1, 0], nu: [0, -1], nd: [0, 1] }[a];
  if (!d && a !== 'reset') return false;
  if (!m) return true;
  const v = { ...MV0, ...(m.mv || {}) };
  m.mv = a === 'reset' ? null : { ...v, dx: v.dx + d[0] * st.step, dy: v.dy + d[1] * st.step };
  show(m);
  return true;
}

/**
 * 覆いとつまみで指を受ける
 * @param {any} st @param {{ tap: (x:number, y:number)=>void, grab: (x:number, y:number)=>number, draw: ()=>void }} h
 *   grab＝押し始めの点で動かす印の番号（無ければ -1。選んでいなければ選ぶ）
 */
export function wireDrag(st, h) {
  const ov = st.q('.tw-ov');
  /** @type {any} */
  let d = null;
  const down = (e) => {
    if (st.touch || d || e.button > 0) return;
    const hd = /** @type {HTMLElement} */ (e.target).closest?.('[data-h]');
    if (!hd && e.target !== ov) return;
    e.preventDefault();
    e.stopPropagation();
    try { ov.setPointerCapture(e.pointerId); } catch { /* 捕まえられなくても動く */ }
    d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, kind: hd ? hd.dataset.h : 'move', go: false, i: -1 };
  };
  const move = (e) => {
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.go) {
      if (Math.hypot(dx, dy) < SLOP) return;
      d.i = d.kind === 'move' ? h.grab(d.x0, d.y0) : st.cur;
      const m = st.marks[d.i];
      if (!m) { d.go = 'dead'; return; }
      const { r1 } = frames(m);
      d.go = true;
      d.start = { ...MV0, ...(m.mv || {}) };
      d.c = { x: r1.x + r1.w / 2, y: r1.y + r1.h / 2 };
      st.root.classList.add('is-drag');
    }
    if (d.go !== true) return;
    const m = st.marks[d.i];
    if (!m) return;
    m.mv = dragMv(d.start, d.kind, dx, dy, { x: d.x0, y: d.y0 }, d.c);
    show(m);
    h.draw();
  };
  const up = (e) => {
    if (!d || e.pointerId !== d.id) return;
    const was = d;
    d = null;
    st.root.classList.remove('is-drag');
    if (!was.go && was.kind === 'move' && e.type === 'pointerup') h.tap(was.x0, was.y0);
    else h.draw();
  };
  st.root.addEventListener('pointerdown', down);
  ov.addEventListener('pointermove', move);
  ov.addEventListener('pointerup', up);
  ov.addEventListener('pointercancel', up);
  // iOS：覆いとつまみの上では、長押しのメニュー・拡大鏡・左端の戻る身振り・2回押しの拡大を止める（押せる物は除く）
  st.root.addEventListener('touchstart', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t === ov || t.closest?.('[data-h]')) e.preventDefault();
  }, { passive: false });
}

/** 当てた translate・scale を除いた枠（帯の位置を決める時の下のタブなど。印でなくてもよい） */
export function plainRect(el) {
  if (!el) return null;
  const k = { translate: el.style.translate, scale: el.style.scale };
  el.style.translate = ''; el.style.scale = '';
  const r = el.getBoundingClientRect();
  Object.assign(el.style, k);
  return r;
}
