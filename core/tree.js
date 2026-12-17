// @ts-check
// 編集画面の木（2026-12-01 本人「見本を本物の編集に」）。データ（ルーティンの入れ子）を木にし、木の上で直す。
// 段＝流れ（0）› 大分類（1）› 中分類（2）› 小分類（3）。段は深さで決まる。まとまり＝ルーティンを指す行、小分類＝項目・部品。
// 木から元のデータへ書き戻すのは core/tree_write.js。DOM を使わない（Node でテストする）。
import { entryKind } from './schema.js';

export const LV = ['流れ', '大分類', '中分類', '小分類'];
export const MAX = 3;

let seq = 0;
export const newId = () => `t${++seq}`;
/** 選ぶ行の数え下げの秒（ルーティンの頭の selectSec・2026-12-02）。無ければ持たない */
const selSecOf = (r) => (Number.isInteger(r?.selectSec) ? { selSec: r.selectSec } : {});

/** 行の欄のうち、木が別に持つ物（残りは e に入れてそのまま書き戻す） */
const OWN = new Set(['id', 'at', 'by', 'seq', 'del', 'name', 'sec', 'color', 'measure', 'watch', 'routine', 'part', 'args']);
const extras = (e) => Object.fromEntries(Object.entries(e).filter(([k]) => !OWN.has(k)).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]));

/** 部品の行の秒（筋トレ＝args.min 分・ほか args.sec） */
export const partSec = (e) => (Number.isInteger(e.args?.sec) ? e.args.sec : Number.isFinite(e.args?.min) ? Math.round(e.args.min * 60) : 0);

/**
 * データ → 木。prev＝前の木の住所ごとの { id, open }（書き直しても行の名札と開け閉めを保つ）。
 * 項目の秒は置いた場所ごとの上書き（§5-3）を当てた値。上書きの持ち主（まとまりの行）は ov に覚える。
 * @param {Record<string, any>} raw @param {string} rootId @param {Map<string, {id:string, open:boolean}>} [prev]
 */
export function toTree(raw, rootId, prev) {
  const r = raw[rootId];
  const pv = (a) => (prev ? prev.get(a) : undefined);
  const root = { id: pv('')?.id || newId(), t: 'root', eid: '', rid: '', ref: rootId, name: r?.name || '', color: r?.color ?? null,
    sel: r?.select || '', ...selSecOf(r), home: !!r?.home, lv: 0, open: true, kids: [], e: {}, over: {} };
  if (r) fill(root, r, '', {}, {}, 1, new Set([rootId]));
  return root;

  function fill(node, rt, addr, over, src, lv, seen) {
    // 短い版（§3-1）：ルーティンに short があれば、その items に入っている行だけ短い版に残る
    const sh = Array.isArray(rt.short?.items) ? new Set(rt.short.items) : null;
    for (const e of rt.items || []) {
      if (e.del) continue;
      const a = `${addr}/${e.id}`;
      const p = pv(a);
      const base = { id: p?.id || newId(), eid: e.id, rid: rt.id, lv, kids: [], e: extras(e), short: sh ? sh.has(e.id) : true };
      const k = entryKind(e);
      if (k === 'routine') {
        const child = raw[e.routine];
        const g = { ...base, t: 'group', ref: e.routine, name: child?.name ?? e.routine, color: child?.color ?? null, sel: child?.select || '', ...selSecOf(child), home: !!child?.home,
          over: e.sec && typeof e.sec === 'object' ? { ...e.sec } : {}, open: p ? p.open : lv === 1 };
        node.kids.push(g);
        if (child && !seen.has(e.routine)) {
          const o = {}, s = {};
          for (const [kk, v] of Object.entries(g.over)) { o[kk] = v; s[kk] = { g: g.id, key: kk }; }
          const pre = `${e.id}/`;
          for (const [kk, v] of Object.entries(over)) if (kk.startsWith(pre)) { o[kk.slice(pre.length)] = v; s[kk.slice(pre.length)] = src[kk]; }
          fill(g, child, a, o, s, lv + 1, new Set([...seen, e.routine]));
        }
      } else if (k === 'part') {
        node.kids.push({ ...base, t: 'part', part: e.part, args: e.args ?? null, name: e.part, sec: partSec(e), color: null, open: false });
      } else {
        const has = Number.isInteger(over[e.id]);
        node.kids.push({ ...base, t: 'item', name: e.name || '', base: e.sec, sec: has ? over[e.id] : e.sec, ov: has ? src[e.id] : null,
          color: e.color ?? null, measure: !!e.measure, open: false });
      }
    }
  }
}

export const isGroup = (n) => n.t === 'group' || n.t === 'root';
export const relevel = (n, lv) => { n.lv = lv; for (const k of n.kids) relevel(k, lv + 1); };
/** まとまりは中が空でも1（小分類の段へは下ろせない） */
export const height = (n) => (isGroup(n) ? 1 + Math.max(0, ...n.kids.map(height)) : 0);
export const total = (n) => (isGroup(n) ? n.kids.reduce((s, k) => s + total(k), 0) : n.sec || 0);

/** 住所 → 行（書き戻した後の木で、前の木の名札を引き継ぐため） */
export function addrMap(root) {
  /** @type {Map<string, {id:string, open:boolean}>} */
  const m = new Map([['', { id: root.id, open: true }]]);
  (function walk(n, a) { for (const k of n.kids) { const b = `${a}/${k.eid}`; m.set(b, { id: k.id, open: !!k.open }); walk(k, b); } })(root, '');
  return m;
}

/** 見えている行の並び（開いている所だけ）。path[k]＝段 k の祖先 */
export function flatRows(root) {
  /** @type {{n:any, p:any, path:any[]}[]} */
  const rows = [];
  (function walk(p, path) {
    for (const n of p.kids) {
      rows.push({ n, p, path });
      if (isGroup(n) && n.open) walk(n, [...path, n]);
    }
  })(root, [root]);
  return rows;
}

/** id から親と位置 */
export function find(root, id) {
  /** @type {{n:any, p:any, i:number, path:any[]} | null} */
  let hit = null;
  (function walk(p, path) {
    p.kids.forEach((n, i) => {
      if (hit) return;
      if (n.id === id) hit = { n, p, i, path: [...path, p] };
      else walk(n, [...path, p]);
    });
  })(root, []);
  return hit;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * 並べ替えの口 g（rows[g-1] と rows[g] の間）に置ける段。rows は動かす行とその中身を除いた物。
 * 小分類（項目・部品）の中へは入れない。まとまりは小分類の段まで下ろさない（h＝高さ）。
 */
export function range(rows, g, h, ownLv) {
  const a = rows[g - 1], b = rows[g];
  const into = a ? (isGroup(a.n) ? a.n.lv + 1 : a.n.lv) : 1;
  const hi = Math.max(1, Math.min(MAX - h, into));
  const natLo = b ? b.n.lv : 1;
  const natHi = a ? (isGroup(a.n) && a.n.open ? a.n.lv + 1 : a.n.lv) : 1;
  return { lo: 1, hi, def: clamp(clamp(ownLv, natLo, natHi), 1, hi) };
}

/** 口 g に段 L で置く時の親と位置。mark＝印を引く行（-1＝一番上） */
export function target(root, rows, g, L) {
  const a = rows[g - 1];
  if (!a) return { p: root, mode: 'first', ref: null, mark: -1 };
  if (L === a.n.lv + 1 && isGroup(a.n)) return { p: a.n, mode: a.n.open ? 'first' : 'last', ref: null, mark: g - 1 };
  const A = L >= a.n.lv ? a.n : a.path[L];
  const p = L >= a.n.lv ? a.p : a.path[L - 1];
  let mark = g - 1;
  while (rows[mark + 1] && rows[mark + 1].path.includes(A)) mark++;
  return { p, mode: 'after', ref: A, mark };
}

/** 置いた場所ごとの秒の上書きは、外へ動かすと効かなくなる → その秒を項目の秒にして上書きを外す */
function bake(root, moved) {
  const inside = new Set();
  (function walk(n) { inside.add(n.id); n.kids.forEach(walk); })(moved);
  (function walk(n) {
    if (n.t === 'item' && n.ov && !inside.has(n.ov.g)) {
      const g = find(root, n.ov.g);
      if (g) delete g.n.over[n.ov.key];
      n.base = n.sec; n.ov = null;
    }
    n.kids.forEach(walk);
  })(moved);
}

/** n を今の場所から外して、target の所へ段 L で入れる */
export function moveTo(root, n, t, L) {
  const from = find(root, n.id);
  if (!from) return;
  bake(root, n);
  from.p.kids.splice(from.i, 1);
  const at = t.mode === 'first' ? 0 : t.mode === 'last' ? t.p.kids.length : t.p.kids.indexOf(t.ref) + 1;
  t.p.kids.splice(at, 0, n);
  t.p.open = true;
  relevel(n, L);
}

/** 新しい行。まとまり（大・中）＝sel '' | 'skip' | 'one'／小分類＝measure */
export function makeNode(lv, o = {}) {
  const base = { id: newId(), eid: '', rid: '', lv, open: true, kids: [], e: {}, name: '', color: o.color ?? null };
  if (lv < MAX) return { ...base, t: 'group', ref: null, sel: o.sel || '', over: {} };
  return { ...base, t: 'item', base: 30, sec: 30, ov: null, measure: !!o.measure, open: false };
}

const after = (p, ref, n) => { p.kids.splice(ref ? p.kids.indexOf(ref) + 1 : p.kids.length, 0, n); };

/**
 * ＋の吹き出しで段を選んで足す。lastId＝最後に触った行（無ければ一番下）。
 * 大分類＝その行の大分類のすぐ後／中分類＝その大分類の中・その行の中分類のすぐ後／小分類＝その行のすぐ下（まとまりならその中の一番上）。
 * @returns {{n:any, p:any}} 足した行と親
 */
export function addBy(root, lastId, lv, o = {}) {
  const hit = lastId ? find(root, lastId) : null;
  const chain = hit ? [...hit.path.slice(1), hit.n] : [];
  const n = makeNode(lv, o);
  const grp = (x) => (x && isGroup(x) ? x : null);
  if (lv === 1) { after(root, chain[0] || null, n); return { n, p: root }; }
  if (lv === MAX && hit && !isGroup(hit.n)) { after(hit.p, hit.n, n); relevel(n, hit.n.lv); return { n, p: hit.p }; }
  let A = grp(chain[0]) || [...root.kids].reverse().find(isGroup);
  if (!A) { A = makeNode(1); A.name = LV[1]; root.kids.push(A); }
  A.open = true;
  if (lv === 2) {
    const M = chain[0] === A && chain[1] ? chain[1] : null;
    if (M) after(A, M, n); else if (hit && chain[0] === A) A.kids.unshift(n); else A.kids.push(n);
    relevel(n, 2);
    return { n, p: A };
  }
  let M = hit ? (hit.n.lv >= 2 ? hit.n : grp(A.kids[0])) : grp(A.kids[A.kids.length - 1]);
  if (!M) M = A;
  M.open = true;
  if (hit) M.kids.unshift(n); else M.kids.push(n);
  relevel(n, M.lv + 1);
  return { n, p: M };
}

/** 項目の秒を直す（置いた場所ごとの上書きがあれば、その上書きを直す） */
export function setSec(root, n, sec) {
  n.sec = sec;
  if (n.ov) { const g = find(root, n.ov.g); if (g) { g.n.over[n.ov.key] = sec; return; } n.ov = null; }
  n.base = sec;
}

/**
 * 行の写し（コピー）。名札は新しく、置いた場所ごとの上書きの持ち主も写しの中へ付け替える。
 * deep＝まとまりの中身も新しいルーティンにする（丸ごとコピー）／false＝同じルーティンを指す（使い回す）。
 */
export function copyNode(n, deep) {
  const ids = new Map();
  const c = JSON.parse(JSON.stringify(n));
  (function walk(x) { const id = newId(); ids.set(x.id, id); x.id = id; if (deep && x.t === 'group') { x.ref = null; x.home = false; } x.kids.forEach(walk); })(c);
  (function walk(x) { if (x.ov && ids.has(x.ov.g)) x.ov = { ...x.ov, g: ids.get(x.ov.g) }; x.kids.forEach(walk); })(c);
  c.eid = '';
  if (deep && c.t === 'group' && c.name) c.name = `${c.name} 2`;
  return c;
}

/** 部品の行（小分類の段に置く） */
export function partNode(lv, part) {
  return { id: newId(), eid: '', rid: '', lv, open: false, kids: [], e: {}, t: 'part', part, args: null, name: part, sec: 0, color: null };
}
