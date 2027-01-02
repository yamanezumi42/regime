// @ts-check
// 結果の出てくる動きと、上の絵（2027-01-01）。はんこが上から降りて押される（ui/stamp.js）。
import { kindOf } from '../../core/ryuz.js';
import { go, wave, calm, E_BACK, NA } from '../../ui/move.js';
import { stampAll } from '../../ui/stamp.js';

/** いちばん長くやった動きのリュズ（終えた時は成功の絵・途中でやめた時はふだんの絵） */
export function ryuzPic(st, done) {
  /** @type {Record<string, number>} */
  const sum = {};
  for (const x of st.steps) if (!x.rest && !x.prep && !x.choice) { const k = kindOf(x); sum[k] = (sum[k] || 0) + (x.sec || 0); }
  const k = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0] || 'common';
  return `img/ryuz/${done ? `${k}_ok` : 'common_a'}.webp`;
}

/** @param {HTMLElement} el @param {string} pal 仲間の id（空＝いない） @returns {() => void} 止める */
export function enter(el, pal) {
  const q = (s) => /** @type {HTMLElement|null} */ (el.querySelector(s));
  go(q('.res-rz'), [{ scale: 0.7, translate: '0 30px', opacity: 0 }, { scale: 1, translate: '0 0', opacity: 1 }], { d: 0.3, e: E_BACK });
  go(q('.k-board'), [{ translate: '0 60px' }, { translate: '0 0' }], { d: NA });
  el.querySelectorAll('.got-mat').forEach((x, i) => go(x, [{ scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1 }], { d: NA, o: 0.16 + i * 0.05, e: E_BACK }));
  wave(el.querySelectorAll('.res-row'), 12, 0.2);
  const st = q('.res-stamp');
  if (!st) return () => {};
  let gone = false;
  const press = () => { st.classList.remove('is-wait'); go(st.firstElementChild, [{ scale: 1.5 }, { scale: 0.94, offset: 0.6 }, { scale: 1 }], { d: 0.2 }); };
  const body = q('.res-pal');
  const t = window.setTimeout(async () => {
    await stampAll([{ at: st, press }], { body, off: () => gone });
    if (!pal || gone) return;
    const ok = new Image();
    ok.src = `img/friend/${pal}/common_ok.webp`;
    await ok.decode().catch(() => {});
    if (!gone) body?.firstElementChild?.replaceWith(ok);
  }, calm() ? 0 : 420);
  return () => { gone = true; clearTimeout(t); };
}
