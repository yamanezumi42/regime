// @ts-check
// タスクのタブ（2026-12-17 本人）：1回で終わる物の一覧。チェックで済み（もう一度押すと戻す）。習慣（kind: habit）は出さない。
// 中身の正本は置き場の tasks/tasks.json。開くたびに読み直す（ports/tasks_sync.js）。足す・直すのは Claude（tools/task.py）。
import { listTasks } from '../../core/tasks.js';
import { icon } from '../../icons/icons.js';
import { esc } from '../fmt.js';
import { swWrap, attachSwipeDelete } from '../swipe_del.js';

const WD = ['日', '月', '火', '水', '木', '金', '土'];

const md = (k) => { const [y, m, d] = k.split('-').map(Number); return `${m}/${d}（${WD[new Date(y, m - 1, d).getDay()]}）`; };

/** 期限（あと何日）。期限が無くやる日だけある物はやる日 */
function dueLabel(t) {
  if (!t.due) return t.doDate ? `<span class="tk-due">${md(t.doDate)}</span>` : '';
  const left = t.left === 0 ? '今日' : t.left > 0 ? `あと${t.left}日` : `${-t.left}日過ぎ`;
  return `<span class="tk-due${!t.done && t.left <= 0 ? ' is-late' : !t.done && t.left <= 7 ? ' is-near' : ''}">${md(t.due)}<b>${left}</b></span>`;
}

let off = null;
/** @type {any} */
let offSw = () => {};

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const tk = app.tasks;
  const draw = () => {
    const doc = tk.doc();
    const list = doc ? listTasks(doc, app.today()) : [];
    let group = '';
    const rows = list.map((t) => {
      const head = t.group !== group ? `<h2 class="tk-h">${esc(t.group)}</h2>` : '';
      group = t.group;
      return `${head}${swWrap(t.id, `<button class="tk-row${t.done ? ' is-done' : ''}" data-id="${esc(t.id)}" aria-pressed="${t.done}" data-ui="regime/tasks/row">
        <span class="tk-box">${t.done ? icon('check') : ''}</span>
        <span class="tk-main"><span class="tk-title">${esc(t.title)}</span>${dueLabel(t)}</span>
      </button>`, 'tk-sw')}`;
    }).join('');
    const n = tk.pending();
    el.innerHTML = `
    <div class="set tk">
      <h1 class="set-title">タスク${n ? `<button class="tk-send" data-a="send" aria-label="まだ送っていないチェック ${n}件" data-tip="まだ送っていないチェック。押すと送る">${icon('upload')}<b>${n}</b></button>` : ''}</h1>
      <section class="tk-list">${rows}</section>
    </div>`;
    offSw.restore?.();
  };
  el.onclick = (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest('[data-a="send"]')) { tk.flush(); return; }
    const row = /** @type {HTMLElement|null} */ (t.closest('.tk-row'));
    if (!row) return;
    tk.mark(row.dataset.id, row.classList.contains('is-done') ? 'reopen' : 'done');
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
