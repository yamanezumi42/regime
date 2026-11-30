// @ts-check
// 編集画面の見本：データを木にする係。本物のデータは読むだけ（保存・送りには一切つながない）。
// 段＝SPEC_土台 §0（時間帯 › 習慣 › 場所 › 手順 › 動作・段は飛ばしてよい）。

export const LV = ['時間帯', '習慣', '場所', '手順', '動作'];
export const ACT = 4;

// 今のデータには段の印が無いので、見本ではここで当てる（無い物は「手順」）
const LV_OF = { night: 0, morning: 0, bath: 1, study: 1, dressing_in: 2 };
const PART_NAME = { train: '筋トレ' };
const HIDE_PART = new Set(['tomorrow']);

let seq = 0;
export const newId = () => `m${++seq}`;

/** @typedef {{id:string, name:string, lv:number, sec?:number, kids?:Node[], open?:boolean, leaf?:boolean}} Node */

async function getRoutine(base, id) {
  const r = await fetch(`${base}${id}.json`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${id}: ${r.status}`);
  return r.json();
}

/** @returns {Promise<Node>} */
export async function load(rootId, base = '../data/routines/') {
  async function build(id, depthLv) {
    const r = await getRoutine(base, id);
    const lv = LV_OF[id] ?? Math.max(depthLv, 3);
    /** @type {Node} */
    const node = { id: newId(), name: r.name || id, lv, kids: [], open: false };
    for (const e of r.items || []) {
      if (e.del) continue;
      if (e.routine) node.kids.push(await build(e.routine, lv + 1));
      else if (e.part) {
        if (HIDE_PART.has(e.part)) continue;
        node.kids.push({ id: newId(), name: PART_NAME[e.part] || e.part, lv: 1, leaf: true });
      } else node.kids.push({ id: newId(), name: e.name || '', lv: ACT, sec: Math.max(1, e.sec | 0) });
    }
    return node;
  }
  const root = await build(rootId, 0);
  root.open = true;
  return root;
}

export const isGroup = (n) => !!n.kids && !n.leaf;

export function total(n) {
  if (n.lv === ACT) return n.sec || 0;
  return (n.kids || []).reduce((s, k) => s + total(k), 0);
}

export function mmss(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(r).padStart(2, '0')}`;
}

/** 見えている行の並び（開いている所だけ）。seam＝その行の前に足す口。end＝開いたまとまりの最後に足す口 */
export function flatten(root) {
  /** @type {{n:Node, p:Node, d:number, path:Node[]}[]} */
  const rows = [];
  (function walk(p, d, path) {
    for (const n of p.kids || []) {
      rows.push({ n, p, d, path });
      if (isGroup(n) && n.open) walk(n, d + 1, [...path, n]);
    }
  })(root, 0, [root]);
  return rows;
}

/** id から親と位置 */
export function find(root, id) {
  /** @type {{n:Node, p:Node, i:number, path:Node[]} | null} */
  let hit = null;
  (function walk(p, path) {
    (p.kids || []).forEach((n, i) => {
      if (hit) return;
      if (n.id === id) hit = { n, p, i, path: [...path, p] };
      else if (n.kids) walk(n, [...path, p]);
    });
  })(root, []);
  return hit;
}

/** その親の中に足せる段（親より下の段。動作はいつでも） */
export function choices(parent) {
  const out = [];
  for (let l = parent.lv + 1; l < ACT; l++) out.push(l);
  out.push(ACT);
  return out;
}

export function makeNode(lv) {
  return lv === ACT ? { id: newId(), name: '', lv, sec: 30 } : { id: newId(), name: '', lv, kids: [], open: true };
}

/**
 * 行の間（上の行 a・下の行 b）に足せる親の候補。深い方から。
 * a の祖先で b の親より深い、開いたまとまり＝「その最後に足す」。最後に b の親＝「b の前に足す」。
 * @returns {{p:Node, at:number}[]}
 */
export function seamTargets(root, a, b) {
  const out = [];
  const bp = b ? b.p : root;
  if (a) {
    const chain = [...a.path, ...(isGroup(a.n) && a.n.open ? [a.n] : [])];
    for (let k = chain.length - 1; k >= 0; k--) {
      const g = chain[k];
      if (g === bp) break;
      out.push({ p: g, at: g.kids.length });
    }
  }
  out.push({ p: bp, at: b ? bp.kids.indexOf(b.n) : bp.kids.length });
  return out;
}
