// @ts-check
// 編集の計算（SPEC §3-1・§3-11・§5-7）。元のルーティンは書き換えず、直した写しを返す。
// 直した1件に印 st = { at, by, seq } を付ける（合わせ方は core/merge.js）。
import { entryKind } from './schema.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

/** 項目の秒の範囲 */
export const SEC_MAX = 3 * 3600;
export const clampSec = (n) => Math.max(0, Math.min(SEC_MAX, Math.round(Number(n) || 0)));

/** 消していない行 */
export const live = (r) => (r?.items || []).filter((e) => !e.del);

/** そのルーティンの中で重ならない新しい行の id（端末の印と通し番号から作る＝2台で同時に足してもぶつからない） */
export function newEntryId(r, st) {
  const pre = ((r.items || [])[0]?.id.match(/^[a-z]+/) || ['e'])[0];
  const dev = String(st.by || 'x').replace(/[^\w]/g, '').slice(-3);
  const used = new Set((r.items || []).map((e) => e.id));
  let n = Number(st.seq) || 1;
  let id = `${pre}${n.toString(36)}${dev}`;
  while (used.has(id)) { n += 1; id = `${pre}${n.toString(36)}${dev}`; }
  return id;
}

/** 新しいルーティンの id（全部の id と重ならない） */
export function newRoutineId(base, allIds) {
  const b = String(base || 'r').replace(/[^\w-]/g, '').replace(/_\d+$/, '') || 'r';
  let n = 2;
  while (allIds.has(`${b}_${n}`)) n += 1;
  return `${b}_${n}`;
}

const stampHead = (r, st) => { r.stamp = { ...(r.stamp || {}), head: { ...st } }; };
const stampOrder = (r, st) => { r.stamp = { ...(r.stamp || {}), order: { ...st } }; };

/** 頭の欄（名前・色・home・短い版）を直す */
export function setHead(r, patch, st) {
  const o = clone(r);
  Object.assign(o, clone(patch));
  for (const [k, v] of Object.entries(patch)) if (v === undefined) delete o[k];
  stampHead(o, st);
  return o;
}

/** 行1つを直す（名前・秒・色・読み上げ文・絵・秒の上書き） */
export function setEntry(r, id, patch, st) {
  const o = clone(r);
  const i = o.items.findIndex((e) => e.id === id);
  if (i < 0) return o;
  const e = { ...o.items[i], ...clone(patch), ...st };
  for (const [k, v] of Object.entries(patch)) if (v === undefined || v === null || v === '') delete e[k];
  if ('sec' in patch && entryKind(e) === 'item') e.sec = clampSec(patch.sec);
  o.items[i] = e;
  return o;
}

/** 行を足す。after の行の後（無ければ最後）。足した id を返す */
export function addEntry(r, body, st, after = null) {
  const o = clone(r);
  const id = newEntryId(o, st);
  const e = { ...clone(body), id, ...st };
  const i = after ? o.items.findIndex((x) => x.id === after) : -1;
  if (i >= 0) o.items.splice(i + 1, 0, e); else o.items.push(e);
  // 並びの印は付けない：足した行は合わせる時に「すぐ前の行」の後ろへ入る（相手の並べ替えを消さない）
  return { routine: o, id };
}

/** 行を消す（del の印を付けて残す） */
export function removeEntry(r, id, st) {
  const o = clone(r);
  const e = o.items.find((x) => x.id === id);
  if (e) Object.assign(e, { del: true }, st);
  return o;
}

/** 並べ替え：ids は消していない行の新しい順 */
export function reorder(r, ids, st) {
  const o = clone(r);
  const pos = new Map(ids.map((id, i) => [id, i]));
  const liveIdx = o.items.map((e, i) => (e.del ? -1 : i)).filter((i) => i >= 0);
  const sorted = liveIdx.map((i) => o.items[i]).sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
  liveIdx.forEach((i, k) => { o.items[i] = sorted[k]; });
  stampOrder(o, st);
  return o;
}

/** 1つ上・下へ */
export function moveBy(r, id, d, st) {
  const ids = live(r).map((e) => e.id);
  const i = ids.indexOf(id);
  const j = i + d;
  if (i < 0 || j < 0 || j >= ids.length) return clone(r);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return reorder(r, ids, st);
}

/** 行の写し（項目・部品＝中身を写す／ルーティンの行＝同じ id を指す行を足す） */
export function entryBody(e) {
  const b = clone(e);
  for (const k of ['id', 'at', 'by', 'seq', 'del']) delete b[k];
  return b;
}

/** ルーティンを丸ごと写す（新しい id。写しは元と切れる。ホームの印は外す） */
export function copyRoutine(src, newId, st) {
  const o = clone(src);
  o.id = newId;
  delete o.home;
  delete o.stamp;
  o.items = live(src).map((e) => ({ ...entryBody(e), id: e.id, ...st }));
  stampHead(o, st);
  stampOrder(o, st);
  return o;
}

/** 空のルーティン */
export function emptyRoutine(id, name, st) {
  const o = { schema: 1, id, name, items: [] };
  stampHead(o, st);
  stampOrder(o, st);
  return o;
}

/**
 * 前の版に戻す（SPEC §5-9）：old の中身を今の印で書き直す。今あって old に無い行は消した印。
 * 合わせ方で必ず勝つように、全部に新しい印を付ける。
 */
export function restoreTo(current, old, st) {
  const o = clone(old);
  o.items = (old.items || []).map((e) => ({ ...clone(e), ...st }));
  const has = new Set(o.items.map((e) => e.id));
  for (const e of current?.items || []) if (!has.has(e.id)) o.items.push({ ...clone(e), del: true, ...st });
  o.stamp = { head: { ...st }, order: { ...st } };
  return o;
}

/** 短い版に入れる・外す（その行の id）。秒の上書きは sec */
export function setShort(r, id, on, sec, st) {
  const short = clone(r.short || { items: live(r).map((e) => e.id) });
  short.items = short.items.filter((x) => x !== id);
  if (on) short.items.push(id);
  const order = live(r).map((e) => e.id);
  short.items.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  short.sec = { ...(short.sec || {}) };
  if (on && Number.isInteger(sec)) short.sec[id] = clampSec(sec); else delete short.sec[id];
  if (!Object.keys(short.sec).length) delete short.sec;
  return setHead(r, { short }, st);
}

/** host の中に child（id で指す）を入れると循環になるか（child の中を何段たどっても host が出てくるか） */
export function wouldCycle(raw, hostId, childId) {
  const seen = new Set();
  const stack = [childId];
  while (stack.length) {
    const id = stack.pop();
    if (id === hostId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of raw[id]?.items || []) if (!e.del && typeof e.routine === 'string') stack.push(e.routine);
  }
  return false;
}
