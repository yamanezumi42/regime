// @ts-check
// 編集画面の見本 5版目（触れる・保存しない）。夜の流れを本物のデータから読み、木の形で直す。
// 直した物はこのページの中だけ。閉じれば元に戻る。
import { LV, MAX, load, isGroup, total, mmss, flatten, find, addBy, moveTo } from './tree.js';
import { pageHtml, crumbHtml, dotStyle } from './view.js';
import { wireGestures } from './drag.js';
import { mountWheels } from './wheel.js';
import { snap, play, leave, EASE } from './flip.js';
import { makeHist } from './hist.js';

const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const st = {
  root: /** @type {any} */ (null),
  rows: /** @type {any[]} */ ([]),
  menu: false,    // ＋の吹き出しが出ている
  last: '',       // 最後に触った行（＋で足す時の基準。無ければ一番下）
  swiped: '',     // はじいて「編集」とごみ箱が出ている行
  edit: '',       // 下に欄を開いている行
  kind: 'time',   // 開いている欄：'time'＝時間のダイヤル（短く押す）／'name'＝名前（はじいて鉛筆）
  edScroll: false, // 直す欄を開いた直後だけ見える所へ寄せる（キーボードは名前の欄を押した時だけ）
};
const hist = makeHist();
let gen = 0;   // 書き直した回数（抜ける動きの後で、古い書き直しをしないため）

const nodeOf = (id) => (id === st.root.id ? { n: st.root, p: null, i: -1 } : find(st.root, id));

function crumbOf(row) {
  if (!row) return [st.root];
  return [...row.path, ...(isGroup(row.n) ? [row.n] : [])];
}
/** 書き直さずに、行の時間（まとまりは合計）と点の色だけ出し直す（まとまりの色は中の行の点にも） */
function paint() {
  for (const li of app.querySelectorAll('.mk-row')) {
    const e = /** @type {HTMLElement} */ (li);
    const h = nodeOf(e.dataset.id), r = st.rows[Number(e.dataset.row)];
    const el = li.querySelector('.mk-sec'), d = /** @type {HTMLElement | null} */ (li.querySelector('.mk-dot'));
    if (h && el) el.textContent = mmss(total(h.n));
    if (r && d) d.style.cssText = dotStyle(r.n, r.path);
  }
}

function draw() {
  gen++;
  st.rows = flatten(st.root);
  const top = app.scrollTop;
  app.innerHTML = pageHtml(st);
  app.scrollTop = top;
  bar();
  mountWheels(app, (id, sec, color, key) => {
    const h = nodeOf(id);
    if (!h) return;
    hist.save(st.root, `${key === 'c' ? 'col' : 'sec'}:${id}`);
    if (key === 'c') h.n.color = color; else h.n.sec = Math.max(1, sec);
    paint(); bar();
  });
  const ed = /** @type {HTMLElement | null} */ (app.querySelector('.mk-ed'));
  if (ed && st.edScroll) {
    st.edScroll = false;
    slide(ed, true);
    setTimeout(() => ed.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), SLIDE);
  }
  crumb();
}

/** 戻す・やり直すのボタン：できない時は薄く */
function bar() {
  const u = app.querySelector('[data-a="undo"]'), r = app.querySelector('[data-a="redo"]');
  if (u) /** @type {HTMLButtonElement} */ (u).disabled = !hist.canUndo();
  if (r) /** @type {HTMLButtonElement} */ (r).disabled = !hist.canRedo();
}

/** 直す・開け閉めの共通：前の位置を測る → 直す → 書き直す → 前の位置から滑らせる */
function commit(fn, save = true, lift = '') {
  const before = snap(app);
  if (save) hist.save(st.root);
  fn();
  draw();
  play(app, before, lift);
}

/** 戻す／やり直す：木を丸ごと差し替え、行は元の位置へ滑る */
function undoRedo(redo) {
  const r = redo ? hist.redo(st.root) : hist.undo(st.root);
  if (!r) return;
  const before = snap(app);
  st.root = r; st.edit = ''; st.swiped = ''; st.menu = false;
  if (st.last && !find(r, st.last)) st.last = '';
  draw();
  play(app, before);
}

/** ＋の吹き出しを出す・しまう（書き直さない） */
function setMenu(on) {
  st.menu = on;
  app.querySelector('#pop')?.classList.toggle('is-open', on);
  app.querySelector('.mk-fab')?.classList.toggle('is-open', on);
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
  hist.cut();
  const hit = st.edit ? nodeOf(st.edit) : null;
  if (hit && !hit.n.name.trim()) hit.n.name = LV[hit.n.lv];
  st.edit = '';
}

/** 欄の高さを、ぬるっと開く・閉じる */
const SLIDE = 220;
function slide(ed, open, done) {
  if (!ed) { if (done) done(); return; }
  const h = ed.scrollHeight;
  const an = ed.animate(open ? [{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }] : [{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }],
    { duration: SLIDE, easing: EASE, fill: open ? 'none' : 'forwards' });
  if (done) an.onfinish = done;
}

/** 行（と開いた中身・欄）を抜いてから書き直す。データは先に直す＝抜ける間も次の操作を受ける */
function leaveThen(els, side) {
  const g0 = gen;
  leave(els, side).then(() => {
    if (gen !== g0 || app.dataset.drag) return;   // 途中でほかの書き直しが済んでいれば何もしない
    const before = snap(app);
    draw();
    play(app, before);
  });
}

/** 行と、その中身の行・開いた欄（書き直す前の並びで探す） */
function rowEls(id) {
  const li = /** @type {HTMLElement | null} */ (app.querySelector(`#list .mk-row[data-id="${id}"]`));
  if (!li) return [];
  const r = st.rows[Number(li.dataset.row)];
  const out = [li];
  for (const el of app.querySelectorAll('#list .mk-row, #list .mk-ed')) {
    const e = /** @type {HTMLElement} */ (el);
    const rr = e.dataset.row ? st.rows[Number(e.dataset.row)] : null;
    if ((rr && rr.path.includes(r.n)) || (e.dataset.ed && (e.dataset.ed === id || find(r.n, e.dataset.ed)))) out.push(e);
  }
  return out;
}

function act(a, el) {
  const id = el.dataset.id;
  const hit = id ? nodeOf(id) : null;
  switch (a) {
    case 'tog':
      if (hit) toggle(hit.n);
      return;
    case 'row':
    case 'name': {
      // 短く押す＝時間（まとまりは開け閉め・夜は何もしない）／鉛筆＝名前。同じ物をもう一度＝閉じる
      if (!hit) return;
      const kind = a === 'name' ? 'name' : 'time';
      if (kind === 'time' && isGroup(hit.n)) { if (hit.p) toggle(hit.n); return; }
      const old = st.edit;
      const ed = old ? app.querySelector(`.mk-ed[data-ed="${old}"]`) : null;
      if (old === id && (st.kind === kind || a === 'row')) { slide(/** @type {HTMLElement} */ (ed), false, () => { closeEdit(); draw(); }); return; }
      closeEdit(); st.edit = id; st.kind = kind; st.edScroll = old !== id; st.swiped = '';
      break;
    }
    case 'menu': setMenu(!st.menu); return;
    case 'addlv': {
      const lv = Number(el.dataset.lv) || 1;
      st.menu = false;
      closeEdit(); st.swiped = '';
      commit(() => {
        const n = addBy(st.root, st.last, lv);
        st.edit = n.id; st.kind = 'name'; st.edScroll = true; st.last = n.id;  // 足した行は名前の欄が開くだけ（キーボードは押した時）
      });
      hist.keep(`name:${st.edit}`);
      return;
    }
    case 'del': {
      if (!hit || !hit.p) return;
      const els = rowEls(id || '');
      hist.save(st.root);
      hit.p.kids.splice(hit.i, 1);
      if (st.edit === hit.n.id) st.edit = '';
      if (st.last === hit.n.id) st.last = '';
      st.swiped = '';
      bar();
      leaveThen(els, true);   // 横へ抜けて、間が詰まる
      return;
    }
    case 'undo': undoRedo(false); return;
    case 'redo': undoRedo(true); return;
    default: return;
  }
  commit(() => {}, false);   // 欄の入れ替わりも、下の行は滑って動く
}

/** まとまりの開け閉め：開く＝中身が広がりつつ出る／閉じる＝中身が縮んで入る */
function toggle(n) {
  if (n.open) {
    const els = rowEls(n.id).slice(1);
    n.open = false;
    app.querySelector(`.mk-tog[data-id="${n.id}"]`)?.classList.remove('is-open');
    leaveThen(els, false);
  } else commit(() => { n.open = true; }, false);
}

app.addEventListener('click', (ev) => {
  const t = /** @type {HTMLElement} */ (ev.target);
  const el = /** @type {HTMLElement | null} */ (t.closest('[data-a]'));
  // ＋の吹き出しは、外を押すと閉じるだけ
  if (st.menu && !t.closest('.mk-pop, .mk-fab')) { setMenu(false); return; }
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
  hist.save(st.root, `name:${t.dataset.in}`);
  hit.n.name = t.value;
  bar();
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
// 最後に触った行（＋で足す基準）。吹き出しを閉じるための押しは数えない
app.addEventListener('pointerdown', (ev) => {
  if (st.menu) return;
  const li = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('#list .mk-row'));
  if (li) st.last = li.dataset.id || '';
}, true);
// PC：Ctrl+Z＝戻す／Ctrl+Y・Ctrl+Shift+Z＝やり直す（文字を打っている間は欄の中の戻すに任せる）
document.addEventListener('keydown', (ev) => {
  if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
  const t = /** @type {HTMLElement} */ (ev.target);
  if (t && t.closest && t.closest('input')) return;
  const k = ev.key.toLowerCase();
  if (k === 'z' || k === 'y') { ev.preventDefault(); undoRedo(k === 'y' || ev.shiftKey); }
});

/** はじいた行を開く・閉じる（書き直さずに見た目だけ。指の途中で行を作り直さない） */
function setSwiped(id) {
  st.swiped = id;
  for (const li of app.querySelectorAll('.mk-row')) {
    const on = /** @type {HTMLElement} */ (li).dataset.id === id;
    li.classList.toggle('is-swiped', on);
    li.classList.toggle('is-reveal', on);
    const line = /** @type {HTMLElement | null} */ (li.querySelector('.mk-line'));
    if (line && !on) line.style.transform = '';
  }
}

wireGestures(app, {
  root: () => st.root,
  rows: () => st.rows,
  swiped: () => st.swiped,
  off: () => st.menu,
  setSwiped,
  drop: (n, t, L) => {
    const go = t && L >= 1 && L <= MAX;
    const pre = hist.take(st.root);
    const where = () => { const f = find(st.root, n.id); return f ? `${f.p.id}/${f.i}/${n.lv}` : ''; };
    const w0 = where();
    st.last = n.id;
    commit(() => { if (go) moveTo(st.root, n, t, L); }, false, n.id);
    if (where() !== w0) { hist.put(pre); bar(); }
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
