// @ts-check
// 部品：Google カレンダーに書く（SPEC §3-16・§6-11 乙。2026-12-02 本人「やっちゃって」で初めから入）。
// 1) 予定表の日の中に、「リジーム」カレンダーへ予定を足す欄と消すボタンを出す（画面は screens/plan/plan_day.js）。
// 2) リジームの予定（予定表のマスに出す印＝schedule.json の cal。ずらし・繰り越し・外しを当てた結果）を、
//    今日から30日分、「リジーム」カレンダーへ終日の予定として書く。名前は印の名前。リジームが書いた物（id が rg-）だけを
//    足す・直す・消す。Google 側で作った予定は触らない。Google 側で消した・直した物は戻さない（core/cal.js の planDiff）。
// 書く先は非公開の置き場 calendar/events.json（ports/gcal.js）。Google への反映は gcal_sync（tools/gcal_sync）。
import { calTags, planEvents, planDiff } from '../../core/cal.js';
import { tagName } from '../../screens/fmt.js';

const WAIT = 1500;

/** 今の予定と写しを比べて、変わった分だけ書く。書いた件数 */
export function syncPlan(ctx) {
  const g = ctx.gcal();
  const nameOf = (t) => tagName({ schedule: ctx.schedule }, t);
  const today = ctx.today();
  const want = planEvents(today, ctx.planOf, calTags(ctx.schedule), nameOf);
  const diff = planDiff(g.items(), want, today, ctx.stamp);
  if (diff.length) g.putAll(diff);
  return diff.length;
}

let timer = 0;
let offs = [];

export default {
  id: 'gcal',
  mount() {},
  /** 起動の時に1回・予定が変わった（ずらし・記録）後に少し待って1回 */
  start(ctx) {
    offs.forEach((f) => f());
    const later = () => { clearTimeout(timer); timer = /** @type {any} */ (setTimeout(() => { try { syncPlan(ctx); } catch { /* 次の時に */ } }, WAIT)); };
    offs = [ctx.bus.on('data', later), ctx.bus.on('outbox', later)];
    ctx.gcal().pull().catch(() => {}).finally(later);
  },
};
