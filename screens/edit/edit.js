// @ts-check
// 編集（SPEC §3-11・2026-12-01 本人「見本を本物の編集に」）：#/edit/<流れ or ルーティンの id>。
// 入れ子を木（大分類・中分類・小分類）で直す。長押しで並べ替え・左右で段の上げ下げ・はじいて鉛筆とごみ箱・短く押して時間と色・＋で段と種類。
// 直すたびに木を元のデータへ書き戻し（core/tree_write.js）、変わったルーティンだけ app.saveRoutine へ（端末ですぐ効き、置き場へ送る）。
import { LV, MAX, toTree, addrMap, isGroup, total, flatRows, find, addBy, moveTo, setSec } from '../../core/tree.js';
import { fromTree, pickColor, prepColor, sideColors } from '../../core/tree_write.js';
import { mmss } from '../fmt.js';
import { isLink } from '../../core/flatten.js';
import { pageHtml, dotStyle, label } from './view.js';
import { wireGestures } from './drag.js';
import { mountWheels } from './wheel.js';
import { snap, play, leave } from './flip.js';
import { makeHist } from './hist.js';
import { wireSlide, SLIDE } from './slide.js';
import { setMenu, crumb, rowEls, setSwiped } from './dom.js';
import { moreAct, moreChange, addParts, addPart } from './more.js';

/** @type {(() => void)[]} */
let offs = [];
let flushNow = () => {};

export function editId(hash) {
  const m = String(hash || '').match(/^#\/edit\/([\w-]+)/);
  return m ? m[1] : null;
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const rid = editId(location.hash);
  if (!rid || !app.raw[rid]) { app.go('home'); return; }
  const sc = /** @type {HTMLElement} */ (el.closest('#app') || el);
  const st = {
    root: toTree(app.raw, rid),
    rows: /** @type {any[]} */ ([]),
    menu: false, menuLv: 0, last: '', swiped: '', edit: '', kind: 'time', edScroll: false, copy: '', app, parts: addParts(app),
  };
  const hist = makeHist();
  let gen = 0;
  let mine = false;   // 自分の保存で出る 'data' は数えない
  let timer = 0;
  const slide = wireSlide();
  const nodeOf = (id) => (id === st.root.id ? { n: st.root, p: null, i: -1, path: [] } : find(st.root, id));
  /** 木 → データ。変わったルーティンだけ保存する。循環になる時は書かない（false） */
  function persist() {
    clearTimeout(timer); timer = 0;
    const r = fromTree(st.root, app.raw, () => app.stamp(), new Set(app.index.routines));
    if (!r.ok) return false;
    mine = true;
    try { for (const d of r.docs) app.saveRoutine(d); } finally { mine = false; }
    return true;
  }
  const persistSoon = () => { clearTimeout(timer); timer = /** @type {any} */ (setTimeout(persist, 400)); };
  flushNow = () => { if (timer) persist(); };
  /** データから木を作り直す（行の名札と開け閉めは住所で引き継ぐ） */
  const rebuild = () => { st.root = toTree(app.raw, rid, addrMap(st.root)); };

  function paint() {
    for (const li of el.querySelectorAll('.et-row')) {
      const e = /** @type {HTMLElement} */ (li);
      const h = nodeOf(e.dataset.id), r = st.rows[Number(e.dataset.row)];
      const t = li.querySelector('.et-sec'), d = /** @type {HTMLElement | null} */ (li.querySelector('.et-dot'));
      if (h && t && h.n.t !== 'part') t.textContent = mmss(total(h.n));
      if (r && d) d.style.cssText = dotStyle(r.n, r.path);
      else if (h && d && h.n === st.root) d.style.cssText = dotStyle(h.n, []);
    }
  }

  function draw() {
    gen++;
    st.rows = flatRows(st.root);
    const top = sc.scrollTop;
    el.innerHTML = pageHtml(st, rid);
    sc.scrollTop = top;
    bar();
    mountWheels(el, (id, sec, color, key) => {
      const g = id.endsWith('~sel') ? nodeOf(id.slice(0, -4)) : null; // 選ぶ行の数え下げの秒（まとまりの selectSec）
      if (g) { hist.save(st.root, `ssec:${g.n.id}`); g.n.selSec = sec; bar(); persistSoon(); return; }
      const h = nodeOf(id);
      if (!h) return;
      hist.save(st.root, `${key === 'c' ? 'col' : 'sec'}:${id}`);
      if (key === 'c') h.n.color = color; else setSec(st.root, h.n, Math.max(1, sec));
      paint(); bar(); persistSoon();
    });
    const ed = /** @type {HTMLElement | null} */ (el.querySelector('.et-ed'));
    if (ed && st.edScroll) { st.edScroll = false; slide(ed, true); setTimeout(() => ed.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), SLIDE); }
    crumb(el, st);
  }

  function bar() {
    const u = el.querySelector('[data-a="undo"]'), r = el.querySelector('[data-a="redo"]');
    if (u) /** @type {HTMLButtonElement} */ (u).disabled = !hist.canUndo(); if (r) /** @type {HTMLButtonElement} */ (r).disabled = !hist.canRedo();
  }

  /** 形の変わる直し：前の位置を測る → 直す → 書き戻す（だめなら元へ）→ 作り直す → 前の位置から滑らせる */
  function commit(fn, save = true, lift = '') {
    const before = snap(el);
    const pre = hist.take(st.root);
    fn();
    if (!persist()) st.root = pre;   // 循環になる所へは入れない
    else if (save) hist.put(pre);
    rebuild();
    draw();
    play(el, before, lift);
  }

  function undoRedo(redo) {
    flushNow();
    const r = redo ? hist.redo(st.root) : hist.undo(st.root);
    if (!r) return;
    const before = snap(el);
    st.root = r; st.edit = ''; st.swiped = ''; st.menu = false;
    persist();
    rebuild();
    if (st.last && !find(st.root, st.last)) st.last = '';
    draw();
    play(el, before);
  }

  /** 欄を閉じる：名前が空なら段の名前・準備の色の決まり → 保存 */
  function closeEdit() {
    hist.cut();
    const hit = st.edit ? nodeOf(st.edit) : null;
    if (hit) {
      const n = hit.n;
      if (!n.name.trim() && n.t !== 'part') n.name = LV[Math.min(n.lv, 3)];
      if (n.t === 'item' && hit.p) { const [a, b] = sideColors(hit.p, n); n.color = prepColor(n.name, n.color, a, b); }
      persist();
    }
    st.edit = ''; st.copy = '';
  }

  function leaveThen(els, side) {
    const g0 = gen;
    leave(els, side).then(() => {
      if (gen !== g0 || el.dataset.drag) return;
      const before = snap(el);
      draw();
      play(el, before);
    });
  }

  function act(a, b) {
    const id = b.dataset.id;
    const hit = id ? nodeOf(id) : null;
    switch (a) {
      case 'back': flushNow(); app.go('home'); return;
      case 'tog': if (hit) toggle(hit.n); return;
      case 'row':
      case 'name': {
        if (!hit) return;
        const kind = a === 'name' ? 'name' : 'time';
        if (kind === 'time' && isGroup(hit.n)) { if (hit.p) toggle(hit.n); return; }
        if (kind === 'time' && hit.n.t === 'part') return;
        const old = st.edit;
        const ed = old ? el.querySelector(`.et-ed[data-ed="${old}"]`) : null;
        if (old === id && (st.kind === kind || a === 'row')) { slide(/** @type {HTMLElement} */ (ed), false, () => { closeEdit(); rebuild(); draw(); }); return; }
        closeEdit(); st.edit = id; st.kind = kind; st.edScroll = old !== id; st.swiped = '';
        break;
      }
      case 'kind':
      case 'shape': {
        const n = hit ? hit.n : nodeOf(st.edit)?.n;
        if (!n) return;
        const v = b.dataset.v;
        hist.save(st.root);
        if (n.t === 'item') n.measure = v === 'measure';
        else if (a === 'shape') n.sel = v;
        else n.sel = v === 'select' ? (n.sel || 'skip') : '';
        persist(); bar();
        break;
      }
      case 'menu': case 'addlv': setMenu(el, st, a === 'menu' ? !st.menu : true, a === 'menu' ? 0 : Number(b.dataset.lv) || 1); return;
      case 'addkind': {
        const lv = st.menuLv || 1;
        const v = b.dataset.v;
        setMenu(el, st, false);
        closeEdit(); st.swiped = '';
        if (v.startsWith('part:')) { commit(() => { st.last = addPart(st.root, st.last, v.slice(5)).id; }); return; }
        commit(() => {
          const r = addBy(st.root, st.last, lv, lv === MAX ? { measure: v === 'measure' } : { sel: v === 'select' ? 'skip' : '' });
          const [p, q] = sideColors(r.p, r.n);
          r.n.color = pickColor('', p, q);
          st.edit = r.n.id; st.kind = 'name'; st.edScroll = true; st.last = r.n.id;
        });
        hist.keep(`name:${st.edit}`);
        return;
      }
      case 'del': {
        if (!hit || !hit.p) return;
        const els = rowEls(el, st, id || '');
        hist.save(st.root);
        hit.p.kids.splice(hit.i, 1);
        if (st.edit === hit.n.id) st.edit = '';
        if (st.last === hit.n.id) st.last = '';
        st.swiped = '';
        persist();
        bar();
        leaveThen(els, true);
        return;
      }
      case 'undo': case 'redo': undoRedo(a === 'redo'); return;
      default: moreAct(a, b, hit, { st, app, el, hist, persist, flushNow, bar, commit, rebuild, redraw: () => { const s = snap(el); draw(); play(el, s); } }); return;
    }
    const before = snap(el);
    draw();
    play(el, before);
  }

  function toggle(n) {
    if (n.open) {
      const els = rowEls(el, st, n.id).slice(1);
      n.open = false;
      el.querySelector(`.et-tog[data-id="${n.id}"]`)?.classList.remove('is-open');
      leaveThen(els, false);
    } else { const before = snap(el); n.open = true; draw(); play(el, before); }
  }

  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  on(el, 'click', (ev) => {
    const t = /** @type {HTMLElement} */ (ev.target);
    const b = /** @type {HTMLElement | null} */ (t.closest('[data-a]'));
    if (st.menu && !t.closest('.et-pop, .et-pop2, .et-fab')) { setMenu(el, st, false); return; }
    if (st.swiped && !t.closest('.et-acts')) { setSwiped(el, st, ''); return; }
    if (t.closest('input')) return;
    if (!b || b.tagName === 'A') return;
    act(b.dataset.a || '', b);
  });
  on(el, 'input', (ev) => {
    const t = /** @type {HTMLInputElement} */ (ev.target);
    if (!t.classList.contains('et-in')) return;
    const hit = nodeOf(t.dataset.in);
    if (!hit) return;
    hist.save(st.root, `name:${t.dataset.in}`);
    hit.n.name = t.value;
    bar();
    const row = el.querySelector(`.et-row[data-id="${t.dataset.in}"] .et-name`);
    if (row) row.innerHTML = label(hit.n);
    persistSoon();
  });
  // リンク：https だけ入れる（空＝外す）。違う物は入れない（欄に残すだけ）
  on(el, 'change', (ev) => {
    const t = /** @type {HTMLInputElement} */ (ev.target);
    if (moreChange(t, { st, hist, persist, bar })) return;
    const hit = t.classList.contains('et-link') ? nodeOf(t.dataset.link) : null;
    if (!hit) return;
    const v = t.value.trim();
    t.classList.toggle('is-bad', !!v && !isLink(v));
    if ((v && !isLink(v)) || (hit.n.e.link || '') === v) return;
    hist.save(st.root);
    if (v) hit.n.e.link = v; else delete hit.n.e.link;
    persist(); bar();
  });
  on(el, 'keydown', (ev) => {
    const t = /** @type {HTMLInputElement} */ (ev.target);
    if (ev.key === 'Enter' && t.classList && t.classList.contains('et-in')) {
      t.blur();
      slide(/** @type {HTMLElement} */ (t.closest('.et-ed')), false, () => { closeEdit(); rebuild(); draw(); });
    }
  });
  on(sc, 'scroll', () => crumb(el, st), { passive: true });
  on(el, 'pointerdown', (ev) => {
    if (st.menu) return;
    const li = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('#list .et-row'));
    if (li) st.last = li.dataset.id || '';
  }, true);
  on(document, 'keydown', (ev) => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
    const t = /** @type {HTMLElement} */ (ev.target);
    if (t && t.closest && t.closest('input')) return;
    const k = ev.key.toLowerCase();
    if (k === 'z' || k === 'y') { ev.preventDefault(); undoRedo(k === 'y' || ev.shiftKey); }
  });
  // ほかの所（置き場から取った物・ほかの画面）で直った時：直している最中でなければ作り直す
  // 指を置いている間（長押しの待ち）に作り直すと、掴んだ行が消えて並べ替えが始まらない（2026-12-22 v11 の NG 3件）＝離すまで待つ
  const onData = () => { if (el.dataset.touch) { clearTimeout(later); later = window.setTimeout(onData, 250); return; } if (mine || st.edit || el.dataset.drag || timer) return; rebuild(); draw(); };
  let later = 0;
  offs.push(app.bus.on('data', onData), () => clearTimeout(later));
  offs.push(wireGestures(el, sc, {
    root: () => st.root,
    rows: () => st.rows,
    swiped: () => st.swiped,
    off: () => st.menu,
    setSwiped: (id) => setSwiped(el, st, id),
    drop: (n, t, L) => {
      const go = t && L >= 1 && L <= MAX;
      const pre = hist.take(st.root);
      const where = () => { const f = find(st.root, n.id); return f ? `${f.p.id}/${f.i}/${f.n.lv}` : ''; };
      const w0 = where();
      st.last = n.id;
      commit(() => { if (go) moveTo(st.root, n, t, L); }, false, n.id);
      if (where() !== w0) { hist.put(pre); bar(); }
    },
  }));
  draw();
}

export function unmount() { flushNow(); flushNow = () => {}; offs.forEach((f) => f()); offs = []; }
