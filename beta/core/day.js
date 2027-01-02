// @ts-check
// その日だけのルーティン（2026-12-22 本人「その日だけのを10秒で届けたい・秒は部品だけで直したい」）。
// 置き場＝非公開 regime-records の routines/<id>.json。Claude は tools/day.py で書く。
// 形＝{ schema: 1, id, name, date: "YYYY-MM-DD", at?: 最初に置いた時刻, home: true, color, items: [{ id, routine, skip? }] }。
// hidden: true＝本人が左へスライドして削除した（ファイルは消さない・ホームに出さない・day.py で同じ id を書き直すと外れる・2026-12-22）。
// items は部品の参照だけ（秒・名前を持たない＝秒の正本は部品）。ホームに出すのは date が今日の物だけ。
export const DAY_DIR = 'routines';

const DATE = /^\d{4}-\d\d-\d\d$/;
const ID = /^[A-Za-z0-9_-]+$/;

/** その日のルーティン1つの形を確かめる。問題の一覧（空なら良い） */
export function checkDay(d) {
  if (!d || typeof d !== 'object') return ['not an object'];
  const errs = [];
  if (d.schema !== 1) errs.push('schema');
  if (typeof d.id !== 'string' || !ID.test(d.id)) errs.push('id');
  if (typeof d.name !== 'string' || !d.name) errs.push('name');
  if (typeof d.date !== 'string' || !DATE.test(d.date)) errs.push('date');
  if (d.hidden != null && typeof d.hidden !== 'boolean') errs.push('hidden');
  if (!Array.isArray(d.items) || !d.items.length) return [...errs, 'items'];
  const seen = new Set();
  d.items.forEach((e, i) => {
    if (!e || typeof e.id !== 'string' || !ID.test(e.id) || seen.has(e.id)) errs.push(`items[${i}].id`);
    else seen.add(e.id);
    if (!e || typeof e.routine !== 'string' || !e.routine) errs.push(`items[${i}].routine`);
    if (e && ('sec' in e || 'name' in e)) errs.push(`items[${i}] has sec/name`);
    if (e && e.skip != null && (!Array.isArray(e.skip) || e.skip.some((x) => typeof x !== 'string'))) errs.push(`items[${i}].skip`);
  });
  return errs;
}

/** 置き場の1つ → アプリのルーティン（今日でなければホームに出さない） */
export function dayRoutine(d, today) {
  return {
    schema: 1, id: d.id, name: d.name, date: d.date, day: true,
    home: d.home !== false && d.hidden !== true && d.date === today,
    ...(typeof d.color === 'string' ? { color: d.color } : {}),
    ...(typeof d.at === 'string' ? { at: d.at } : {}), // 置いた時刻（2つ並んだ時、先に置いた方を先に出す・2027-01-01）
    items: d.items.map((e) => ({ id: e.id, routine: e.routine, ...(Array.isArray(e.skip) && e.skip.length ? { skip: [...e.skip] } : {}) })),
  };
}

/**
 * 置き場の全部 → { id: ルーティン }。形の悪い物・公開のルーティンと同じ id は入れない
 * @param {any[]} docs
 * @param {string} today
 * @param {Set<string>} taken 公開のルーティンの id
 */
export function dayRoutines(docs, today, taken) {
  const out = {};
  for (const d of docs) {
    if (checkDay(d).length || taken.has(d.id) || d.id in out) continue;
    out[d.id] = dayRoutine(d, today);
  }
  return out;
}
