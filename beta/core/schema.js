// @ts-check
// データの形の確認・循環の検出（§5-3）。
export const SCHEMA = 1;

/** 1行の種を返す：'item' | 'routine' | 'part' */
export function entryKind(e) {
  if (typeof e.routine === 'string') return 'routine';
  if (typeof e.part === 'string') return 'part';
  return 'item';
}

/** ルーティン1つの形を確かめる。問題の一覧を返す（空なら良い）。 */
export function checkRoutine(r) {
  const errs = [];
  if (!r || typeof r !== 'object') return ['not an object'];
  if (r.schema !== SCHEMA) errs.push(`schema ${r.schema}`);
  if (typeof r.id !== 'string' || !r.id) errs.push('id');
  if (typeof r.name !== 'string') errs.push('name');
  if (!Array.isArray(r.items)) return [...errs, 'items'];
  const seen = new Set();
  r.items.forEach((e, i) => {
    if (!e || typeof e.id !== 'string' || !e.id) { errs.push(`items[${i}].id`); return; }
    if (e.id.includes('/')) errs.push(`items[${i}].id has /`);
    if (seen.has(e.id)) errs.push(`items[${i}].id dup ${e.id}`);
    seen.add(e.id);
    const k = entryKind(e);
    if (e.skip != null && (!Array.isArray(e.skip) || e.skip.some((x) => typeof x !== 'string'))) errs.push(`items[${i}].skip`);
    if (k === 'item') {
      if (typeof e.name !== 'string') errs.push(`items[${i}].name`);
      if (!Number.isInteger(e.sec) || e.sec < 0) errs.push(`items[${i}].sec`);
    } else if (k === 'routine' && e.sec != null) {
      if (typeof e.sec !== 'object') errs.push(`items[${i}].sec`);
      else for (const v of Object.values(e.sec)) {
        if (!Number.isInteger(v) || v < 0) errs.push(`items[${i}].sec value`);
      }
    }
  });
  return errs;
}

/**
 * 全ルーティンを確かめ、使える物だけを返す。
 * 形が悪い・無い id を指す・循環（A の中に A。間に何段あっても）・弾かれた物を指す → 弾く。
 * @param {Record<string, any>} all id → ルーティン
 * @returns {{ ok: Map<string, any>, bad: Map<string, string> }}
 */
export function validateAll(all) {
  /** @type {Map<string, string>} */
  const bad = new Map();
  /** @type {Map<string, 'visiting'|'ok'|'bad'>} */
  const state = new Map();
  for (const [id, r] of Object.entries(all)) {
    const errs = checkRoutine(r);
    if (errs.length) { bad.set(id, errs.join(', ')); state.set(id, 'bad'); }
    else if (r.id !== id) { bad.set(id, 'id mismatch'); state.set(id, 'bad'); }
  }
  function visit(id, path) {
    const st = state.get(id);
    if (st === 'ok') return true;
    if (st === 'bad') return false;
    if (st === 'visiting') {
      for (const p of path.slice(path.indexOf(id))) {
        if (!bad.has(p)) bad.set(p, `cycle ${[...path.slice(path.indexOf(id)), id].join('>')}`);
      }
      return false;
    }
    if (!(id in all)) return false;
    state.set(id, 'visiting');
    let good = true;
    for (const e of all[id].items) {
      if (e.del || entryKind(e) !== 'routine') continue;
      if (!(e.routine in all)) { good = false; if (!bad.has(id)) bad.set(id, `missing ${e.routine}`); continue; }
      if (!visit(e.routine, [...path, id])) {
        good = false;
        if (!bad.has(id)) bad.set(id, `bad child ${e.routine}`);
      }
    }
    state.set(id, good && !bad.has(id) ? 'ok' : 'bad');
    return state.get(id) === 'ok';
  }
  for (const id of Object.keys(all)) visit(id, []);
  const ok = new Map();
  for (const id of Object.keys(all)) if (state.get(id) === 'ok') ok.set(id, all[id]);
  return { ok, bad };
}
