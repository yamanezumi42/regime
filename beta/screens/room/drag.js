// @ts-check
// 模様替え：下の板の右上の角のボタンで入/切。入の間だけ、作った家具を指で動かせる（切の間は部屋の上でもふつうに画面が流れ、左右になぞるとタブが替わる。入の間は data-own でタブを動かさない）。
// 押せる所は絵の見えている範囲だけ。離した所で決まる（置ける所の外へは出ない＝core/room.js の fitAt）。
import { boxOf, fitAt } from '../../core/room.js';

/**
 * @param {HTMLElement} stage
 * @param {{ pieces: any[], ratio: number[], floor: number, atOf: (p: any) => { x: number, y: number }, made: (p: any) => boolean,
 *   paint: (p: any, b: any) => void, drop: (p: any, x: number, y: number) => void }} o
 */
export function makeDrag(stage, o) {
  let on = false;
  /** @type {any} */
  let cur = null;
  const pieceAt = (t) => o.pieces.find((p) => p.id === t.closest?.('[data-hit]')?.dataset.hit);

  const down = (e) => {
    const p = on && !cur && pieceAt(e.target);
    if (!p || !o.made(p)) return;
    e.preventDefault();
    const a = o.atOf(p);
    cur = { p, id: e.pointerId, x: e.clientX, y: e.clientY, a, at: a, moved: false, el: e.target.closest('.rm-p') };
    try { stage.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ }
    cur.el.classList.add('is-held');
  };
  const move = (e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const dx = e.clientX - cur.x;
    const dy = e.clientY - cur.y;
    if (!cur.moved && Math.hypot(dx, dy) < 4) return;
    cur.moved = true;
    const r = stage.getBoundingClientRect();
    cur.at = fitAt(cur.p, o.ratio, o.floor, cur.a.x + dx / r.width, cur.a.y + dy / r.height);
    o.paint(cur.p, boxOf(cur.p, cur.at, o.ratio));
  };
  const up = (e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const { p, at, moved, el, a } = cur;
    cur = null;
    el.classList.remove('is-held');
    if (moved && e.type === 'pointerup') o.drop(p, at.x, at.y); else o.paint(p, boxOf(p, a, o.ratio));
  };
  const all = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up };
  for (const [k, f] of Object.entries(all)) stage.addEventListener(k, /** @type {any} */ (f));
  return {
    get on() { return on; },
    get held() { return cur?.p.id || ''; },
    toggle() { on = !on; cur = null; stage.classList.toggle('is-edit', on); stage.toggleAttribute('data-own', on); return on; },
    stop() { for (const [k, f] of Object.entries(all)) stage.removeEventListener(k, /** @type {any} */ (f)); },
  };
}
