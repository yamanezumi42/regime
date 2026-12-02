// @ts-check
// 編集画面の見本：データを木にする係。本物のデータは読むだけ（保存・送りには一切つながない）。
// 段＝夜（流れ）› 大分類（習慣）› 中分類（手順）› 小分類（タスク）。段は深さで決まる（2026-12-01 本人）。

export const LV = ['夜', '大分類', '中分類', '小分類'];
export const MAX = 3;

const PART_NAME = { train: '筋トレ' };
const HIDE_PART = new Set(['tomorrow']);

let seq = 0;
export const newId = () => `m${++seq}`;

/** @typedef {{id:string, name:string, lv:number, sec:number, kids:Node[], open:boolean}} Node */

async function getRoutine(base, id) {
  const r = await fetch(`${base}${id}.json`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${id}: ${r.status}`);
  return r.json();
}

/** @returns {Node} */
const mk = (name, sec = 30) => ({ id: newId(), name, lv: 0, sec: Math.max(1, sec | 0), kids: [], open: false });

/** @returns {Promise<Node>} */
export async function load(rootId, base = '../data/routines/') {
  async function build(id) {
    const r = await getRoutine(base, id);
    const node = mk(r.name || id);
    for (const e of r.items || []) {
      if (e.del) continue;
      if (e.routine) node.kids.push(await build(e.routine));
      else if (e.part) {
        if (HIDE_PART.has(e.part)) continue;
        node.kids.push(mk(PART_NAME[e.part] || e.part, ((e.args && e.args.min) || 1) * 60));
      } else node.kids.push(mk(e.name || '', e.sec));
    }
    return node;
  }
  const root = await build(rootId);
  fit(root, 0);
  root.open = true;
  return root;
}

/** 段を深さに合わせる。小分類より深い物は小分類へ平らにする */
function fit(n, lv) {
  n.lv = lv;
  if (lv === MAX && n.kids.length) n.kids = leaves(n);
  for (const k of n.kids) fit(k, lv + 1);
}
const leaves = (n) => n.kids.flatMap((k) => (k.kids.length ? leaves(k) : [k]));

export const isGroup = (n) => n.kids.length > 0;
export const relevel = (n, lv) => { n.lv = lv; for (const k of n.kids) relevel(k, lv + 1); };
export const height = (n) => (n.kids.length ? 1 + Math.max(...n.kids.map(height)) : 0);
export const total = (n) => (n.kids.length ? n.kids.reduce((s, k) => s + total(k), 0) : n.sec);

export function mmss(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(r).padStart(2, '0')}`;
}

/** 見えている行の並び（開いている所だけ）。path[k]＝段 k の祖先 */
export function flatten(root) {
  /** @type {{n:Node, p:Node, path:Node[]}[]} */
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
  /** @type {{n:Node, p:Node, i:number, path:Node[]} | null} */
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

export function makeNode(lv) {
  const n = mk('');
  n.lv = lv; n.open = true;
  return n;
}

/**
 * ＋で行を押した時の足し先。
 * 'same'＝押した行のすぐ下に同じ段（2026-12-01 04:53 本人）。'inside'＝押した行の中の一番下に1つ下の段（小分類なら同じ段）。
 * 夜の行を押した時は、夜の一番上に大分類。
 * @returns {{p:Node, at:number}}
 */
export function addAt(root, id, mode = 'same') {
  if (id === root.id) return { p: root, at: 0 };
  const hit = find(root, id);
  if (!hit) return { p: root, at: 0 };
  if (mode === 'inside' && hit.n.lv < MAX) return { p: hit.n, at: hit.n.kids.length };
  return { p: hit.p, at: hit.i + 1 };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * 並べ替えの口 g（rows[g-1] と rows[g] の間）に置ける段。rows は動かす行とその中身を除いた物。
 * def＝横にずらさない時の段（動かす行の今の段に近い物）、lo..hi＝左右にずらして選べる段。
 */
export function range(rows, g, h, ownLv) {
  const a = rows[g - 1], b = rows[g];
  const hi = Math.max(1, Math.min(MAX - h, a ? a.n.lv + 1 : 1));
  const natLo = b ? b.n.lv : 1;
  const natHi = a ? (isGroup(a.n) && a.n.open ? a.n.lv + 1 : a.n.lv) : 1;
  return { lo: 1, hi, def: clamp(clamp(ownLv, natLo, natHi), 1, hi) };
}

/**
 * 口 g に段 L で置く時の親と位置。mark＝印を引く行（その行の下。-1＝一番上）
 * @returns {{p:Node, mode:'first'|'last'|'after', ref:Node|null, mark:number}}
 */
export function target(root, rows, g, L) {
  const a = rows[g - 1];
  if (!a) return { p: root, mode: 'first', ref: null, mark: -1 };
  if (L === a.n.lv + 1) {
    const open = isGroup(a.n) && a.n.open;
    return { p: a.n, mode: open ? 'first' : 'last', ref: null, mark: g - 1 };
  }
  const A = L === a.n.lv ? a.n : a.path[L];
  const p = a.path[L - 1];
  let mark = g - 1;
  while (rows[mark + 1] && rows[mark + 1].path.includes(A)) mark++;
  return { p, mode: 'after', ref: A, mark };
}

/** n を今の場所から外して、target の所へ段 L で入れる */
export function moveTo(root, n, t, L) {
  const from = find(root, n.id);
  if (!from) return;
  from.p.kids.splice(from.i, 1);
  const at = t.mode === 'first' ? 0 : t.mode === 'last' ? t.p.kids.length : t.p.kids.indexOf(/** @type {Node} */ (t.ref)) + 1;
  t.p.kids.splice(at, 0, n);
  t.p.open = true;
  relevel(n, L);
}

const after = (p, ref, n) => { p.kids.splice(ref ? p.kids.indexOf(ref) + 1 : p.kids.length, 0, n); };

/**
 * ＋の吹き出しで段を選んで足す（2026-12-01 本人）。lastId＝最後に触った行（無ければ一番下）。
 * 大分類＝その行の大分類のすぐ後／中分類＝その大分類の中・その行の中分類のすぐ後／小分類＝その中分類の中・その行のすぐ下。
 * @returns {Node} 足した行
 */
export function addBy(root, lastId, lv) {
  const hit = lastId ? find(root, lastId) : null;
  const chain = hit ? [...hit.path.slice(1), hit.n] : [];   // chain[k-1]＝段 k の祖先（自分を含む）
  const n = makeNode(lv);
  if (lv === 1) { after(root, chain[0] || null, n); return n; }
  let A = chain[0] || root.kids[root.kids.length - 1];
  if (!A) { A = makeNode(1); A.name = LV[1]; root.kids.push(A); }
  A.open = true;
  if (lv === 2) {
    if (chain[1]) after(A, chain[1], n);
    else if (hit) A.kids.unshift(n);
    else A.kids.push(n);
    return n;
  }
  let M = chain[1] || (hit ? A.kids[0] : A.kids[A.kids.length - 1]);
  if (!M) { M = makeNode(2); M.name = LV[2]; if (hit) A.kids.unshift(M); else A.kids.push(M); }
  M.open = true;
  if (chain[2]) after(M, chain[2], n);
  else if (hit) M.kids.unshift(n);
  else M.kids.push(n);
  return n;
}
