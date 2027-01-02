// @ts-check
// 下から出る板（2027-01-01）。外を押す・× で閉じる。板は body に重ねる。画面が替わる時は main.js が closeSheets() で外す。
import { H, mb, sew } from './kit.js';
import { go, after, E_OUT } from './move.js';

/** @type {{ el: HTMLElement, close: (now?: boolean) => void }[]} */
const open = [];

/**
 * @param {string} html 中身
 * @param {{ cls?: string, label?: string, veil?: boolean, x?: boolean, onClose?: () => void, ui?: string }} [o] veil: false＝後ろを暗くしない（止めた板）・x: false＝× を出さない
 * @returns {{ el: HTMLElement, close: (now?: boolean) => void }}
 */
export function openSheet(html, o = {}) {
  const veil = o.veil === false ? null : H('<div class="k-veil"></div>');
  const el = H(`<div class="k-sheet ${o.cls || ''}" role="dialog" ${o.label ? `aria-label="${o.label}"` : ''} ${o.ui ? `data-ui="${o.ui}"` : ''}>${sew}${o.x === false ? '' : mb('x', 'data-close aria-label="閉じる"', 'k-x')}<div class="k-sheet-in">${html}</div></div>`);
  if (veil) document.body.append(veil);
  document.body.append(el);
  let done = false;
  const me = {
    el,
    /** now＝動かさずに外す（画面が替わる時） */
    close(now = false) {
      if (done) return;
      done = true;
      open.splice(open.indexOf(me), 1);
      el.classList.add('is-out');
      veil?.classList.add('is-out');
      after(now ? null : go(el, [{ transform: 'none' }, { transform: 'translateY(105%)' }], { d: 0.15, e: E_OUT, fill: 'both' }), () => el.remove());
      if (veil) after(now ? null : go(veil, [{ opacity: 1 }, { opacity: 0 }], { d: 0.15, fill: 'both' }), () => veil.remove());
      o.onClose?.();
    },
  };
  open.push(me);
  if (veil) go(veil, [{ opacity: 0 }, { opacity: 1 }], { d: 0.2 });
  go(el, [{ transform: 'translateY(100%)' }, { transform: 'none' }]);
  veil?.addEventListener('click', () => me.close());
  el.addEventListener('click', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('[data-close]')) me.close(); });
  return me;
}

/** 開いている板を全部、動かさずに外す */
export const closeSheets = () => [...open].forEach((s) => s.close(true));
