// @ts-check
// 編集画面の見た目だけを直す小道具（書き直さずに class・中身を入れ替える）。st は edit.js の状態。
import { MAX, isGroup, find } from '../../core/tree.js';
import { crumbHtml } from './view.js';

export function setMenu(el, st, on, lv = 0) {
  st.menu = on; st.menuLv = on ? lv : 0;
  el.querySelector('#pop')?.classList.toggle('is-open', on);
  el.querySelector('.et-fab')?.classList.toggle('is-open', on);
  const p2 = /** @type {HTMLElement | null} */ (el.querySelector('#pop2'));
  if (p2) { p2.classList.toggle('is-open', on && !!lv); p2.style.setProperty('--at', String(lv || 1)); }
  if (lv) {
    for (const b of el.querySelectorAll('#pop [data-lv]')) b.classList.toggle('is-on', Number(/** @type {HTMLElement} */ (b).dataset.lv) === lv);
    const kinds = lv === MAX ? [['time', '時間'], ['measure', '計測']] : [['plain', '普通'], ['select', '選択']];
    el.querySelectorAll('#pop2 [data-a="addkind"]').forEach((b, i) => {
      /** @type {HTMLElement} */ (b).dataset.v = kinds[i][0]; b.textContent = kinds[i][1];
    });
  }
}

/** 今いる場所：上の帯のすぐ下にある行の道筋 */
export function crumb(el, st) {
  const head = el.querySelector('.et-head');
  const c = el.querySelector('#crumb');
  if (!head || !c) return;
  const y = head.getBoundingClientRect().bottom + 2;
  let hit = null;
  for (const li of el.querySelectorAll('#list .et-row')) {
    if (li.getBoundingClientRect().bottom > y) { hit = st.rows[Number(/** @type {HTMLElement} */ (li).dataset.row)]; break; }
  }
  c.innerHTML = crumbHtml(hit ? [...hit.path, ...(isGroup(hit.n) ? [hit.n] : [])] : [st.root]);
}

/** 行と、その中身の行・開いた欄（書き直す前の並びで探す） */
export function rowEls(el, st, id) {
  const li = /** @type {HTMLElement | null} */ (el.querySelector(`#list .et-row[data-id="${id}"]`));
  if (!li) return [];
  const r = st.rows[Number(li.dataset.row)];
  const out = [li];
  for (const x of el.querySelectorAll('#list .et-row, #list .et-ed')) {
    const e = /** @type {HTMLElement} */ (x);
    const rr = e.dataset.row ? st.rows[Number(e.dataset.row)] : null;
    if ((rr && rr.path.includes(r.n)) || (e.dataset.ed && (e.dataset.ed === id || find(r.n, e.dataset.ed)))) out.push(e);
  }
  return out;
}

/** はじいた行を開く・閉じる */
export function setSwiped(el, st, id) {
  st.swiped = id;
  for (const li of el.querySelectorAll('.et-row')) {
    const on = /** @type {HTMLElement} */ (li).dataset.id === id;
    li.classList.toggle('is-swiped', on);
    li.classList.toggle('is-reveal', on);
    const line = /** @type {HTMLElement | null} */ (li.querySelector('.et-line'));
    if (line && !on) line.style.transform = '';
  }
}

