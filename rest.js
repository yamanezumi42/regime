// @ts-check
// 休憩をアプリにつなぐ係（計算は core/rest.js・2027-01-01）。入/切＝flags.js の rest（大元）と設定の「休憩」（settings.rest・初めは入）。
import { carryOf, place, restAfter, restStep } from './core/rest.js';
import { withChoices } from './core/select.js';
import { runId } from './screens/fmt.js';

/** @param {any} app */
export function makeRester(app) {
  const on = () => app.flags.rest !== false && app.settings.rest !== false;
  const carry = () => carryOf(app.history.runs(), app.clock.now());
  return {
    on,
    /** 流れを始める時に渡す物（切の時は undefined＝休憩を入れない）。pin＝始める前に動かした先 */
    opts: (pin = null) => (on() ? { carry: carry(), pin } : undefined),
    /** 始める前：選ぶ行も入れた列と、休憩の入る所 */
    plan(steps, flow, pin = null) {
      const list = withChoices(steps);
      return { list, spots: on() ? place(list, flow, { ms: carry().ms, pin }) : [] };
    },
    /** 休憩の合計（秒）。終わる時刻に足す */
    sec(steps, flow) { return this.plan(steps, flow).spots.reduce((a, p) => a + p.sec, 0); },
    /** 流れが終わった後に出す休憩（秒・出さない時は0）。st＝終わった実行 */
    after: (st) => (on() && st ? restAfter(st.steps, st.flow, carry().ms) : 0),
    /** 終わった後の休憩を始める（流れとは別の回。結果の画面の中身には触らない） */
    async solo(sec) {
      app.audio.unlock();
      const step = restStep(sec, 'end');
      await app.ready([step]);
      app.session.begin([step], '_rest', runId(app.clock.now()), { solo: true, prep: 0 });
      app.go('run');
    },
  };
}
