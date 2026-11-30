// @ts-check
// 編集画面の見本 4版目（触れる・保存しない）。夜の流れを本物のデータから読み、木の形で直す。
// 直した物はこのページの中だけ。閉じれば元に戻る。
import { icon } from '../icons/icons.js';
import { LV, MAX, load, isGroup, total, mmss, flatten, find, makeNode, addAt, moveTo } from './tree.js';
import { wireGestures } from './drag.js';
import { wheelHtml, mountWheels } from './wheel.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CHEV = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 5.5 15.5 12 9 18.5 7.6 17.1 12.7 12 7.6 6.9z"/></svg>';

// ＋で行を押した時の足し方：'same'＝押した行のすぐ下に同じ段／'inside'＝押した行の中に1つ下の段
const ADD_MODE = 'same';

const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const st = {
  root: /** @type {any} */ (null),
  rows: /** @type {any[]} */ ([]),
  pick: false,    // ＋を押して、足す所の行を選んでいる
  swiped: '',     // はじいて「編集」とごみ箱が出ている行
  edit: '',       // 下に欄を開いている行
  kind: 'time',   // 開いている欄：'time'＝時間のダイヤル（短く押す）／'name'＝名前（はじいて鉛筆）
  edScroll: false, // 直す欄を開いた直後だけ見える所へ寄せる（キーボードは名前の欄を押した時だけ）
  undo: /** @type {any} */ (null),
};
let undoTimer = 0;

const label = (n) => esc(n.name || LV[n.lv]);
const nodeOf = (id) => (id === st.root.id ? { n: st.root, p: null, i: -1 } : find(st.root, id));

function crumbOf(row) {
  if (!row) return [st.root];
  return [...row.path, ...(isGroup(row.n) ? [row.n] : [])];
}
const crumbHtml = (path) => path.map((n) => `<span>${label(n)}</span>`).join('<i>›</i>');

function rowHtml(n, k, d, root) {
  const grp = isGroup(n);
  const tog = grp && !root
    ? `<button class="mk-tog${n.open ? ' is-open' : ''}" data-a="tog" data-id="${n.id}" aria-label="開け閉め">${CHEV}</button>`
    : '<span class="mk-tog"></span>';
  const time = `<span class="mk-sec${grp ? ' is-sum' : ''}">${mmss(total(n))}</span>`;
  const sw = st.swiped === n.id;
  const acts = `<div class="mk-acts"><button class="mk-act" data-a="name" data-id="${n.id}" aria-label="名前を直す">${icon('pencil')}</button>${
    root ? '' : `<button class="mk-act is-del" data-a="del" data-id="${n.id}" aria-label="削除">${icon('trash')}</button>`}</div>`;
  const tag = root ? '<span class="mk-tag">見本</span>' : '';
  return `<li class="mk-row${root ? ' is-root' : ''}${k % 2 ? ' is-alt' : ''}${sw ? ' is-swiped' : ''}${st.pick ? ' is-pick' : ''}" data-row="${k}" data-id="${n.id}" style="--d:${d}">
    ${acts}
    <div class="mk-line" data-a="row" data-id="${n.id}">${tog}<span class="mk-dot lv${n.lv}"></span><span class="mk-name${grp || root ? ' is-grp' : ''}">${label(n)}</span>${tag}${time}</div>
  </li>${st.edit === n.id ? edHtml(n, d) : ''}`;
}

/** カードの下に開く欄：短く押す＝時間のダイヤル（分・秒）だけ／鉛筆＝名前だけ */
function edHtml(n, d) {
  const body = st.kind === 'name'
    ? `<input class="mk-in" data-in="${n.id}" value="${esc(n.name)}" placeholder="${LV[n.lv]}" enterkeyhint="done">`
    : wheelHtml(n.id, n.sec);
  return `<li class="mk-ed" data-ed="${n.id}" data-kind="${st.kind}" style="--d:${d}"><div class="mk-edin">${body}</div></li>`;
}

/** 書き直さずに、行の時間とまとまりの合計だけ出し直す */
function times() {
  for (const li of app.querySelectorAll('.mk-row')) {
    const h = nodeOf(/** @type {HTMLElement} */ (li).dataset.id);
    const el = li.querySelector('.mk-sec');
    if (h && el) el.textContent = mmss(total(h.n));
  }
}

function draw() {
  st.rows = flatten(st.root);
  const top = app.scrollTop;
  const root = st.root;
  app.innerHTML = `<div class="mk">
    <header class="mk-head">
      <ol class="mk-rootrow">${rowHtml(root, -1, 0, true)}</ol>
      <nav class="mk-crumb" id="crumb">${crumbHtml([root])}</nav>
    </header>
    <ol class="mk-list" id="list">${st.rows.map((r, k) => rowHtml(r.n, k, r.path.length - 1, false)).join('')}</ol>
    <button class="mk-fab${st.pick ? ' is-pick' : ''}" data-a="${st.pick ? 'pickx' : 'add'}" aria-label="${st.pick ? 'やめる' : '足す'}">${icon(st.pick ? 'close' : 'plus')}</button>
    ${st.undo ? `<div class="mk-undo"><span>「${label(st.undo.n)}」を削除</span><button data-a="undo">元に戻す</button></div>` : ''}
  </div>`;
  app.scrollTop = top;
  mountWheels(app, (id, sec) => { const h = nodeOf(id); if (h) { h.n.sec = Math.max(1, sec); times(); } });
  const ed = /** @type {HTMLElement | null} */ (app.querySelector('.mk-ed'));
  if (ed && st.edScroll) {
    st.edScroll = false;
    slide(ed, true);
    setTimeout(() => ed.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), SLIDE);
  }
  crumb();
}

/** 今いる場所：上の帯のすぐ下にある行の道筋 */
function crumb() {
  const head = app.querySelector('.mk-head');
  const el = document.getElementById('crumb');
  if (!head || !el) return;
  const y = head.getBoundingClientRect().bottom + 2;
  let hit = null;
  for (const li of app.querySelectorAll('#list .mk-row')) {
    if (li.getBoundingClientRect().bottom > y) { hit = st.rows[Number(/** @type {HTMLElement} */ (li).dataset.row)]; break; }
  }
  el.innerHTML = crumbHtml(crumbOf(hit));
}

function closeEdit() {
  const hit = st.edit ? nodeOf(st.edit) : null;
  if (hit && !hit.n.name.trim()) hit.n.name = LV[hit.n.lv];
  st.edit = '';
}

/** 欄の高さを、ぬるっと開く・閉じる */
const SLIDE = 180;
function slide(ed, open, done) {
  if (!ed) { if (done) done(); return; }
  const h = ed.scrollHeight;
  const an = ed.animate(open ? [{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }] : [{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }],
    { duration: SLIDE, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: open ? 'none' : 'forwards' });
  if (done) an.onfinish = done;
}

function act(a, el) {
  const id = el.dataset.id;
  const hit = id ? nodeOf(id) : null;
  switch (a) {
    case 'tog':
      if (!hit) return;
      hit.n.open = !hit.n.open;
      break;
    case 'row':
    case 'name': {
      // 短く押す＝時間（まとまりは開け閉め・夜は何もしない）／鉛筆＝名前。同じ物をもう一度＝閉じる
      if (!hit) return;
      const kind = a === 'name' ? 'name' : 'time';
      if (kind === 'time' && isGroup(hit.n)) { if (hit.p) { hit.n.open = !hit.n.open; break; } return; }
      const old = st.edit;
      const ed = old ? app.querySelector(`.mk-ed[data-ed="${old}"]`) : null;
      if (old === id && (st.kind === kind || a === 'row')) { slide(/** @type {HTMLElement} */ (ed), false, () => { closeEdit(); draw(); }); return; }
      closeEdit(); st.edit = id; st.kind = kind; st.edScroll = old !== id; st.swiped = '';
      break;
    }
    case 'add': closeEdit(); st.pick = true; st.swiped = ''; break;
    case 'pickx': st.pick = false; break;
    case 'pick': {
      st.pick = false;
      const t = addAt(st.root, id, ADD_MODE);
      const n = makeNode(t.p.lv + 1);
      t.p.kids.splice(t.at, 0, n);
      t.p.open = true;
      st.edit = n.id; st.kind = 'name'; st.edScroll = true;  // 足した行は名前の欄を開くだけ（キーボードは押した時）
      break;
    }
    case 'del': {
      if (!hit || !hit.p) return;
      hit.p.kids.splice(hit.i, 1);
      st.undo = { n: hit.n, p: hit.p, i: hit.i };
      if (st.edit === hit.n.id) st.edit = '';
      st.swiped = '';
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { st.undo = null; app.querySelector('.mk-undo')?.remove(); }, 5000); // 書き直さない（指の途中で行を作り直さない）
      break;
    }
    case 'undo': clearTimeout(undoTimer); if (st.undo) { st.undo.p.kids.splice(st.undo.i, 0, st.undo.n); st.undo = null; } break;
    default: return;
  }
  draw();
}

app.addEventListener('click', (ev) => {
  const t = /** @type {HTMLElement} */ (ev.target);
  const el = /** @type {HTMLElement | null} */ (t.closest('[data-a]'));
  // 足す所を選んでいる時：行を押す＝その行に足す
  if (st.pick) {
    const li = /** @type {HTMLElement | null} */ (t.closest('.mk-row'));
    if (li) { act('pick', li); return; }
  }
  // はじいて開いている行は、ほかを押すと閉じるだけ
  if (st.swiped && !t.closest('.mk-acts')) { setSwiped(''); return; }
  if (t.closest('input')) return;
  if (!el) return;
  act(el.dataset.a || '', el);
});
app.addEventListener('input', (ev) => {
  const t = /** @type {HTMLInputElement} */ (ev.target);
  if (!t.classList.contains('mk-in')) return;
  const hit = nodeOf(t.dataset.in);
  if (!hit) return;
  hit.n.name = t.value;
  const row = app.querySelector(`.mk-row[data-id="${t.dataset.in}"] .mk-name`);
  if (row) row.textContent = t.value || LV[hit.n.lv];
});
app.addEventListener('keydown', (ev) => {
  const t = /** @type {HTMLInputElement} */ (ev.target);
  // 打ち終わり＝キーボードと名前の欄を閉じる
  if (ev.key === 'Enter' && t.classList && t.classList.contains('mk-in')) {
    t.blur();
    slide(/** @type {HTMLElement} */ (t.closest('.mk-ed')), false, () => { closeEdit(); draw(); });
  }
});
app.addEventListener('scroll', crumb, { passive: true });

/** はじいた行を開く・閉じる（書き直さずに見た目だけ。指の途中で行を作り直さない） */
function setSwiped(id) {
  st.swiped = id;
  for (const li of app.querySelectorAll('.mk-row')) {
    const on = /** @type {HTMLElement} */ (li).dataset.id === id;
    li.classList.toggle('is-swiped', on);
    const line = /** @type {HTMLElement | null} */ (li.querySelector('.mk-line'));
    if (line && !on) line.style.transform = '';
  }
}

wireGestures(app, {
  root: () => st.root,
  rows: () => st.rows,
  swiped: () => st.swiped,
  off: () => st.pick,
  setSwiped,
  drop: (n, t, L) => {
    if (t && L >= 1 && L <= MAX) moveTo(st.root, n, t, L);
    draw();
  },
});

load('night').then((root) => {
  st.root = root;
  for (const n of root.kids) if (n.name === '風呂') {
    n.open = true;
    for (const c of n.kids) if (c.name === 'シャンプー') c.open = true;
  }
  draw();
}).catch((e) => { app.textContent = String(e && e.message || e); });
