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
 * @param {{ days?: Set<string>, off?: Set<string>, short?: boolean, cond?: (c: any) => boolean }} [opt] その日の印・外す住所・短い版・行の条件（"if"・cond.js）
 * @returns {Step[]}
 */
export function flatten(routines, rootId, opt = {}) {
  const days = opt.days || new Set();
  const off = opt.off || new Set();
  /** @type {Step[]} */
  const out = [];
  const root = routines.get(rootId);
  if (!root) throw new Error(`no routine ${rootId}`);
  walk(root, rootId, {}, 0, '', [], new Set(), null);
  return out;

  // sel＝入っている選択のまとまり（外側から）。選択の実行は core/select.js
  // skip＝この段で飛ばす行の id（部品を置いた所の "skip"・2026-12-22 その日だけ部品の行を抜く）。"x/y" は下の段へ渡す
  // top＝流れの直下の部品（大きい部品＝例 更衣室）。実行の画面で部品ごとの残りを出す（2026-12-22 本人）
  function walk(r, prefix, over, depth, tag, sel, skip, top) {
    if (depth > 64) throw new Error('too deep');
    const sh = opt.short && r.short && Array.isArray(r.short.items) ? r.short : null;
    const keep = sh ? new Set(sh.items) : null;
    for (const e of r.items) {
      if (e.del || skip.has(e.id)) continue;
      if (keep && !keep.has(e.id)) continue;
      const addr = `${prefix}/${e.id}`;
      if (off.has(addr)) continue;
      if (e.days && !days.has(e.days)) continue;
      if (e.if && opt.cond && !opt.cond(e.if)) continue;
      const t = e.days || tag;
      const k = entryKind(e);
      if (k === 'routine') {
        const child = routines.get(e.routine);
        if (!child) throw new Error(`no routine ${e.routine}`);
        let inner = sel;
        if (r.select === 'one' && sel.length && sel[sel.length - 1].g === prefix) {
          inner = [...sel.slice(0, -1), { ...sel[sel.length - 1], o: addr, on: child.name }];
        }
        if (child.select === 'skip' || child.select === 'one') inner = [...inner, { g: addr, k: child.select, n: child.name, ...(Number.isInteger(child.selectSec) ? { s: child.selectSec } : {}) }];
        walk(child, addr, childOver(over, e), depth + 1, t, inner, childSkip(skip, e), top || (depth === 0 ? { a: addr, n: child.name } : null));
      } else if (k === 'part') {
        const sec = Number.isInteger(e.args?.sec) ? e.args.sec : 0;
        out.push({ addr, id: e.id, routine: r.id, name: e.part, sec, planSec: sec,
          color: 'c1', say: '', part: e.part, args: e.args || null, ...(t ? { tag: t } : {}), ...(sel.length ? { sel } : {}), ...topOf(top) });
      } else {
        const own = sh && Number.isInteger(sh.sec?.[e.id]) ? sh.sec[e.id] : e.sec;
        const sec = Number.isInteger(over[e.id]) ? over[e.id] : own;
        out.push({ addr, id: e.id, routine: r.id, name: e.name, sec, planSec: sec,
          color: e.color || 'c1', say: e.say || e.name, kind: e.kind, ...(e.measure ? { measure: true } : {}), ...(e.measure && e.watch ? { watch: true } : {}), ...(isLink(e.link) ? { link: e.link } : {}),
          ...(e.media ? { media: e.media } : {}), ...(t ? { tag: t } : {}), ...(sel.length ? { sel } : {}), ...topOf(top) });
      }
    }
  }
}

const topOf = (top) => (top ? { top: top.a, topName: top.n } : {});

/** 行のリンク（2026-12-01 本人：動画など）。https だけ受け付ける */
export const isLink = (u) => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u);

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

/** 子へ降りる時の飛ばす行：置いた所の skip ＋外側から来た "<この行>/..." */
function childSkip(skip, e) {
  const next = new Set(Array.isArray(e.skip) ? e.skip.filter((x) => typeof x === 'string') : []);
  const pre = `${e.id}/`;
  for (const k of skip) if (k.startsWith(pre)) next.add(k.slice(pre.length));
  return next;
}

/** 列の予定の合計秒 */
export function totalSec(steps) {
  return steps.reduce((a, s) => a + s.sec, 0);
}
