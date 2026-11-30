// @ts-check
// 入れ子を平らにして、一番下の項目を上から1本の列にする（§5-3）。
import { entryKind } from './schema.js';

/**
 * @typedef {{ addr: string, id: string, routine: string, name: string, sec: number,
 *   planSec: number, color: string, say: string, kind?: string, part?: string, args?: any }} Step
 */

/**
 * @param {Map<string, any>} routines 確かめ済みのルーティン（循環なし）
 * @param {string} rootId 流れ（home の印つきのルーティン）の id
 * @param {{ days?: Set<string>, off?: Set<string> }} [opt] その日の印・外す住所
 * @returns {Step[]}
 */
export function flatten(routines, rootId, opt = {}) {
  const days = opt.days || new Set();
  const off = opt.off || new Set();
  /** @type {Step[]} */
  const out = [];
  const root = routines.get(rootId);
  if (!root) throw new Error(`no routine ${rootId}`);
  walk(root, rootId, {}, 0);
  return out;

  function walk(r, prefix, over, depth) {
    if (depth > 64) throw new Error('too deep');
    for (const e of r.items) {
      const addr = `${prefix}/${e.id}`;
      if (off.has(addr)) continue;
      if (e.days && !days.has(e.days)) continue;
      const k = entryKind(e);
      if (k === 'routine') {
        const child = routines.get(e.routine);
        if (!child) throw new Error(`no routine ${e.routine}`);
        walk(child, addr, childOver(over, e), depth + 1);
      } else if (k === 'part') {
        const sec = Number.isInteger(e.args?.sec) ? e.args.sec : 0;
        out.push({ addr, id: e.id, routine: r.id, name: e.part, sec, planSec: sec,
          color: 'c1', say: '', part: e.part, args: e.args || null });
      } else {
        const sec = Number.isInteger(over[e.id]) ? over[e.id] : e.sec;
        out.push({ addr, id: e.id, routine: r.id, name: e.name, sec, planSec: sec,
          color: e.color || 'c1', say: e.say || e.name, kind: e.kind });
      }
    }
  }
}

/** 子へ降りる時の秒の上書き。外側（流れに近い方）が内側より勝つ。 */
function childOver(over, e) {
  const next = {};
  if (e.sec && typeof e.sec === 'object') Object.assign(next, e.sec);
  const pre = `${e.id}/`;
  for (const [k, v] of Object.entries(over)) {
    if (k.startsWith(pre)) next[k.slice(pre.length)] = v;
  }
  return next;
}

/** 列の予定の合計秒 */
export function totalSec(steps) {
  return steps.reduce((a, s) => a + s.sec, 0);
}
