// @ts-check
// 結果の「秒が変わった行」（2027-01-01 本人）：名前 前の秒 → 新しい秒 と、元に戻すボタン。変わった行が無ければ何も出さない。
import { mark } from '../../ui/kit.js';
import { esc } from '../fmt.js';

/**
 * @param {HTMLElement} host この前に入れる @param {any} app @param {string} run
 * @returns {() => void} 書き直し（止めた時間の答えが変わった時）
 */
export function mountLearn(host, app, run) {
  /** @type {HTMLElement | null} */
  let box = null;
  const draw = () => { box?.remove(); box = build(host, app, run); };
  draw();
  return draw;
}

function build(host, app, run) {
  const rows = app.learner?.rows(run) || [];
  if (!rows.length) return null;
  const box = document.createElement('section');
  box.className = 'res-learn';
  box.innerHTML = `<ul>${rows.map((r) => `<li><span>${esc(r.name)}</span><b>${r.from} → ${r.to}秒</b></li>`).join('')}</ul>
    <button class="k-mb k-push res-learn-undo" data-a="learn-undo" aria-label="元に戻す">${mark('modosu')}</button>`;
  host.before(box);
  box.querySelector('button')?.addEventListener('click', () => { app.learner.undo(run); box.remove(); });
  return box;
}
