// @ts-check
// 「1つだけやる」で始めた流れ（st.one）は、25分くらいの切れ目＝休みの行に移った所で一度止まり、「もう1つ」「ここまで」を選ぶ（2027-01-02 本人）。
// 止めている印＝st.ask。記録は pause に by:'ask'（stops.js・tools/when.py は＋の窓と同じ扱い＝聞かない・経過に入れない）。
// もう1つ＝runner.js の resume、ここまで＝reopen.js の stop（「続きから」が残る・run_end に by:'ask'）。DOM・Date.now は使わない。

/** 休みの行か（自動の休憩・並べた休憩・ポモドーロの休み） */
export const isBreakRow = (s) => !!s && (!!s.rest || (!!s.pomo && s.pomo.phase !== 'work'));

/** 行に移った直後に呼ぶ：休みの行なら、その時刻で止めて聞く。後ろに行が無い最後の休みでは聞かない（もう1つが無い）。＋で置いた休みの続き（held）では、もう一度聞かない */
export function askAt(st, out, t) {
  const s = st.steps[st.idx];
  if (!st.one || st.done || s.held || !isBreakRow(s) || st.idx + 1 >= st.steps.length) return;
  st.ask = true;
  st.pausedAt = t;
  const ev = { t, k: 'pause', by: 'ask' };
  st.events.push(ev);
  out.push(ev);
}
