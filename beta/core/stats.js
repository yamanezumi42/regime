// @ts-check
// 集計（SPEC §3-12・§5-6）。記録（出来事の列）から毎回計算する。結果は保存しない。
// runs＝[{ run, flow, events: [{ t(ms), k, … }] }]。削除と「集計に入れない」は呼ぶ側で外す（core/fix.js の countedRuns）
import { logicalDay, addDays } from './plan.js';
import { fixOf } from './fix.js';

/** 流れ1回の要約。直し（core/fix.js）があれば、始めた時刻とかかった時間はその値 */
export function runInfo(r) {
  const s = r.events.find((e) => e.k === 'run_start');
  const e = [...r.events].reverse().find((x) => x.k === 'run_end');
  const f = fixOf(r);
  const fs = f && f.start != null ? Date.parse(f.start) : NaN;
  const t = Number.isFinite(fs) ? fs : s ? s.t : null;
  const sec = f && f.sec != null ? f.sec : s && e ? Math.round((e.t - s.t) / 1000) : null;
  return {
    run: r.run, flow: r.flow, day: t != null ? logicalDay(t) : null, t, sec,
    plan: s ? s.plan : 0, how: e ? e.how : null,
    del: !!f?.del, edited: !!f && (f.start != null || f.sec != null),
  };
}

/** 記録の一覧の1行：何番目まで進んだか（reached）と全部の数（count。古い記録は null） */
export function runRow(r) {
  const i = runInfo(r);
  const reached = new Set(r.events.filter((e) => e.k === 'item_start').map((e) => e.item)).size;
  let count = null;
  for (const e of r.events) if ((e.k === 'run_start' || e.k === 'short') && Number.isInteger(e.n)) count = e.n;
  return { ...i, reached, count };
}

/** 流れ1つの記録の一覧（新しい順・削除した物も印つきで入れる） */
export function runList(runs, flow) {
  return runs.filter((r) => r.flow === flow).map(runRow).filter((x) => x.t != null).sort((a, b) => b.t - a.t);
}

/** 日ごとのやった（流れを最後まで done で終えた）／やらなかった。新しい日が先頭 */
export function daysDone(runs, today, n = 28) {
  const did = new Map();
  for (const r of runs) {
    const i = runInfo(r);
    if (!i.day) continue;
    if (i.how === 'done') did.set(i.day, (did.get(i.day) || 0) + 1);
    else if (!did.has(i.day)) did.set(i.day, 0);
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    const day = addDays(today, -k);
    out.push({ day, done: (did.get(day) || 0) > 0, started: did.has(day) });
  }
  return out;
}

/** 続いた日数：今日（まだなら昨日）からさかのぼって、やった日が続いている数 */
export function streak(runs, today) {
  const days = daysDone(runs, today, 3660);
  let i = days[0] && days[0].done ? 0 : 1;
  let n = 0;
  while (i < days.length && days[i].done) { n += 1; i += 1; }
  return n;
}

/** 項目ごと（住所ごと）：回数・平均の秒・予定の秒・飛ばした回数・遅れた回数 */
export function itemStats(runs) {
  const m = new Map();
  for (const r of runs) {
    const plan = new Map();
    for (const e of r.events) {
      if (e.k === 'item_start') plan.set(e.item, e.planSec);
      if (e.k !== 'item_end') continue;
      let x = m.get(e.item);
      if (!x) { x = { addr: e.item, n: 0, sum: 0, plan: 0, skip: 0, late: 0 }; m.set(e.item, x); }
      const p = plan.get(e.item) ?? x.plan;
      x.plan = p;
      if (e.how === 'skip') { x.skip += 1; continue; }
      if (e.how === 'quit') continue;
      x.n += 1;
      x.sum += e.sec;
      if (e.sec > p + 0.5) x.late += 1;
    }
  }
  return [...m.values()].map((x) => ({ ...x, avg: x.n ? Math.round(x.sum / x.n) : null }));
}

/** 流れごと：回数・最後まで終えた回数・平均の秒・合計の秒 */
export function flowStats(runs) {
  const m = new Map();
  for (const r of runs) {
    const i = runInfo(r);
    let x = m.get(i.flow);
    if (!x) { x = { flow: i.flow, n: 0, done: 0, total: 0, timed: 0 }; m.set(i.flow, x); }
    x.n += 1;
    if (i.how === 'done') x.done += 1;
    if (i.sec != null) { x.total += i.sec; x.timed += 1; }
  }
  return [...m.values()].map((x) => ({ ...x, avg: x.timed ? Math.round(x.total / x.timed) : null }));
}
