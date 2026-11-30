// @ts-check
// 部品：明日の予告（SPEC §3-10・§6-3 の flow.step:tomorrow）。流れの最後に差す1歩。
// 「明日は木曜」＋その日の印の決まった文（「筋トレあり」）を続けて読み上げる。音声は tools/make_voice.py が作る。
// カレンダーの予定を読む部分は版3（本人決定）。
import { WD_JA, addDays, weekday } from '../../core/plan.js';

/** 印 → 読み上げる決まった文（make_voice.py の FIXED と同じ） */
export const TAG_SAY = { train: '筋トレあり' };
export const dayWord = (wd) => `明日は${WD_JA[wd]}曜`;
const SEC = 6;

/**
 * 明日の予告の文
 * @param {string} today 論理の今日 'YYYY-MM-DD'
 * @param {(key: string) => { tags: Set<string> }} planOf
 */
export function tomorrowParts(today, planOf) {
  const key = addDays(today, 1);
  const parts = [dayWord(weekday(key))];
  const tags = planOf(key).tags;
  for (const [tag, say] of Object.entries(TAG_SAY)) if (tags.has(tag)) parts.push(say);
  return parts;
}

export default {
  id: 'tomorrow',
  /** 差し込み口 flow.step:tomorrow：列の1歩を、その日の文と秒に置き換える */
  resolve(step, ctx) {
    const parts = tomorrowParts(ctx.today(), ctx.planOf);
    const sec = Number.isInteger(step.args?.sec) ? step.args.sec : SEC;
    return { ...step, name: parts.join('、'), say: parts.join('、'), sayParts: parts, sec, planSec: sec, color: step.color || 'c1' };
  },
};
