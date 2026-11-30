// @ts-check
// 編集画面の見本（触れる・保存しない）。夜の流れを本物のデータから読み、木の形で直す。
// 直した物はこのページの中だけ。閉じれば元に戻る。
import { icon } from '../icons/icons.js';
import { LV, ACT, load, isGroup, total, mmss, flatten, find, choices, makeNode, seamTargets } from './tree.js';
import { wireDrag } from './drag.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CHEV = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 5.5 15.5 12 9 18.5 7.6 17.1 12.7 12 7.6 6.9z"/></svg>';

const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const st = {
  root: /** @type {any} */ (null),
  editName: '',   // 名前を直している行
  editSec: '',    // 秒を直している行
  seam: -1,       // 足す口を開いている所（行の番号。行の数＝一番下）
  where: 0,       // 足す先の候補のどれか
  undo: /** @type {any} */ (null),
};
let undoTimer = 0;
let drawn = 0;

function crumbOf(row) {
  if (!row) return [st.root];
  return [...row.path, ...(isGroup(row.n) ? [row.n] : [])];
}

function crumbHtml(path) {
  return path.map((n) => `<span>${esc(n.name || LV[n.lv])}</span>`).join('<i>›</i>');
}

function nameHtml(n) {
  if (st.editName === n.id) {
    return `<input class="mk-in" data-in="${n.id}" value="${esc(n.name)}" placeholder="${LV[n.lv]}" enterkeyhint="done">`;
  }
  return `<button class="mk-name${n.lv === ACT ? '' : ' is-grp'}" data-a="name" data-id="${n.id}">${esc(n.name || LV[n.lv])}</button>`;
}

function rowHtml(r, k) {
  const { n, d } = r;
  const grp = isGroup(n);
  const time = n.lv === ACT
    ? `<button class="mk-sec${st.editSec === n.id ? ' is-on' : ''}" data-a="sec" data-id="${n.id}">${mmss(n.sec)}</button>`
    : (grp ? `<span class="mk-sum">${mmss(total(n))}</span>` : '<span class="mk-sum"></span>');
  const tog = grp
    ? `<button class="mk-tog${n.open ? ' is-open' : ''}" data-a="tog" data-id="${n.id}" aria-label="開け閉め">${CHEV}</button>`
    : '<span class="mk-tog"></span>';
  return `<li class="mk-row${k % 2 ? ' is-alt' : ''}" data-row="${k}" data-id="${n.id}" style="--d:${d}">
    <button class="mk-plus" data-a="seam" data-k="${k}" aria-label="ここに足す">${icon('plus')}</button>
    <div class="mk-line">
      ${tog}
      <div class="mk-mid"><span class="mk-lv lv${n.lv}">${LV[n.lv]}</span>${nameHtml(n)}</div>
      ${time}
      <button class="mk-del" data-a="del" data-id="${n.id}" aria-label="削除">${icon('trash')}</button>
      <span class="mk-grip" data-grip="${n.id}" aria-label="並べ替え">${icon('grip')}</span>
    </div>
  </li>${st.editSec === n.id ? secHtml(n) : ''}`;
}

function secHtml(n) {
  const b = (v) => `<button data-a="step" data-id="${n.id}" data-v="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`;
  return `<li class="mk-step" style="--d:${0}">${b(-10)}${b(-1)}<span>${mmss(n.sec)}</span>${b(1)}${b(10)}
    <button class="mk-ok" data-a="secok" aria-label="閉じる">${icon('check')}</button></li>`;
}

function addHtml(rows, k) {
  const ts = seamTargets(st.root, rows[k - 1], rows[k]);
  const t = ts[Math.min(st.where, ts.length - 1)];
  const where = ts.length > 1
    ? `<div class="mk-where">${ts.map((x, i) => `<button data-a="where" data-v="${i}" class="${x === t ? 'is-on' : ''}">${esc(x.p.name || LV[x.p.lv])}</button>`).join('')}</div>`
    : '';
  const lvs = choices(t.p).map((l) => `<button data-a="add" data-v="${l}" class="${l === ACT ? 'is-act' : ''}">${icon('plus')}${LV[l]}</button>`).join('');
  return `<li class="mk-add">${where}<div class="mk-lvs">${lvs}<button class="mk-x" data-a="seamx" aria-label="やめる">${icon('close')}</button></div></li>`;
}

function draw() {
  drawn++;
  const rows = flatten(st.root);
  const list = rows.map((r, k) => (st.seam === k ? addHtml(rows, k) : '') + rowHtml(r, k)).join('')
    + (st.seam === rows.length ? addHtml(rows, rows.length) : '')
    + `<li class="mk-end" style="--d:0"><button class="mk-plus" data-a="seam" data-k="${rows.length}" aria-label="ここに足す">${icon('plus')}</button></li>`;
  const top = app.scrollTop;
  const root = st.root;
  app.innerHTML = `<div class="mk">
    <header class="mk-head">
      <div class="mk-titlerow"><span class="mk-lv lv0">${LV[0]}</span>${nameHtml(root)}<span class="mk-sum">${mmss(total(root))}</span><span class="mk-tag">見本</span></div>
      <nav class="mk-crumb" id="crumb">${crumbHtml([root])}</nav>
    </header>
    <ol class="mk-list" id="list">${list}</ol>
    ${st.undo ? `<div class="mk-undo"><span>「${esc(st.undo.n.name || LV[st.undo.n.lv])}」を削除</span><button data-a="undo">元に戻す</button></div>` : ''}
  </div>`;
  app.scrollTop = top;
  const inp = /** @type {HTMLInputElement | null} */ (app.querySelector('.mk-in'));
  if (inp) { inp.focus(); inp.select(); }
  crumb();
}

/** 今いる場所：上の帯のすぐ下にある行の道筋 */
function crumb() {
  const head = app.querySelector('.mk-head');
  const el = document.getElementById('crumb');
  if (!head || !el) return;
  const y = head.getBoundingClientRect().bottom + 2;
  const rows = flatten(st.root);
  let hit = null;
  for (const li of app.querySelectorAll('.mk-row')) {
    if (li.getBoundingClientRect().bottom > y) { hit = rows[Number(/** @type {HTMLElement} */ (li).dataset.row)]; break; }
  }
  el.innerHTML = crumbHtml(crumbOf(hit));
}

function commitName(input) {
  const id = input.dataset.in;
  const hit = id === st.root.id ? { n: st.root } : find(st.root, id);
  if (hit) hit.n.name = input.value.trim() || LV[hit.n.lv];
  st.editName = '';
}

function act(a, el) {
  const id = el.dataset.id;
  const hit = id ? (id === st.root.id ? { n: st.root, p: null, i: -1 } : find(st.root, id)) : null;
  switch (a) {
    case 'name': st.editName = id; st.editSec = ''; st.seam = -1; break;
    case 'sec': st.editSec = st.editSec === id ? '' : id; st.seam = -1; break;
    case 'secok': st.editSec = ''; break;
    case 'step': if (hit) hit.n.sec = Math.max(1, hit.n.sec + Number(el.dataset.v)); break;
    case 'tog': if (hit) hit.n.open = !hit.n.open; break;
    case 'seam': { const k = Number(el.dataset.k); st.seam = st.seam === k ? -1 : k; st.where = 0; st.editSec = ''; break; }
    case 'seamx': st.seam = -1; break;
    case 'where': st.where = Number(el.dataset.v); break;
    case 'add': {
      const rows = flatten(st.root);
      const ts = seamTargets(st.root, rows[st.seam - 1], rows[st.seam]);
      const t = ts[Math.min(st.where, ts.length - 1)];
      const n = makeNode(Number(el.dataset.v));
      t.p.kids.splice(t.at, 0, n);
      t.p.open = true;
      st.seam = -1; st.editName = n.id;
      break;
    }
    case 'del': {
      if (!hit || !hit.p) return;
      hit.p.kids.splice(hit.i, 1);
      st.undo = { n: hit.n, p: hit.p, i: hit.i };
      st.seam = -1; st.editSec = '';
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { st.undo = null; draw(); }, 5000);
      break;
    }
    case 'undo': if (st.undo) { st.undo.p.kids.splice(st.undo.i, 0, st.undo.n); st.undo = null; } break;
    default: return;
  }
  draw();
}

app.addEventListener('click', (ev) => {
  const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('[data-a]'));
  if (!el) return;
  const inp = /** @type {HTMLInputElement | null} */ (app.querySelector('.mk-in'));
  if (inp && st.editName === inp.dataset.in) commitName(inp);
  act(el.dataset.a || '', el);
});
app.addEventListener('focusout', (ev) => {
  const t = /** @type {HTMLInputElement} */ (ev.target);
  if (!t.classList || !t.classList.contains('mk-in') || st.editName !== t.dataset.in) return;
  // 名前は今すぐ書く。書き直しは、続く click が無かった時だけ（押した先が消えないように）
  commitName(t);
  const c = drawn;
  setTimeout(() => { if (drawn === c) draw(); }, 350);
});
app.addEventListener('keydown', (ev) => {
  const t = /** @type {HTMLInputElement} */ (ev.target);
  if (ev.key === 'Enter' && t.classList && t.classList.contains('mk-in')) { commitName(t); draw(); }
});
app.addEventListener('scroll', crumb, { passive: true });

wireDrag(app, () => st.root, draw);

load('night').then((root) => {
  st.root = root;
  for (const n of root.kids) if (n.name === '風呂') { n.open = true; for (const c of n.kids) if (c.name === 'シャンプー') c.open = true; }
  draw();
}).catch((e) => { app.textContent = String(e && e.message || e); });
