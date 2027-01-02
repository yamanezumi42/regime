// @ts-check
// 時計の差し替え口。core は Date.now を直接使わず、この形の物を受け取る。
/** @typedef {{ now: () => number }} Clock */

/** 本物の時計。呼ぶ側（main.js）が Date.now を渡す。 */
export function systemClock(nowFn) {
  return { now: () => nowFn() };
}

/** テスト用の早回しの時計。 */
export function fakeClock(start = 0) {
  let t = start;
  return {
    now: () => t,
    advance(ms) { t += ms; return t; },
    set(ms) { t = ms; },
  };
}
