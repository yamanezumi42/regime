// @ts-check
// 記録の直しと削除（2026-12-01 本人の決定）。元の出来事は消さず、印の出来事 k: 'fix' をその流れに足すだけ。
// 印＝{ t, k: 'fix', del, start, sec, at, by, seq }。1つの印が「その記録の今の姿」を丸ごと持つ。
// 1つの記録に印がいくつあっても、勝つのは merge.js の決まり（cmpStamp）で後から入れた1つ＝どの端末でも同じ答え。
// start＝直した始めた時刻（ISO）・sec＝直したかかった時間（秒）。null は「直していない」。
import { cmpStamp } from './merge.js';

/** その記録の今の直し（無ければ null） */
export function fixOf(r) {
  let w = null;
  for (const e of r.events || []) if (e.k === 'fix' && (!w || cmpStamp(e, w) > 0)) w = e;
  if (!w) return null;
  return { del: w.del === true, start: w.start ?? null, sec: w.sec ?? null };
}

/**
 * 新しい印を作る。今の姿に change を重ねる（del だけ変えれば、直した時刻と時間は残る）
 * @param {any} r @param {{ del?: boolean, start?: string|null, sec?: number|null }} change
 * @param {{ at: string, by: string, seq: number }} stamp @param {number} t
 */
export function makeFix(r, change, stamp, t) {
  const cur = fixOf(r) || { del: false, start: null, sec: null };
  return { t, k: 'fix', ...cur, ...change, at: stamp.at, by: stamp.by, seq: stamp.seq };
}

/** 削除した記録を外す（予定の繰り越しにも使う） */
export function liveRuns(runs) {
  return runs.filter((r) => !fixOf(r)?.del);
}

/** 集計に使う記録：削除した記録と「集計に入れない」流れを外す */
export function countedRuns(runs, off = []) {
  const skip = new Set(off);
  return liveRuns(runs).filter((r) => !skip.has(r.flow));
}
