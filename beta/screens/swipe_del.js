// @ts-check
// 左へスライドして「削除」（2026-12-22 本人：ホームのその日だけのルーティン・タスク）。
// 形：<div class="sw" data-id="…"><button class="sw-del">…</button><div class="sw-front">…</div></div>
// 前の面を左へ動かすと後ろの削除のボタンが見える。押すと onDelete(id)。ほかを押す・右へ戻すと閉じる。
// スライドの後と、開いている時にほかを押した時の click は通さない（START・チェックを押さない）。
import { icon } from '../icons/icons.js';

const OPEN = 96;  // 開いた時に動かす幅（削除のボタンの幅）
const SLOP = 10;

/** 削除のボタンつきの包み（中身の html を前の面にする） */
export function swWrap(id, inner, cls = '') {
  const e = String(id).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<div class="sw ${cls}" data-sw="${e}"><button class="sw-del" data-swdel="${e}" aria-label="削除">${icon('trash')}<span>削除</span></button><div class="sw-front">${inner}</div></div>`;
}

/**
 * @param {HTMLElement} root 一覧の外側（描き直しても付け直さなくてよい）
 * @param {(id: string) => void} onDelete
 * @returns {(() => void) & { busy: () => boolean, restore: () => void }} 外す関数（busy＝指を置いている・restore＝描き直した後に開いていた行を開き直す）
 */
export function attachSwipeDelete(root, onDelete) {
  /** @type {any} */
  let g = null;
  /** @type {HTMLElement|null} */
  let open = null;
  let eat = 0;
  const front = (w) => /** @type {HTMLElement} */ (w.querySelector('.sw-front'));
  const setX = (w, x, anim) => {
    const f = front(w);
    if (!f) return;
    f.style.transition = anim ? '' : 'none';
    f.style.transform = x ? `translateX(${x}px)` : '';
  };
  const close = () => { if (open && open.isConnected) { setX(open, 0, true); open.classList.remove('is-open'); } open = null; keep = ''; };
  /** 開いている行の id（描き直しても開いたままにする） */
  const openId = () => (open ? open.dataset.sw || '' : '');
  let keep = '';
  const eatClick = () => { eat = Date.now(); };

  const down = (e) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest('.sw-del')) return;
    const w = /** @type {HTMLElement|null} */ (t.closest('.sw'));
    if (open && open !== w) { close(); eatClick(); return; }
    if (!w) return;
    g = { w, id: e.pointerId, x0: e.clientX, y0: e.clientY, base: w === open ? -OPEN : 0, mode: '', x: 0 };
  };
  const move = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.mode && Math.hypot(dx, dy) >= SLOP) {
      g.mode = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (g.mode === 'x') { try { g.w.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ } }
    }
    if (g.mode !== 'x') return;
    e.preventDefault();
    g.w.classList.add('is-moving');
    g.x = Math.max(-OPEN * 1.3, Math.min(0, g.base + dx));
    setX(g.w, g.x, false);
  };
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g; g = null;
    s.w.classList.remove('is-moving');
    if (s.mode === 'x') {
      eatClick();
      if (s.x < -OPEN / 2) { setX(s.w, -OPEN, true); s.w.classList.add('is-open'); open = s.w; } else { setX(s.w, 0, true); s.w.classList.remove('is-open'); if (open === s.w) open = null; }
      keep = openId();
      return;
    }
    if (!s.mode && open === s.w) { close(); eatClick(); } // 開いている行を押した＝閉じるだけ
  };
  const cancel = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g; g = null;
    s.w.classList.remove('is-moving');
    if (s.mode === 'x') setX(s.w, s.base, true);
  };
  const click = (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    const del = /** @type {HTMLElement|null} */ (t.closest('.sw-del'));
    if (del) {
      e.preventDefault(); e.stopPropagation();
      open = null; keep = '';
      onDelete(del.dataset.swdel || '');
      return;
    }
    if (Date.now() - eat < 500) { e.preventDefault(); e.stopPropagation(); }
  };
  root.addEventListener('pointerdown', down, true);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', cancel);
  root.addEventListener('click', click, true);
  const off = () => {
    root.removeEventListener('pointerdown', down, true);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerup', up);
    root.removeEventListener('pointercancel', cancel);
    root.removeEventListener('click', click, true);
  };
  return Object.assign(off, {
    busy: () => !!g,
    restore() {
      if (open && open.isConnected) return;
      const id = open ? open.dataset.sw : keep;
      open = null;
      const w = id ? /** @type {HTMLElement|null} */ ([...root.querySelectorAll('.sw')].find((x) => /** @type {HTMLElement} */ (x).dataset.sw === id) || null) : null;
      if (!w) { keep = ''; return; }
      setX(w, -OPEN, false);
      w.classList.add('is-open');
      open = w;
    },
  });
}
