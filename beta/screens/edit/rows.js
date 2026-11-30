// @ts-check
// 編集画面の行の HTML（SPEC §3-1・§3-11）。画面に説明文は出さない（名前・数字・アイコンだけ）。
import { entryKind } from '../../core/schema.js';
import { flatten } from '../../core/flatten.js';
import { icon } from '../../icons/icons.js';
import { mmss, esc, tagName, partName } from '../fmt.js';

export const COLORS = Array.from({ length: 16 }, (_, i) => `c${i + 1}`);

/** 色の丸。長押しの吹き出しは丸ごとではなく欄の名前で出す（丸に "c5" の名前を出さない） */
export function swatches(cur, attr) {
  const tip = attr === 'color' ? ' data-tipname="項目の色" data-tip="実行中の画面の、この項目の地の色"' : '';
  return `<div class="ed-sw"${tip}>${COLORS.map((c) => `<button class="ed-swc" style="--sw: var(--c-${c})" data-${attr}="${c}" aria-pressed="${c === cur}"></button>`).join('')}</div>`;
}

export function stepper(attr, sec, key = '') {
  const k = key ? ` data-key="${esc(key)}"` : '';
  return `<div class="ed-step">
    <button data-${attr}="-10"${k}>−10</button><button data-${attr}="-1"${k}>−1</button>
    <b class="ed-sec">${mmss(sec)}</b>
    <button data-${attr}="1"${k}>+1</button><button data-${attr}="10"${k}>+10</button>
  </div>`;
}

/** 行1つ（閉じた形）＋開いた時の中身 */
export function row(app, r, e, open, inShort) {
  const k = entryKind(e);
  let name = e.name;
  let sub = '';
  let color = e.color || 'c1';
  if (k === 'routine') {
    const child = app.raw[e.routine];
    name = child ? child.name : e.routine;
    color = child?.color || 'c1';
    let total = 0;
    try { total = flatten(app.routines, e.routine).reduce((a, s) => a + s.sec, 0); } catch { total = 0; }
    sub = `${icon('folder')}<span>${mmss(total)}</span>`;
  } else if (k === 'part') {
    name = partName(e.part);
    sub = `${icon('link')}`;
  } else {
    sub = `<span>${mmss(e.sec)}</span>`;
  }
  return `
  <li class="ed-row ${open ? 'is-open' : ''} ${inShort ? '' : 'is-noshort'}" data-id="${esc(e.id)}" style="--band: var(--c-${esc(color)})">
    <div class="ed-line">
      <i class="ed-band"></i>
      <button class="ed-main" data-open="${esc(e.id)}">
        <span class="ed-name">${esc(name)}</span>
        <span class="ed-sub">${sub}${e.days ? `<em>${esc(tagName(app, e.days))}</em>` : ''}</span>
      </button>
      <span class="ed-grip" aria-label="並べ替え" data-tip="押したまま上下に動かすと、順番が変わる">${icon('grip')}</span>
    </div>
    ${open ? panel(app, r, e, k, inShort) : ''}
  </li>`;
}

function panel(app, r, e, k, inShort) {
  const tools = `
    <div class="ed-tools">
      <button class="ed-tool ${inShort ? 'is-on' : ''}" data-act="short" aria-label="短い版" data-tip="入にした行は、短い版（月の印）でも残る" aria-pressed="${inShort}">${icon('moon')}</button>
      <button class="ed-tool" data-act="copy" aria-label="コピー" data-tip="この行を、ここかほかのルーティンへコピーする">${icon('copy')}</button>
      <button class="ed-tool is-warn" data-act="del" aria-label="削除" data-tip="この行を消す">${icon('trash')}</button>
    </div>`;
  if (k === 'item') {
    const media = app.media?.files || [];
    const opts = ['', ...new Set([...media, e.media].filter(Boolean))];
    return `<div class="ed-panel">
      <label class="ed-f"><span>${icon('text')}</span><input data-f="name" value="${esc(e.name)}" aria-label="名前"></label>
      ${stepper('sec', e.sec)}
      ${swatches(e.color || 'c1', 'color')}
      <label class="ed-f"><span>${icon('voice')}</span><input data-f="say" value="${esc(e.say || '')}" placeholder="${esc(e.name)}" aria-label="読み上げ"></label>
      <label class="ed-f"><span>${icon('image')}</span><select data-f="media" aria-label="絵">${opts.map((m) => `<option value="${esc(m)}" ${m === (e.media || '') ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      ${tools}
    </div>`;
  }
  if (k === 'routine') {
    let leaves = [];
    try { leaves = flatten(app.routines, e.routine); } catch { leaves = []; }
    const over = e.sec && typeof e.sec === 'object' ? e.sec : {};
    const pre = `${e.routine}/`;
    return `<div class="ed-panel">
      <div class="ed-tools">
        <a class="ed-tool" href="#/edit/${esc(e.routine)}" aria-label="開く" data-tip="このルーティンの中身を直す画面へ">${icon('arrow')}</a>
      </div>
      <ol class="ed-over">
        ${leaves.map((s) => {
          const key = s.addr.slice(pre.length);
          const has = Number.isInteger(over[key]);
          return `<li class="${has ? 'is-set' : ''}"><span class="ed-oname">${esc(s.name)}</span>
            ${stepper('over', s.sec, key)}
            ${has ? `<button class="ed-tool" data-reset="${esc(key)}" aria-label="戻す" data-tip="ここだけ変えた秒を、元の秒に戻す">${icon('undo')}</button>` : '<i class="ed-tool-gap"></i>'}</li>`;
        }).join('')}
      </ol>
      ${tools}
    </div>`;
  }
  return `<div class="ed-panel">${tools}</div>`;
}

/** コピー先を選ぶ欄（コピー／使い回す） */
export function copyBox(app, e) {
  const k = entryKind(e);
  const ids = [...app.index.routines].filter((id) => app.raw[id]);
  return `<div class="ed-copy">
    <select data-f="dest" aria-label="コピー先">${ids.map((id) => `<option value="${esc(id)}">${esc(app.raw[id].name)}</option>`).join('')}</select>
    <button class="ed-btn" data-copy="new">${k === 'routine' ? '丸ごとコピー' : 'コピー'}</button>
    ${k === 'routine' ? '<button class="ed-btn" data-copy="ref" data-tip="中身は同じ物を指す（片方を直すと両方に効く）">使い回す</button>' : ''}
  </div>`;
}

/** 足すボタンと、ルーティン・部品を選ぶ欄 */
export function addBar(app, r, mode) {
  const ids = [...app.index.routines].filter((id) => app.raw[id] && id !== r.id);
  const parts = (app.registry || []).filter((p) => (p.slots || []).some((s) => /^(flow\.step|run\.item):/.test(s))).map((p) => p.id);
  return `<div class="ed-add">
    <button class="ed-btn" data-add="item">${icon('plus')}項目</button>
    <button class="ed-btn" data-add="routine" aria-pressed="${mode === 'routine'}">${icon('plus')}ルーティン</button>
    <button class="ed-btn" data-add="part" aria-pressed="${mode === 'part'}">${icon('plus')}部品</button>
  </div>
  ${mode === 'routine' ? `<div class="ed-copy">
    <select data-f="addr" aria-label="ルーティン"><option value="">新しいルーティン</option>${ids.map((id) => `<option value="${esc(id)}">${esc(app.raw[id].name)}</option>`).join('')}</select>
    <button class="ed-btn" data-addgo="routine">${icon('check')}</button></div>` : ''}
  ${mode === 'part' ? `<div class="ed-copy">
    <select data-f="addp" aria-label="部品">${parts.map((p) => `<option value="${esc(p)}">${esc(partName(p))}</option>`).join('')}</select>
    <button class="ed-btn" data-addgo="part">${icon('check')}</button></div>` : ''}`;
}
