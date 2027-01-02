// @ts-check
// 途中でやめた流れを、やめた行から続ける（2027-01-01 本人「中断したらそこから再開できるようにしてほしい」）。DOM・Date.now は使わない。
// 同じ回（run）の続きにする：記録に k:'reopen' を1件足し、やめた行は残りの秒から（行を置いて戻る時＝add_row.js の held と同じ形）。
// やめていた間（run_end → reopen）は、行の秒にも止めていた時間にも入れない。かかった時間からは rest.js の restMs が引く。
// 記録を読む側は select.js の liveEvents が1回分に直す（やめた行の how:'quit' → 'hold'・途中の run_end → 'run_break'）。
import { beginItem, elapsedMs, remainingMs, quit } from './runner.js';
import { logicalDay } from './plan.js';
import { replan } from './rest.js';

/** やめる。続きのために、やめた時の今の行の残りを控える */
export function stop(st, now) {
  const s = st.steps[st.idx];
  if (!st.done) st.cut = { t: now, ms: elapsedMs(st, now) + (s.held?.ms || 0), sec: s.held?.sec ?? s.sec, left: remainingMs(st, now) / 1000 };
  return quit(st, now);
}

/** 続きから始められるか：途中でやめた・今日（朝4時で替わる）の分・1行は進んだか10秒は動いた */
export function canReopen(st, now) {
  if (!st || !st.done || st.solo || !st.cut || !Array.isArray(st.steps) || !st.steps[st.idx]) return false;
  const end = [...st.events].reverse().find((e) => e.k === 'run_end');
  if (end?.how !== 'quit' || logicalDay(st.cut.t) !== logicalDay(now)) return false;
  return !st.steps[st.idx].prep && (st.cut.ms >= 10_000 || st.events.some((e) => e.k === 'item_end' && e.how !== 'quit'));
}

/** 続きの残り（ミリ秒） */
export const leftOf = (st) => st.steps.slice(st.idx + 1).reduce((a, s) => a + s.sec * 1000, st.cut.left * 1000);

/** 続きから始める（止めずに動き出す） */
export function reopen(st, now) {
  if (!canReopen(st, now)) return [];
  const s = st.steps[st.idx];
  const { cut } = st;
  const ev = { t: now, k: 'reopen', item: s.addr, away: Math.round((now - cut.t) / 1000) };
  const out = [ev];
  st.events.push(ev);
  delete st.cut;
  delete st.sheet;
  st.done = false;
  st.pausedAt = null;
  st.lastBeat = now;
  st.plannedEnd += now - cut.t; // やめていた間は遅れにしない
  if (s.rest) { // 休憩の途中：残りから（入れ直しで外さない）
    s.did = false;
    s.fixed = true;
    st.plannedEnd += cut.left * 1000; // やめた時に引いた分
    s.sec = cut.left;
  } else if (!s.choice) {
    s.held = { ms: cut.ms, sec: cut.sec };
    s.sec = cut.left;
  }
  beginItem(st, out, now);
  replan(st, now);
  return out;
}
