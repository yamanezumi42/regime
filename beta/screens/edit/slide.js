// @ts-check
// 欄（カードの下に開く所）の高さを、ぬるっと開く・閉じる。
import { EASE } from './flip.js';

export const SLIDE = 220;

export function wireSlide() {
  /** @param {HTMLElement | null} ed @param {boolean} open @param {() => void} [done] */
  return (ed, open, done) => {
    if (!ed) { if (done) done(); return; }
    const h = ed.scrollHeight;
    const an = ed.animate(open ? [{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }] : [{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }],
      { duration: SLIDE, easing: EASE, fill: open ? 'none' : 'forwards' });
    if (done) an.onfinish = done;
  };
}
