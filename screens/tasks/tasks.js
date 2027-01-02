// @ts-check
// タスクのタブ（2026-12-17 本人・見た目は 2027-01-01）：1回で終わる物の一覧。丸を押すと肉球の判子＝済み（もう一度押すと戻す）。習慣（kind: habit）は出さない。
// 中身の正本は置き場の tasks/tasks.json。開くたびに読み直す（ports/tasks_sync.js）。足す・直すのは Claude（tools/task.py）。まだ送っていない数は設定の「つなぐ」。
import { listTasks } from '../../core/tasks.js';
import { esc, mark, face, pic } from '../../ui/kit.js';
import { go, hop, E_BACK } from '../../ui/move.js';
import { swWrap, attachSwipeDelete } from '../swipe_del.js';

/** 節の印 */
const HEAD = { 今日: 'hi', 期限: 'tokei', 今週: 'hata', いつか: 'tuki' };

/** 期限はあと何日だけ（今日の物は節で分かるので出さない）。やる日だけが先に決まっている物は、その日 */
function dueLabel(t) {
  if (t.due) return t.left === 0 ? '' : `<span class="tk-due${!t.done && t.left < 0 ? ' is-late' : ''}">${mark('tokei')}<b>${t.left > 0 ? `${t.left}日` : `${-t.left}日過ぎ`}</b></span>`;
  if (!t.doDate || t.group === '今日') return '';
  const [, m, d] = t.doDate.split('-').map(Number);
  return `<span class="tk-due"><b>${m}/${d}</b></span>`;
}

let off = null;
/** @type {any} */
let offSw = () => {};

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const tk = app.tasks;
  // 下が空いている時だけ、手帳を書いているフミを小さく置く（空きが絵より低ければ css が隠す・押しても何も起きない）
  const low = app.flags.osewa && app.flags.room ? `<div class="tk-low" aria-hidden="true"><i></i>${pic('img/friend/fumi/study_a.webp')}</div>` : '';
  let shown = '';
  const draw = () => {
    const doc = tk.doc();
    const list = doc ? listTasks(doc, app.today()) : [];
    let group = '';
    const rows = list.map((t) => {
      const head = t.group !== group ? `<h2 class="k-head tk-h${t.group === '今日' ? ' is-now' : ''}">${face(HEAD[t.group])}${esc(t.group)}</h2>` : '';
      group = t.group;
      return `${head}${swWrap(t.id, `<button class="tk-row${t.done ? ' is-done' : ''}" data-id="${esc(t.id)}" aria-pressed="${t.done}" data-ui="regime/tasks/row">
        <span class="tk-box">${mark('niku')}</span><span class="tk-name"><span class="tk-title">${esc(t.title)}</span>${dueLabel(t)}</span></button>`, 'tk-sw')}`;
    }).join('');
    const none = doc ? `<div class="tk-none" data-ui="regime/tasks/none">${pic('zenbu_sunda')}</div>` : '';
    const html = `<div class="tk">${rows ? rows + low : none}</div>`;
    if (html === shown && el.firstElementChild) return; // 送り終わった時など、姿が同じなら触らない（判子の動きを切らない）
    shown = html;
    el.innerHTML = html;
    offSw.restore?.();
  };
  el.onclick = (e) => {
    const row = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('.tk-row'));
    if (!row) return;
    const id = row.dataset.id || '';
    const done = !row.classList.contains('is-done');
    tk.mark(id, done ? 'done' : 'reopen');
    const now = [...el.querySelectorAll('.tk-row')].find((x) => /** @type {HTMLElement} */ (x).dataset.id === id);
    if (!done || !now) return;
    const box = now.querySelector('.tk-box');
    go(box?.firstElementChild, [{ scale: 2.2, opacity: 0 }, { scale: 0.9, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { e: E_BACK });
    hop(box, 0.1, 1.12);
  };
  // 左へスライドして削除＝やめる（drop・履歴は残す・2026-12-22 本人）
  offSw = attachSwipeDelete(el, (id) => tk.mark(id, 'drop'));
  off = app.bus.on('tasks', draw);
  draw();
  tk.pull().then(() => tk.flush());
}

export function unmount() {
  if (typeof off === 'function') off();
  offSw();
  offSw = () => {};
  off = null;
}
