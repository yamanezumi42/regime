// @ts-check
// スライダー（2027-01-01）：つまみは肉球。値は 0〜1。タブの左右の移動とは重ならない（data-own）。
import { mark } from '../icons/marks.js';
import { go, HA } from './move.js';

export const slideHtml = (attrs = '', label = '') => `<div class="k-slide" data-own data-nogesture role="slider" tabindex="0" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" ${attrs}><i></i><u>${mark('niku')}</u></div>`;

/** @param {HTMLElement} el @param {number} v @param {(v: number) => void} [fn] 動かしている間 @param {(v: number) => void} [end] 指を離した時 */
export function wireSlide(el, v, fn, end) {
  let cur = v;
  let on = false;
  const set = (x) => {
    cur = Math.max(0, Math.min(1, x));
    el.style.setProperty('--v', String(cur));
    el.setAttribute('aria-valuenow', String(Math.round(cur * 100)));
  };
  const at = (e) => { const r = el.getBoundingClientRect(); set((e.clientX - r.left - 24) / (r.width - 48)); fn?.(cur); };
  const knob = /** @type {HTMLElement} */ (el.querySelector('u'));
  el.addEventListener('pointerdown', (e) => {
    on = true;
    try { el.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ }
    at(e);
    go(knob, [{ scale: 1 }, { scale: 1.14 }], { d: HA, fill: 'forwards' });
  });
  el.addEventListener('pointermove', (e) => { if (on) at(e); });
  const up = () => { if (!on) return; on = false; knob.getAnimations?.().forEach((a) => a.cancel()); end?.(cur); };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  set(v);
  return { set };
}
