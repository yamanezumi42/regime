// @ts-check
// 行の条件（"if"）：その日の事実（天気など）に合う日だけ、その行を出す。データの形は足すだけ。
// 例 { "if": { "minTempBelow": 10 } }＝今日の最低気温が10℃未満の日だけ出す（2026-12-01 本人決定）。
// 事実が取れなかった日（電波なし・天気の部品が切）は IF_UNKNOWN_SHOW に従う（仮＝出す）。知らない条件の名前は無視する（出す）。

/** 取れなかった日に出すか（仮・本人に確認中） */
export const IF_UNKNOWN_SHOW = true;

/** 条件の名前 → (値, 事実) → true / false / null（事実が無い） */
const RULES = {
  minTempBelow: (v, f) => (num(v) && num(f.minTemp) ? f.minTemp < v : null),
  minTempAtLeast: (v, f) => (num(v) && num(f.minTemp) ? f.minTemp >= v : null),
};
const num = (x) => typeof x === 'number' && Number.isFinite(x);

/** 使える条件の名前 */
export const COND_NAMES = Object.keys(RULES);

/**
 * @param {any} cond 行の "if"
 * @param {{ minTemp?: number }} facts その日の事実
 * @param {boolean} [unknownShow]
 */
export function ifMatch(cond, facts, unknownShow = IF_UNKNOWN_SHOW) {
  if (!cond || typeof cond !== 'object') return true;
  for (const [k, v] of Object.entries(cond)) {
    const rule = RULES[k];
    if (!rule) continue;
    const ok = rule(v, facts || {});
    if (ok === null) { if (!unknownShow) return false; continue; }
    if (!ok) return false;
  }
  return true;
}
