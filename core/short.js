// @ts-check
// 途中で短い版へ切り替える計算（runner.js から分けた・2027-01-01）
import { remainingMs } from './runner.js';
import { withChoices } from './select.js';
import { replan, strip } from './rest.js';

/**
 * 途中で短い版へ切り替える（§3-9・§6-4-4）。終わった分と今の項目はそのまま、残りを新しい列にする。
 * 今の項目が短い版にもあれば、その秒にそろえる。記録に short を残す。
 */
export function switchSteps(st, steps, now) {
  if (st.done) return [];
  strip(st);
  steps = withChoices(steps);
  const to = new Map(steps.map((s) => [s.addr, s]));
  const curStep = st.steps[st.idx];
  const same = steps.find((s) => s.addr === curStep.addr);
  const rest = st.steps.slice(st.idx + 1).flatMap((s) => (s.live || s.held ? [s] : to.get(s.addr) || [])); // 途中で足した行（core/live.js）と、続きが残っている行（core/add_row.js）は残す
  const oldPlan = curStep.sec + st.steps.slice(st.idx + 1).reduce((a, s) => a + s.sec, 0);
  const head = st.steps.slice(0, st.idx + 1);
  if (same) head[st.idx] = { ...curStep, sec: same.sec, planSec: same.planSec,
    ...(curStep.held ? { sec: Math.max(0, same.sec - curStep.held.ms / 1000), held: { ms: curStep.held.ms, sec: same.sec } } : {}) };
  st.steps = [...head, ...rest];
  st.undo = []; // 列が変わったので、選び直しは切り替えの後から
  const newPlan = st.steps[st.idx].sec + rest.reduce((a, s) => a + s.sec, 0);
  st.plannedEnd += (newPlan - oldPlan) * 1000;
  st.short = true;
  const left = remainingMs(st, now);
  st.fired = st.fired.filter((m) => m * 1000 >= left);
  const ev = { t: now, k: 'short', plan: newPlan, n: st.steps.length };
  st.events.push(ev);
  replan(st, now);
  return [ev];
}
