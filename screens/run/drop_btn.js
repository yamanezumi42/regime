// @ts-check
// 実行の画面の「この行を消す」ボタン（左下）と、消した直後だけ出る「元に戻す」の札（2027-01-02 本人）。計算は core/drop_row.js・見た目は drop.css。
import { mark } from '../../ui/kit.js';
import { go } from '../../ui/move.js';
import { canDrop } from '../../core/drop_row.js';

/** 続けて押しても、次の行まで消さない間（ミリ秒） */
const AGAIN_MS = 450;

export const dropHtml = `<button class="run-sute" data-a="drop" data-gesture="1" aria-label="消す">${mark('sute')}</button>
    <button class="run-live run-undo" data-a="undrop" aria-label="元に戻す"><i>${mark('modosu')}</i><span></span></button>`;

/** @param {HTMLElement} root .run @param {any} ses @param {() => void} done 消した・戻した後（画面の続き） */
export function dropBtn(root, ses, done) {
  const q = (s) => /** @type {HTMLElement} */ (root.querySelector(s));
  const btn = q('.run-sute');
  const undo = q('.run-undo');
  const main = q('.run-main');
  const stopEl = q('.run-stop');
  let at = -1e9;
  let low = '';
  return {
    /** 消す：中身が沈んで、次の行が上から落ちてくる（下へはらうのも同じ） */
    drop() {
      const w = ses.view();
      if (!w || w.choice) return;
      ses.drop();
      at = performance.now();
      go(main, [{ transform: 'translateY(-110px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { d: 0.32 });
      done();
    },
    /** 押された @param {string} a data-a */
    press(a) {
      if (a === 'drop' && performance.now() - at > AGAIN_MS) this.drop();
      if (a === 'undrop') { ses.undrop(); done(); }
    },
    /** 毎こま：出してよい時だけ出す @param {any} w session の view @param {boolean} stop 止めた板が出ているか */
    draw(w, stop) {
      const off = stop || !canDrop(w.step);
      if (btn.hidden !== off) btn.hidden = off;
      const name = w.undo ? w.undo.name : '';
      if (undo.classList.contains('is-on') !== !!w.undo) undo.classList.toggle('is-on', !!w.undo);
      if (name && undo.lastElementChild?.textContent !== name) /** @type {HTMLElement} */ (undo.lastElementChild).textContent = name;
      const b = w.undo && stop ? `${stopEl.offsetHeight + 12}px` : ''; // 止めた板の上へ
      if (low !== b) { low = b; undo.style.bottom = b; }
    },
  };
}
