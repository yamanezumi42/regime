// @ts-check
// 編集画面の見本：書く係（HTML の文字列を作るだけ。状態は edit.js の st を受け取る）。
import { icon } from '../icons/icons.js';
import { LV, isGroup, total, mmss } from './tree.js';
import { wheelHtml, COLORS } from './wheel.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 戻す（左へ曲がる矢印）。やり直すは左右を返して使う
const UNDO = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.6 4.6 3.2 10l5.4 5.4 1.4-1.4L7 11h7a4.5 4.5 0 0 1 0 9h-3v2h3a6.5 6.5 0 0 0 0-13H7l3-3z"/></svg>';
const CHEV = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 5.5 15.5 12 9 18.5 7.6 17.1 12.7 12 7.6 6.9z"/></svg>';

/** 行の点の色：自分の色、無ければ近い祖先の色（無ければ段の色＝class の lvN） */
export function dotStyle(n, path) {
  for (const x of [n, ...[...(path || [])].reverse()]) if (x && x.color !== undefined && x.color !== null) return `background:var(${COLORS[x.color]})`;
  return '';
}

export const label = (n) => esc(n.name || LV[n.lv]);
export const crumbHtml = (path) => path.map((n) => `<span>${label(n)}</span>`).join('<i>›</i>');

function rowHtml(st, n, k, d, root, path) {
  const grp = isGroup(n);
  const tog = grp && !root
    ? `<button class="mk-tog${n.open ? ' is-open' : ''}" data-a="tog" data-id="${n.id}" aria-label="開け閉め">${CHEV}</button>`
    : '<span class="mk-tog"></span>';
  const time = `<span class="mk-sec${grp ? ' is-sum' : ''}">${mmss(total(n))}</span>`;
  const sw = st.swiped === n.id;
  const acts = `<div class="mk-acts"><button class="mk-act" data-a="name" data-id="${n.id}" aria-label="名前を直す">${icon('pencil')}</button>${
    root ? '' : `<button class="mk-act is-del" data-a="del" data-id="${n.id}" aria-label="削除">${icon('trash')}</button>`}</div>`;
  const tag = root ? '<span class="mk-tag">見本</span>' : '';
  return `<li class="mk-row${root ? ' is-root' : ''}${k % 2 ? ' is-alt' : ''}${sw ? ' is-swiped is-reveal' : ''}" data-row="${k}" data-id="${n.id}" style="--d:${d}">
    ${acts}
    <div class="mk-line" data-a="row" data-id="${n.id}">${tog}<span class="mk-dot lv${n.lv}" style="${dotStyle(n, path)}"></span><span class="mk-name${grp || root ? ' is-grp' : ''}">${label(n)}</span>${tag}${time}</div>
  </li>${st.edit === n.id ? edHtml(st, n, d) : ''}`;
}

/** カードの下に開く欄：短く押す＝色と時間のダイヤル／鉛筆＝名前（まとまりは名前の下に色のダイヤル） */
function edHtml(st, n, d) {
  const inp = `<input class="mk-in" data-in="${n.id}" value="${esc(n.name)}" placeholder="${LV[n.lv]}" enterkeyhint="done">`;
  const body = st.kind === 'name'
    ? inp + (isGroup(n) && n.lv > 0 ? wheelHtml(n.id, n.sec, n.color, false) : '')
    : wheelHtml(n.id, n.sec, n.color, true);
  return `<li class="mk-ed" data-ed="${n.id}" data-kind="${st.kind}" style="--d:${d}"><div class="mk-edin">${body}</div></li>`;
}

/** 画面まるごと：左上に戻す・やり直す／夜の行／道筋／並び／＋と吹き出し */
export function pageHtml(st) {
  const root = st.root;
  return `<div class="mk">
    <header class="mk-head">
      <div class="mk-bar"><button class="mk-ur" data-a="undo" aria-label="戻す">${UNDO}</button><button class="mk-ur is-redo" data-a="redo" aria-label="やり直す">${UNDO}</button></div>
      <ol class="mk-rootrow">${rowHtml(st, root, -1, 0, true, [])}</ol>
      <nav class="mk-crumb" id="crumb">${crumbHtml([root])}</nav>
    </header>
    <ol class="mk-list" id="list">${st.rows.map((r, k) => rowHtml(st, r.n, k, r.path.length - 1, false, r.path)).join('')}</ol>
    <div class="mk-pop${st.menu ? ' is-open' : ''}" id="pop">${[1, 2, 3].map((l) =>
      `<button class="mk-pi" data-a="addlv" data-lv="${l}"><span class="mk-dot lv${l}"></span>${LV[l]}</button>`).join('')}</div>
    <button class="mk-fab${st.menu ? ' is-open' : ''}" data-a="menu" aria-label="足す">${icon('plus')}</button>
  </div>`;
}
