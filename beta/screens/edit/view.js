// @ts-check
// 編集画面の書く係（HTML の文字列を作るだけ。状態は edit.js の st を受け取る）。画面に説明文は出さない。
import { icon } from '../../icons/icons.js';
import { LV, isGroup, total } from '../../core/tree.js';
import { PALETTE, SKY, isPrep } from '../../core/tree_write.js';
import { mmss, esc, partName } from '../fmt.js';
import { wheelHtml } from './wheel.js';
import { SELECT_SEC } from '../../core/select.js';
import { kindsOf, itemHtml, toolsHtml } from './more.js';

// 戻す（左へ曲がる矢印）。やり直すは左右を返して使う
const UNDO = icon('undo');
const CHEV = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 5.5 15.5 12 9 18.5 7.6 17.1 12.7 12 7.6 6.9z"/></svg>';

/** 段の点の種：まとまりは深さ、小分類（項目・部品）は小分類 */
export const dotLv = (n) => (isGroup(n) ? Math.min(n.lv, 3) : 3);

/** 行の点の色：自分の色、まとまりで無ければ近い祖先の色（無ければ段の色＝class の lvN） */
export function dotStyle(n, path) {
  if (n.t === 'item') return `background:var(--c-${n.color || 'c1'})`;
  if (n.t === 'part') return '';
  for (const x of [n, ...[...(path || [])].reverse()]) if (x && x.color) return `background:var(--c-${x.color})`;
  return '';
}

export const label = (n) => esc(n.t === 'part' ? partName(n.part) : (n.name || LV[Math.min(n.lv, 3)]));
export const crumbHtml = (path) => path.map((n) => `<span>${label(n)}</span>`).join('<i>›</i>');

/** 種類の印（文字ではなく小さな絵）：計測＝ストップウォッチ・選択＝分かれ道 */
function mark(n) {
  if (n.t === 'item' && n.measure) return `<span class="et-kind">${icon('watch')}</span>`;
  if (isGroup(n) && n.sel) return `<span class="et-kind">${icon(n.sel === 'one' ? 'branch' : 'toggle')}</span>`;
  return '';
}

function timeOf(n) {
  if (n.t === 'part' && !n.sec) return '';
  return mmss(total(n));
}

function rowHtml(st, n, k, d, root, path) {
  const grp = isGroup(n);
  const tog = grp && !root
    ? `<button class="et-tog${n.open ? ' is-open' : ''}" data-a="tog" data-id="${n.id}" aria-label="開け閉め">${CHEV}</button>`
    : '<span class="et-tog"></span>';
  const time = `<span class="et-sec${grp ? ' is-sum' : ''}">${timeOf(n)}</span>`;
  const sw = st.swiped === n.id;
  const pen = `<button class="et-act" data-a="name" data-id="${n.id}" aria-label="名前を直す">${icon('pencil')}</button>`;
  const del = root ? '' : `<button class="et-act is-del" data-a="del" data-id="${n.id}" aria-label="削除">${icon('trash')}</button>`;
  const one = root ? ' is-one' : '';
  return `<li class="et-row${root ? ' is-root' : ''}${one}${k % 2 ? ' is-alt' : ''}${sw ? ' is-swiped is-reveal' : ''}${n.short === false ? ' is-noshort' : ''}" data-row="${k}" data-id="${n.id}" data-eid="${n.eid}" data-t="${n.t}" style="--d:${Math.min(d, 3)}">
    <div class="et-acts">${pen}${del}</div>
    <div class="et-line" data-a="row" data-id="${n.id}">${tog}<span class="et-dot lv${root ? 0 : dotLv(n)}" style="${dotStyle(n, path)}"></span><span class="et-name${grp ? ' is-grp' : ''}">${label(n)}</span>${mark(n)}${time}</div>
  </li>${st.edit === n.id ? edHtml(st, n, d) : ''}`;
}

/** 色の輪に並べる色：まとまり＝引き継ぐ＋色／小分類＝色（準備の行だけ水色） */
export const colorsFor = (n) => (n.t === 'root' ? PALETTE : isGroup(n) ? [null, ...PALETTE] : isPrep(n.name) ? [SKY, ...PALETTE] : PALETTE);

const seg = (a, items, cur) => `<div class="et-seg">${items.map(([v, name]) =>
  `<button class="et-sg" data-a="${a}" data-v="${v}" aria-pressed="${v === cur}">${name}</button>`).join('')}</div>`;

/** 種類を変える所（鉛筆の欄）：大・中＝普通／選択（選択なら やる／やらない・どちらか）／小分類＝時間／計測 */
function kindHtml(n) {
  if (n.t === 'item') return seg('kind', [['time', '時間'], ['measure', '計測']], n.measure ? 'measure' : 'time');
  if (n.t !== 'group') return '';
  return seg('kind', [['plain', '普通'], ['select', '選択']], n.sel ? 'select' : 'plain')
    + (n.sel ? seg('shape', [['skip', 'やる／やらない'], ['one', 'どちらか']], n.sel) + wheelHtml(`${n.id}~sel`, n.selSec ?? SELECT_SEC, null, null) : '');
}

/** 小分類のリンク（動画など・https だけ） */
const linkHtml = (n) => (n.t === 'item'
  ? `<label class="et-lk">${icon('link')}<input class="et-link" data-link="${n.id}" type="url" inputmode="url" value="${esc(n.e?.link || '')}" placeholder="https://" enterkeyhint="done"></label>` : '');

/** カードの下に開く欄：短く押す＝色と時間のダイヤル／鉛筆＝名前（まとまりは名前の下に色の輪）と種類 */
function edHtml(st, n, d) {
  const inp = `<input class="et-in" data-in="${n.id}" value="${esc(n.name)}" placeholder="${LV[Math.min(n.lv, 3)]}" enterkeyhint="done">`;
  const body = st.kind === 'name'
    ? (n.t === 'part' ? '' : inp) + (isGroup(n) ? wheelHtml(n.id, 0, n.color, colorsFor(n), false) : '') + kindHtml(n) + linkHtml(n) + itemHtml(st, n) + toolsHtml(st, n)
    : wheelHtml(n.id, n.sec, n.color, colorsFor(n), true);
  return `<li class="et-ed" data-ed="${n.id}" data-kind="${st.kind}" style="--d:${Math.min(d, 3)}"><div class="et-edin">${body}</div></li>`;
}

/** ＋の吹き出し：段 → もう1段小さな吹き出しで種類 */
function popHtml(st) {
  const lv = st.menuLv;
  const kinds = kindsOf(lv, st.parts || []);
  return `<div class="et-pop${st.menu ? ' is-open' : ''}" id="pop">${[1, 2, 3].map((l) =>
    `<button class="et-pi${lv === l ? ' is-on' : ''}" data-a="addlv" data-lv="${l}"><span class="et-dot lv${l}"></span>${LV[l]}</button>`).join('')}</div>
    <div class="et-pop2${st.menu && lv ? ' is-open' : ''}" id="pop2" style="--at:${lv || 1}">${kinds.map(([v, name]) =>
    `<button class="et-pi" data-a="addkind" data-v="${v}">${name}</button>`).join('')}</div>`;
}

/** 画面まるごと：左上に戻る・戻す・やり直す・版の履歴／流れの行／道筋／並び／＋と吹き出し */
export function pageHtml(st, rootId) {
  const root = st.root;
  return `<div class="et ed">
    <header class="et-head">
      <div class="et-bar"><button class="et-ur" data-a="back" aria-label="ホームへ戻る">${icon('back')}</button><button class="et-ur" data-a="undo" aria-label="戻す">${UNDO}</button><button class="et-ur is-redo" data-a="redo" aria-label="やり直す">${UNDO}</button><a class="et-ur" href="#/history/${esc(rootId)}" aria-label="版の履歴">${icon('history')}</a></div>
      <ol class="et-rootrow">${rowHtml(st, root, -1, 0, true, [])}</ol>
      <nav class="et-crumb" id="crumb">${crumbHtml([root])}</nav>
    </header>
    <ol class="et-list" id="list">${st.rows.map((r, k) => rowHtml(st, r.n, k, r.path.length - 1, false, r.path)).join('')}</ol>
    ${popHtml(st)}
    <button class="et-fab${st.menu ? ' is-open' : ''}" data-a="menu" aria-label="足す">${icon('plus')}</button>
  </div>`;
}
