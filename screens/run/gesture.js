// @ts-check
// 実行の画面の指の動き（2026-12-01 本人）：押す＝止める・再開／左へはじく＝次（済み）／右へはじく＝前／
// 残りの数字を上下になぞる＝秒を増減（離したら確定）。数字の外を下から上へはじく＝5秒伸ばす（2026-12-22 本人）・上から下へ＝この行を消す（2027-01-02 本人）。取り違えないよう、最初に動いた向きで1つに決める。

const SLOP = 10;        // これより動いたら「押す」ではない
const TAP_MS = 600;     // これより長く置いたら「押す」ではない
const STEP = 14;        // なぞりの 1 秒ぶん（px）
const FLICK = 60;       // はじきの距離
const FLICK_SHORT = 30; // 速ければこの距離でもはじき
const FLICK_V = 0.35;   // 速さ（px/ms）
const SKIP = 'button, a, input, select, textarea, label, .run-top, [data-nogesture]';

/**
 * @param {HTMLElement} root 画面全体
 * @param {{ off?: () => boolean, shown: () => number, tap: () => void, swipe: (dir: 'left'|'right') => void,
 *   up?: () => void, down?: () => void, fall?: (dy: number|null) => void, dial: (sec: number|null) => void, commit: (sec: number) => void, drag: (dx: number|null, dir?: 'left'|'right') => void }} on
 */
export function attachGestures(root, on) {
  /** @type {any} */
  let g = null;

  const down = (e) => {
    if (g || on.off?.() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const t = /** @type {HTMLElement} */ (e.target);
    // data-gesture の付いた a（大きな再生の印）は、押すと a のまま開き、はじきは通す（押す＝止める にしない）
    const pass = !!t.closest('[data-gesture]');
    if (!pass && t.closest(SKIP)) return;
    if (!pass) {
      e.preventDefault();
      try { root.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ }
    }
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, y: e.clientY, t: e.timeStamp,
      onNum: !!t.closest('.run-left'), mode: '', val: 0, pass };
  };

  const move = (e) => {
    if (!g || e.pointerId !== g.id) return;
    e.preventDefault();
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.mode && Math.hypot(dx, dy) >= SLOP) {
      if (g.onNum && Math.abs(dy) > Math.abs(dx)) { g.mode = 'dial'; g.val = on.shown() - dy / STEP; g.y = e.clientY; g.t = e.timeStamp; }
      else g.mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'vert';
    }
    if (g.mode === 'dial') {
      const inc = g.y - e.clientY;
      const dt = Math.max(1, e.timeStamp - g.t);
      const v = Math.abs(inc) / dt;
      const mult = v > 2.5 ? 15 : v > 1.6 ? 5 : v > 0.8 ? 2 : 1;  // 速くなぞると大きく動く（長い項目でも数回で届く）
      g.val = Math.max(0, g.val + inc / STEP * mult);
      g.y = e.clientY; g.t = e.timeStamp;
      on.dial(Math.round(g.val));
    } else if (g.mode === 'swipe') on.drag(dx);
    else if (g.mode === 'vert') on.fall?.(Math.max(0, dy));
  };

  const up = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g; g = null;
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0, dt = Math.max(1, e.timeStamp - s.t0);
    if (!s.mode) { if (dt < TAP_MS && !s.pass) on.tap(); return; }
    if (s.mode === 'dial') { on.dial(null); on.commit(Math.round(s.val)); return; }
    if (s.mode === 'vert') {
      const ay = Math.abs(dy);
      const hit = ay > Math.abs(dx) * 1.3 && (ay >= FLICK || (ay >= FLICK_SHORT && ay / dt >= FLICK_V));
      on.fall?.(null);
      if (hit) { if (dy < 0) on.up?.(); else on.down?.(); }
      return;
    }
    if (s.mode !== 'swipe') return;
    const ax = Math.abs(dx);
    const flick = ax > Math.abs(dy) * 1.3 && (ax >= FLICK || (ax >= FLICK_SHORT && ax / dt >= FLICK_V));
    if (flick) { const dir = dx < 0 ? 'left' : 'right'; on.drag(null, dir); on.swipe(dir); }
    else on.drag(null);
  };

  const cancel = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g; g = null;
    if (s.mode === 'dial') on.dial(null);
    if (s.mode === 'swipe') on.drag(null);
    if (s.mode === 'vert') on.fall?.(null);
  };

  // iOS：スクロール・拡大・長押しの選択を出さない
  const noTouch = (e) => { const t = /** @type {HTMLElement} */ (e.target); if (!t.closest(SKIP) || t.closest('[data-gesture]')) e.preventDefault(); };
  const noGest = (e) => e.preventDefault();
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', cancel);
  root.addEventListener('touchmove', noTouch, { passive: false });
  root.addEventListener('gesturestart', noGest);
  return () => {
    root.removeEventListener('touchmove', noTouch);
    root.removeEventListener('gesturestart', noGest);
  };
}
