// @ts-check
// 編集画面の木 → 元のデータ（ルーティンの入れ子）へ書き戻す。変わったルーティンだけを、印（at・by・seq）付きで返す。
// 合わせ方（core/merge.js）の単位に合わせる：行1つ＝1件・頭の欄（名前・色・選択）＝stamp.head・並び＝stamp.order。
// 動かした行：元のルーティンには消した印（del）を残し、行き先へ同じ id で入れる（ぶつかる時だけ新しい id）。
// 色の決まり（2026-12-01 本人）：名前に「準備」が付く小分類は水色（SKY）。水色はほかに使わない。それ以外は隣と同じ色にしない。
import { sameBody } from './merge.js';
import { validateAll } from './schema.js';
import { newEntryId, newRoutineId, emptyRoutine } from './edit.js';
import { isGroup } from './tree.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const STAMP = ['at', 'by', 'seq', 'del'];
const bare = (e) => Object.fromEntries(Object.entries(e).filter(([k]) => !STAMP.includes(k)));

/** 木の行 → 行の中身（id と印なし） */
function bodyOf(k) {
  const b = clone(k.e || {});
  if (k.t === 'group') {
    b.routine = k.ref;
    if (k.over && Object.keys(k.over).length) b.sec = clone(k.over);
  } else if (k.t === 'part') {
    b.part = k.part;
    if (k.args != null) b.args = clone(k.args);
  } else {
    b.name = k.name;
    b.sec = k.base;
    if (k.color) b.color = k.color;
    if (k.measure) b.measure = true;
  }
  return b;
}

/** まとまり1つ（＝ルーティン1つ）を書く。変わらなければ null */
function writeOne(cur, g, stamp) {
  const items = cur.items || [];
  const liveIds = new Set(items.filter((e) => !e.del).map((e) => e.id));
  // このルーティンに元からいた行の id を先に押さえる（動かしてきた行に取られないように）
  const used = new Set(g.kids.filter((k) => k.rid === cur.id && k.eid && liveIds.has(k.eid)).map((k) => k.eid));
  const desired = [];
  const taken = new Set();
  for (const k of g.kids) {
    let id = k.eid;
    const native = k.rid === cur.id && used.has(id);
    if (!id || id.includes('/') || taken.has(id) || (!native && (used.has(id) || liveIds.has(id)))) {
      id = newEntryId({ items: [...items, ...[...used, ...taken].map((x) => ({ id: x }))] }, stamp());
    }
    taken.add(id);
    k.eid = id;
    k.rid = cur.id;
    desired.push({ ...bodyOf(k), id });
  }
  let changed = false;
  const out = [];
  for (const d of desired) {
    const x = items.find((e) => e.id === d.id);
    if (x && !x.del && sameBody(bare(x), d)) out.push(x);
    else { out.push({ ...d, ...stamp() }); changed = true; }
  }
  for (const x of items) {
    if (taken.has(x.id)) continue;
    if (x.del) out.push(x);
    else { out.push({ ...x, del: true, ...stamp() }); changed = true; }
  }
  const o = { ...clone(cur), items: out };
  const before = items.filter((e) => !e.del && taken.has(e.id)).map((e) => e.id);
  const now = desired.map((d) => d.id).filter((id) => before.includes(id));
  if (before.join('|') !== now.join('|')) { o.stamp = { ...(o.stamp || {}), order: { ...stamp() } }; changed = true; }
  // 頭の欄：名前・色・選択
  const head = { name: g.name, color: g.color ?? undefined, select: g.sel || undefined };
  let hd = false;
  for (const [k, v] of Object.entries(head)) {
    if ((cur[k] ?? undefined) === v) continue;
    hd = true;
    if (v === undefined) delete o[k]; else o[k] = v;
  }
  if (hd) { o.stamp = { ...(o.stamp || {}), head: { ...stamp() } }; changed = true; }
  return changed ? o : null;
}

/**
 * 木を書き戻す。新しいまとまりは新しいルーティン（空）を作って指す。
 * 循環になる・形が悪くなる時は書かない（ok: false）。
 * @param {any} root @param {Record<string, any>} raw @param {() => {at:string, by:string, seq:number}} mkStamp 要る時だけ1回呼ぶ
 * @param {Set<string>} allIds 今ある全部のルーティンの id
 * @returns {{ ok: boolean, docs: any[] }}
 */
export function fromTree(root, raw, mkStamp, allIds) {
  let st = null;
  const stamp = () => (st || (st = mkStamp()));
  /** @type {Map<string, any>} */
  const out = new Map();
  const done = new Set();
  const ids = new Set(allIds);
  (function walk(g) {
    if (!g.ref) {
      g.ref = newRoutineId('r', ids);
      ids.add(g.ref);
      out.set(g.ref, emptyRoutine(g.ref, g.name, stamp()));
    }
    if (done.has(g.ref)) return;   // 同じルーティンが2か所にある時は、先に出た方（上の段）で書く
    done.add(g.ref);
    for (const k of g.kids) if (isGroup(k)) walk(k);
    const cur = out.get(g.ref) || raw[g.ref];
    if (!cur) return;
    const next = writeOne(cur, g, stamp);
    if (next) out.set(g.ref, next);
  })(root);
  if (!out.size) return { ok: true, docs: [] };
  const { bad } = validateAll({ ...raw, ...Object.fromEntries(out) });
  const was = validateAll(raw).bad;   // 直す前から弾かれていた物は、今回のせいにしない
  const ok = ![...out.keys(), root.ref].some((id) => bad.has(id) && !was.has(id));
  return { ok, docs: ok ? [...out.values()] : [] };
}

// ---- 色の決まり ----

/** 水色（base.css の --c-c17）。名前に「準備」が付く小分類だけ */
export const SKY = 'c17';
/** 選べる色（色相の順。水色は入れない） */
export const PALETTE = ['c9', 'c16', 'c8', 'c11', 'c13', 'c7', 'c2', 'c6', 'c14', 'c10', 'c5', 'c1', 'c3', 'c15', 'c4', 'c12'];
export const isPrep = (name) => /準備/.test(String(name || ''));

/** 新しい行の色：準備なら水色。ほかは前の行から色相を大きく離し、前後の行と同じ色にしない */
export function pickColor(name, prev, next) {
  if (isPrep(name)) return SKY;
  const i = PALETTE.indexOf(prev);
  for (let k = 0; k < PALETTE.length; k++) {
    const c = PALETTE[((i < 0 ? 0 : i + 5) + k) % PALETTE.length];
    if (c !== prev && c !== next) return c;
  }
  return PALETTE[0];
}

/** 名前を直した小分類の色：準備が付いた＝水色／準備が外れて水色のまま＝隣と違う色へ。変えない時は今の色 */
export function prepColor(name, color, prev, next) {
  if (isPrep(name)) return SKY;
  if (color === SKY) return pickColor(name, prev, next);
  return color;
}

/** 前後の行（同じ親の中）の色 */
export function sideColors(p, n) {
  const i = p.kids.indexOf(n);
  const c = (x) => (x ? x.color || null : null);
  return [c(p.kids[i - 1]), c(p.kids[i + 1])];
}
