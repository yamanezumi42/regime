// @ts-check
// 部品：明日の予告（SPEC §3-10・§6-3 の flow.step:tomorrow）。流れの最後に差す1歩。
// 「明日は木曜」＋その日の印の決まった文（「筋トレあり」）を続けて読み上げる。音声は tools/make_voice.py が作る。
// 2026-12-02 本人：続けて明日の Google の予定（写し calendar/events.json）を読む。予定の名前は日ごとに変わるので
// 頭に TTS を付け、端末の読み上げ（ports/audio.js の speechSynthesis）で読む。時刻のある物は「15時30分、名前」。
import { WD_JA, addDays, weekday } from '../../core/plan.js';
import { eventsByDay } from '../../core/cal.js';
import { TTS } from '../../core/cues.js';
import { makeGcal } from '../../ports/gcal.js';

/** 印 → 読み上げる決まった文（make_voice.py の FIXED と同じ） */
export const TAG_SAY = { train: '筋トレあり' };
export const dayWord = (wd) => `明日は${WD_JA[wd]}曜`;
const SEC = 6;
const EV_MAX = 5;

/** 予定1件の読み上げの文。時刻のある物は時刻と名前、無い物は名前だけ */
export function eventSay(e) {
  const title = String(e.title || '').trim();
  if (!title) return '';
  if (e.allDay || !/^\d{2}:\d{2}$/.test(e.time || '')) return title;
  const [h, m] = e.time.split(':').map(Number);
  return `${h}時${m ? `${m}分` : ''}、${title}`;
}

/** 読み上げの長さの見込み（秒）。端末の読み上げは長さが分からないので字数から */
export const ttsSec = (text) => 0.4 + [...text].length * 0.17;

/**
 * 明日の予告の文
 * @param {string} today 論理の今日 'YYYY-MM-DD'
 * @param {(key: string) => { tags: Set<string> }} planOf
 * @param {any[]} [items] Google の予定の写し（calendar/events.json の items）
 */
export function tomorrowParts(today, planOf, items = []) {
  const key = addDays(today, 1);
  const parts = [dayWord(weekday(key))];
  const tags = planOf(key).tags;
  for (const [tag, say] of Object.entries(TAG_SAY)) if (tags.has(tag)) parts.push(say);
  const evs = (eventsByDay(items).get(key) || []).map(eventSay).filter(Boolean);
  for (const t of evs.slice(0, EV_MAX)) parts.push(TTS + t);
  return parts;
}

const gcalOf = (ctx) => makeGcal({ remote: ctx.remote, store: ctx.store });

export default {
  id: 'tomorrow',
  /** 流れを始める前に写しを読み直す（電波が無ければ端末の写しのまま） */
  prepare(ctx) { return ctx.remote ? gcalOf(ctx).pull().catch(() => false) : false; },
  /** 差し込み口 flow.step:tomorrow：列の1歩を、その日の文と秒に置き換える */
  resolve(step, ctx) {
    let items = [];
    try { items = gcalOf({ store: ctx.store }).items(); } catch { /* 写しが無い */ }
    const parts = tomorrowParts(ctx.today(), ctx.planOf, items);
    const shown = parts.map((p) => (p.startsWith(TTS) ? p.slice(TTS.length) : p));
    const extra = parts.filter((p) => p.startsWith(TTS)).reduce((a, p) => a + ttsSec(p.slice(TTS.length)), 0);
    const sec = (Number.isInteger(step.args?.sec) ? step.args.sec : SEC) + Math.ceil(extra);
    return { ...step, name: shown.join('、'), say: shown.join('、'), sayParts: parts, sec, planSec: sec, color: step.color || 'c1' };
  },
};
