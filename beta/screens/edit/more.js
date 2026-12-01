// @ts-check
// 編集：鉛筆の欄の残りの操作（2026-12-02 本人「作り替えで無くなった操作を全部戻す」）。
// 短い版・コピー・読み上げ文・絵・ホームに出す・部品を足す。カードの色は流れの行の鉛筆の欄の色の輪（view.js）。
// 画面に説明文は出さない（名前とアイコンだけ）。
import { icon } from '../../icons/icons.js';
import { find, copyNode, partNode, addBy, MAX } from '../../core/tree.js';
import { bodyOf } from '../../core/tree_write.js';
import * as E from '../../core/edit.js';
import { esc, partName } from '../fmt.js';

/** ＋の吹き出しで足せる部品（流れの1歩・実行の1行になる物） */
export const addParts = (app) => (app.registry || []).filter((p) => (p.slots || []).some((s) => /^(flow\.step|run\.item):/.test(s))).map((p) => p.id);

/** 段ごとの種類（小分類＝時間・計測・部品） */
export function kindsOf(lv, parts) {
  if (lv !== MAX) return [['plain', '普通'], ['select', '選択']];
  return [['time', '時間'], ['measure', '計測'], ...parts.map((p) => [`part:${p}`, partName(p)])];
}

const tool = (a, id, ic, label, on) => `<button class="et-tool${on ? ' is-on' : ''}" data-a="${a}" data-id="${id}" aria-label="${label}"${
  on === undefined ? '' : ` aria-pressed="${!!on}"`}>${icon(ic)}</button>`;

/** 読み上げ文と絵（小分類の項目だけ） */
export function itemHtml(st, n) {
  if (n.t !== 'item') return '';
  const files = st.app?.media?.files || [];
  const opts = ['', ...new Set([...files, n.e?.media].filter(Boolean))];
  return `<label class="et-lk">${icon('voice')}<input class="et-say" data-say="${n.id}" value="${esc(n.e?.say || '')}" placeholder="${esc(n.name)}" aria-label="読み上げ" enterkeyhint="done"></label>
    ${opts.length > 1 ? `<label class="et-lk">${icon('image')}<select class="et-media" data-media="${n.id}" aria-label="絵">${opts.map((m) =>
    `<option value="${esc(m)}"${m === (n.e?.media || '') ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>` : ''}`;
}

/** 鉛筆の欄の下の道具：流れ＝ホームに出す／ほか＝短い版・コピー（押すとコピー先の欄） */
export function toolsHtml(st, n) {
  if (n.t === 'root') return `<div class="et-tools">${tool('home', n.id, 'home', 'ホームに出す', n.home)}</div>`;
  const tools = `<div class="et-tools">${tool('short', n.id, 'moon', '短い版', n.short !== false)}${tool('copy', n.id, 'copy', 'コピー', st.copy === n.id)}</div>`;
  if (st.copy !== n.id) return tools;
  const app = st.app;
  const here = find(st.root, n.id)?.p?.ref || '';
  const ids = [...(app?.index?.routines || [])].filter((id) => app.raw[id]);
  const opts = ids.map((id) => `<option value="${esc(id)}"${id === here ? ' selected' : ''}>${esc(app.raw[id].name)}</option>`).join('');
  const go = n.t === 'group'
    ? `<button class="et-cpb" data-a="cpgo" data-v="new" data-id="${n.id}">丸ごとコピー</button><button class="et-cpb" data-a="cpgo" data-v="ref" data-id="${n.id}">使い回す</button>`
    : `<button class="et-cpb" data-a="cpgo" data-v="new" data-id="${n.id}" aria-label="コピー">${icon('check')}</button>`;
  return `${tools}<div class="et-cp"><select class="et-dest" aria-label="コピー先">${opts}</select>${go}</div>`;
}

/** 部品を足す（＋の吹き出しの小分類の種類から）。足した行を返す */
export function addPart(root, last, part) {
  const r = addBy(root, last, MAX);
  const pn = partNode(r.n.lv, part);
  r.p.kids[r.p.kids.indexOf(r.n)] = pn;
  return pn;
}

/**
 * 鉛筆の欄の操作。扱った時 true。
 * @param {string} a @param {HTMLElement} b @param {any} hit
 * @param {{ st:any, app:any, el:HTMLElement, hist:any, persist:() => boolean, flushNow:() => void, bar:() => void, commit:(fn:() => void) => void, redraw:() => void, rebuild:() => void }} x
 */
export function moreAct(a, b, hit, x) {
  const { st, app, hist } = x;
  if (!hit) return false;
  const n = hit.n;
  if (a === 'short' || a === 'home') {
    hist.save(st.root);
    if (a === 'short') n.short = n.short === false; else n.home = !n.home;
    const on = a === 'short' ? n.short : n.home;
    if (!x.persist()) return true;
    b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
    x.el.querySelector(`.et-row[data-id="${n.id}"]`)?.classList.toggle('is-noshort', a === 'short' && !on);
    x.bar();
    return true;
  }
  if (a === 'copy') { st.copy = st.copy === n.id ? '' : n.id; x.redraw(); return true; }
  if (a !== 'cpgo') return false;
  const sel = /** @type {HTMLSelectElement | null} */ (x.el.querySelector('.et-dest'));
  if (!sel) return true;
  x.flushNow(); x.persist();
  const h = find(st.root, n.id) || hit;
  const deep = b.dataset.v !== 'ref';
  st.copy = '';
  if (h.p && sel.value === h.p.ref) {
    x.commit(() => { const c = copyNode(h.n, deep); h.p.kids.splice(h.p.kids.indexOf(h.n) + 1, 0, c); st.last = c.id; });
    return true;
  }
  copyOut(app, h.n, sel.value, deep, x);
  return true;
}

/** ほかのルーティンへコピー（行き先が今の木の中なら、戻すで戻せる） */
function copyOut(app, n, dest, deep, x) {
  const to = app.raw[dest];
  if (!to) return;
  const st = () => app.stamp();
  let body = bodyOf(n);
  if (n.t === 'group' && deep && app.raw[n.ref]) {
    const child = app.raw[n.ref];
    const nid = E.newRoutineId(child.id, new Set(app.index.routines));
    const copy = E.copyRoutine(child, nid, st());
    copy.name = `${child.name} 2`;
    app.saveRoutine(copy);
    body = { ...body, routine: nid };
  }
  if (typeof body.routine === 'string' && E.wouldCycle(app.raw, dest, body.routine)) return;
  const inTree = (g) => g.ref === dest || g.kids.some(inTree);
  if (inTree(x.st.root)) x.hist.save(x.st.root);
  app.saveRoutine(E.addEntry(app.raw[dest], body, st()).routine);
  x.rebuild();
  x.redraw();
}

/** 読み上げ文・絵の欄が変わった時。扱った時 true */
export function moreChange(t, x) {
  const key = t.classList.contains('et-say') ? 'say' : t.classList.contains('et-media') ? 'media' : '';
  if (!key) return false;
  const hit = find(x.st.root, t.dataset[key] || '');
  if (!hit) return true;
  const v = t.value.trim();
  if ((hit.n.e[key] || '') === v) return true;
  x.hist.save(x.st.root);
  if (v) hit.n.e[key] = v; else delete hit.n.e[key];
  x.persist(); x.bar();
  return true;
}
