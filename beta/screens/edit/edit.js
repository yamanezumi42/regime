// @ts-check
// 編集（SPEC §4-1 の4・§3-11）：#/edit/<流れ or ルーティンの id>。
// 足す・削除・コピー（丸ごとコピー／使い回す）・つまみで並べ替え・秒±・名前・色・読み上げ文・絵・置いた場所ごとの秒・短い版。
// 直すたびに core/edit.js で写しを作り、印（at・by・seq）を付けて app.saveRoutine へ（端末ですぐ効き、置き場へ送る）。
import * as E from '../../core/edit.js';
import { entryKind } from '../../core/schema.js';
import { icon } from '../../icons/icons.js';
import { esc } from '../fmt.js';
import { row, swatches, copyBox, addBar } from './rows.js';
import { wireDrag } from './drag.js';

let offs = [];

export function editId(hash) {
  const m = String(hash || '').match(/^#\/edit\/([\w-]+)/);
  return m ? m[1] : null;
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const id = editId(location.hash);
  if (!id || !app.raw[id]) { app.go('home'); return; }
  let open = null;
  let copying = null;
  let addMode = '';
  const r = () => app.raw[id];
  const save = (next) => app.saveRoutine(next);
  const st = () => app.stamp();

  function draw() {
    const cur = r();
    const items = E.live(cur);
    const short = cur.short && Array.isArray(cur.short.items) ? new Set(cur.short.items) : null;
    const sc = el.closest('#app') || el;
    const top = sc.scrollTop;
    // 書き直しても、打っている欄のフォーカスは残す
    const act = /** @type {HTMLInputElement | null} */ (document.activeElement);
    const keep = act && el.contains(act) && act.dataset.f ? { f: act.dataset.f, row: rowId(act), pos: act.selectionStart } : null;
    el.innerHTML = `
    <div class="ed">
      <header class="ed-head">
        <button class="ed-icon ed-back" data-a="back" aria-label="ホームへ戻る" data-tip="編集を閉じてホームへ（直した所はもう入っている）">${icon('back')}<span>ホーム</span></button>
        <input class="ed-title" data-f="rname" value="${esc(cur.name)}" aria-label="名前">
        <a class="ed-icon" href="#/history/${esc(id)}" aria-label="版の履歴" data-tip="直した時ごとの中身を見る・前の版に戻す">${icon('history')}</a>
      </header>
      <div class="ed-meta">
        <div class="ed-mrow" data-tip="入にすると、ホームにこのルーティンのカードが出て START で始められる">
          <span class="ed-mname">${icon('home')}ホームに出す</span>
          <button class="set-sw" data-a="home" role="switch" aria-checked="${!!cur.home}" aria-label="ホームに出す" data-tip="ホームのカードを出す・しまう"><i></i></button>
        </div>
        <div class="ed-mrow ed-mcol" data-tipname="カードの色" data-tip="ホームのカードの色。ほかのルーティンの中に入れた時の行の色にもなる">
          <span class="ed-mname">カードの色</span>
          ${swatches(cur.color || 'c1', 'rcolor')}
        </div>
      </div>
      <ol class="ed-list">
        ${items.map((e) => row(app, cur, e, open === e.id, !short || short.has(e.id))
          + (copying === e.id ? `<li class="ed-sub-li">${copyBox(app, e)}</li>` : '')).join('')}
      </ol>
      ${addBar(app, cur, addMode)}
    </div>`;
    sc.scrollTop = top;
    if (keep) {
      const sel = keep.row ? `li[data-id="${keep.row}"] [data-f="${keep.f}"]` : `[data-f="${keep.f}"]`;
      const n = /** @type {HTMLInputElement | null} */ (el.querySelector(sel));
      if (n) { n.focus(); try { if (keep.pos != null) n.setSelectionRange(keep.pos, keep.pos); } catch { /* select */ } }
    }
    wireDrag(/** @type {HTMLElement} */ (el.querySelector('.ed-list')), (ids) => save(E.reorder(r(), ids, st())));
  }

  const entry = (eid) => r().items.find((x) => x.id === eid);
  const rowId = (t) => /** @type {HTMLElement | null} */ (t.closest('li[data-id]'))?.dataset.id || '';

  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  offs = [() => el.removeEventListener('click', onClick), () => el.removeEventListener('change', onChange),
    app.bus.on('data', () => draw())];

  function onClick(ev) {
    const t = /** @type {HTMLElement} */ (ev.target).closest('button');
    if (!t) return;
    const ds = t.dataset;
    const eid = rowId(t);
    if (ds.a === 'back') { app.go('home'); return; }
    if (ds.a === 'home') { save(E.setHead(r(), { home: r().home ? undefined : true }, st())); return; }
    if (ds.rcolor) { save(E.setHead(r(), { color: ds.rcolor }, st())); return; }
    if (ds.open) { open = open === ds.open ? null : ds.open; copying = null; draw(); return; }
    if (ds.sec) {
      const e = entry(eid);
      save(E.setEntry(r(), eid, { sec: e.sec + Number(ds.sec) }, st()));
      return;
    }
    if (ds.over) {
      const e = entry(eid);
      const cur = { ...(e.sec && typeof e.sec === 'object' ? e.sec : {}) };
      const key = ds.key || '';
      const base = Number.isInteger(cur[key]) ? cur[key] : secOf(t);
      cur[key] = E.clampSec(base + Number(ds.over));
      save(E.setEntry(r(), eid, { sec: cur }, st()));
      return;
    }
    if (ds.reset) {
      const cur = { ...(entry(eid).sec || {}) };
      delete cur[ds.reset];
      save(E.setEntry(r(), eid, { sec: Object.keys(cur).length ? cur : undefined }, st()));
      return;
    }
    if (ds.color) { save(E.setEntry(r(), eid, { color: ds.color }, st())); return; }
    if (ds.act === 'del') { open = null; save(E.removeEntry(r(), eid, st())); return; }
    if (ds.act === 'short') {
      const s = r().short;
      const on = !(s && Array.isArray(s.items)) || !s.items.includes(eid);
      save(E.setShort(r(), eid, on, null, st()));
      return;
    }
    if (ds.act === 'copy') { copying = copying === eid ? null : eid; draw(); return; }
    if (ds.copy) { doCopy(ds.copy); return; }
    if (ds.add) {
      if (ds.add === 'item') {
        const a = E.addEntry(r(), { name: '項目', sec: 30, color: 'c1' }, st());
        open = a.id;
        save(a.routine);
      } else { addMode = addMode === ds.add ? '' : ds.add; draw(); }
      return;
    }
    if (ds.addgo) { doAdd(ds.addgo); }
  }

  /** 秒の欄に出ている今の値（上書きが無い時の土台） */
  function secOf(t) {
    const b = t.parentElement?.querySelector('.ed-sec');
    const [m, s] = String(b?.textContent || '0:00').split(':').map(Number);
    return (m || 0) * 60 + (s || 0);
  }

  function doCopy(how) {
    const src = entry(copying);
    const sel = /** @type {HTMLSelectElement | null} */ (el.querySelector('[data-f="dest"]'));
    if (!src || !sel) return;
    const dest = app.raw[sel.value];
    if (!dest) return;
    let body = E.entryBody(src);
    if (entryKind(src) === 'routine' && how === 'new') {
      const child = app.raw[src.routine];
      if (!child) return;
      const nid = E.newRoutineId(child.id, new Set(app.index.routines));
      const copy = E.copyRoutine(child, nid, st());
      copy.name = `${child.name} 2`;
      app.saveRoutine(copy);
      body = { ...body, routine: nid };
    }
    if (entryKind(body) === 'routine' && E.wouldCycle(app.raw, dest.id, body.routine)) return; // 循環になる所へは入れない
    const after = dest.id === id ? src.id : null;
    const a = E.addEntry(app.raw[dest.id], body, st(), after);
    copying = null;
    app.saveRoutine(a.routine);
  }

  function doAdd(kind) {
    const v = /** @type {HTMLSelectElement | null} */ (el.querySelector(kind === 'routine' ? '[data-f="addr"]' : '[data-f="addp"]'))?.value || '';
    let body;
    if (kind === 'routine') {
      let rid = v;
      if (!rid) {
        rid = E.newRoutineId('r', new Set(app.index.routines));
        app.saveRoutine(E.emptyRoutine(rid, 'ルーティン', st()));
      }
      if (E.wouldCycle(app.raw, id, rid)) return;
      body = { routine: rid };
    } else {
      if (!v) return;
      body = { part: v };
    }
    addMode = '';
    const a = E.addEntry(r(), body, st());
    save(a.routine);
  }

  function onChange(ev) {
    const t = /** @type {HTMLInputElement} */ (ev.target);
    const f = t.dataset.f;
    const eid = rowId(t);
    if (f === 'rname') { if (t.value.trim()) save(E.setHead(r(), { name: t.value.trim() }, st())); return; }
    if (f === 'name' && t.value.trim()) { save(E.setEntry(r(), eid, { name: t.value.trim() }, st())); return; }
    if (f === 'say') { save(E.setEntry(r(), eid, { say: t.value.trim() || undefined }, st())); return; }
    if (f === 'media') { save(E.setEntry(r(), eid, { media: t.value || undefined }, st())); }
  }

  draw();
}

export function unmount() { offs.forEach((f) => f()); offs = []; }
