// @ts-check
// 部品：天気（SPEC §3-10・§6-3 の flow.step:weather）。朝の流れの1歩で、今日の最高気温と降水確率を読み上げる。
// 出典：Open-Meteo（キー不要・非商用は無料・CC BY 4.0。データを出す所の隣に出典のリンクが要る）
//   https://open-meteo.com/en/terms  https://open-meteo.com/en/licence
// その日に変わる数字は、決まった文の音声をつないで読む（「最高気温」「12」「度」…）。音声は make_voice.py が前もって作る。
// 取れていない（電波なし）時は、この1歩を黙って外す。
import { dayKey } from '../../core/plan.js';

/** 場所（非公開の data/place.json・公開のコードには書かない）→ 天気を取る住所 @param {{ lat: number, lon: number }} at */
export const urlOf = (at) => `https://api.open-meteo.com/v1/forecast?latitude=${at.lat}&longitude=${at.lon}`
  + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=2';
export const CREDIT = 'https://open-meteo.com/';
const FRESH_MS = 3 * 3600 * 1000;
const SEC = 8;

/** 読み上げる決まった文（make_voice.py の FIXED と同じ） */
export const WORDS = ['最高気温', '度', '降水確率', 'パーセント', 'マイナス'];
export const NUMS = [...Array.from({ length: 46 }, (_, i) => String(i)), '50', '60', '70', '80', '90', '100'];

/** 返事 → その日の { max, pop }（無ければ null） */
export function pickDay(data, day) {
  const d = data && data.daily;
  const i = d && Array.isArray(d.time) ? d.time.indexOf(day) : -1;
  if (i < 0) return null;
  const max = d.temperature_2m_max?.[i];
  const pop = d.precipitation_probability_max?.[i];
  if (typeof max !== 'number' || typeof pop !== 'number') return null;
  return { max: Math.round(max), pop: Math.min(100, Math.max(0, Math.round(pop / 10) * 10)) };
}

/** 返事 → その日の最低気温（℃・丸めない）。無ければ null。行の条件（cond.js の minTempBelow）が見る */
export function pickMin(data, day) {
  const d = data && data.daily;
  const i = d && Array.isArray(d.time) ? d.time.indexOf(day) : -1;
  const v = i >= 0 ? d.temperature_2m_min?.[i] : null;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** 読み上げの部品の並び。音声の無い数（46度以上など）は null */
export function sayParts(w) {
  const t = Math.abs(w.max);
  if (t > 45) return null;
  return ['最高気温', ...(w.max < 0 ? ['マイナス'] : []), String(t), '度', '降水確率', String(w.pop), 'パーセント'];
}

async function refresh(ctx, force = false) {
  const old = ctx.store.get('weather');
  if (!force && old && ctx.clock.now() - old.at < FRESH_MS) return;
  const at = await ctx.getJSON('data/place.json'); // 読めない時は投げる＝天気を取れない時と同じ（前に取った分があればそれ・無ければ1歩を外す）
  if (!Number.isFinite(at?.lat) || !Number.isFinite(at?.lon)) return;
  const data = await ctx.getJSON(urlOf(at));
  if (data && data.daily) { ctx.store.set('weather', { at: ctx.clock.now(), daily: data.daily }); ctx.bus?.emit('data'); }
}

export default {
  id: 'weather',
  start(ctx) { refresh(ctx).catch(() => {}); },
  prepare(ctx) { return refresh(ctx).catch(() => {}); },
  /** その日の事実：今日の最低気温（取れていなければ空） */
  facts(ctx) {
    const saved = ctx.store.get('weather');
    const min = saved ? pickMin(saved, dayKey(ctx.clock.now())) : null;
    return min === null ? {} : { minTemp: min };
  },
  /** 差し込み口 flow.step:weather：今日の値があれば読み上げの1歩に、無ければ外す */
  resolve(step, ctx) {
    const saved = ctx.store.get('weather');
    const w = saved ? pickDay(saved, dayKey(ctx.clock.now())) : null;
    const parts = w && sayParts(w);
    if (!parts) return null;
    const sec = Number.isInteger(step.args?.sec) ? step.args.sec : SEC;
    return { ...step, name: `${w.max}° ${w.pop}%`, say: parts.join(''), sayParts: parts, sec, planSec: sec,
      color: step.color === 'c1' ? 'c10' : step.color, kind: 'weather' };
  },
  /** run.item:weather：出典のリンク（CC BY 4.0 の決まり） */
  mount(slot, el) {
    el.innerHTML = `<a class="wx-credit" href="${CREDIT}" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a>`;
  },
  unmount(slot, el) { if (el) el.innerHTML = ''; },
};
