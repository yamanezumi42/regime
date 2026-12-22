// @ts-check
// 記録のタブの計算（2026-12-22 本人）。データ＝非公開 regime-records の summary/daily.json（PC の tools/daily_sum.py が書く）。
// 形＝{ schema: 1, days: { "YYYY-MM-DD": { study: 分, protein: g, kcal, med: bool, train: bool } } }（足すだけ）。
// 日付は朝4時で替わる日（アプリの today）。DOM・Date.now を使わない（Node でテストする）。
// 朝の準備（2026-12-23 本人）：部品 am_wake の m04「薬を飲む」を済ませた日は、daily.json がまだ無くても端末の記録から薬の印を出す（withRoutine）。
import { liveRuns } from './fix.js';
import { liveEvents } from './select.js';
import { logicalDay } from './plan.js';

export const DAILY_PATH = 'summary/daily.json';
export const STUDY_LINE = 25; // この分以上で「勉強した日」
export const GOAL_P = 96; // たんぱく質の目標（g）
export const GOAL_K = 2050; // kcal の基準
/** 勉強の分の段の境目（0・1〜24・25〜59・60〜119・120〜179・180+） */
export const LEVELS = [1, 25, 60, 120, 180];

const pad = (n) => String(n).padStart(2, '0');
export const dkey = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const parse = (k) => k.split('-').map(Number);
/** 日付の足し引き（暦だけ・時刻を持たない） */
export function addDays(k, n) {
  const [y, m, d] = parse(k);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return dkey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
/** 曜日（0＝日曜） */
export const weekday = (k) => { const [y, m, d] = parse(k); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 勉強の分 → 段 0〜5 */
export function level(min) {
  const v = Number(min) || 0;
  let l = 0;
  for (const b of LEVELS) if (v >= b) l++;
  return l;
}

/** 置き場の中身を確かめて days だけ返す（形の悪い日は外す） */
export function cleanDays(doc) {
  const out = {};
  const days = doc && typeof doc === 'object' && doc.days && typeof doc.days === 'object' ? doc.days : {};
  for (const [k, r] of Object.entries(days)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !r || typeof r !== 'object') continue;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    out[k] = { study: num(r.study) ?? 0, protein: num(r.protein), kcal: num(r.kcal), med: r.med === true, train: r.train === true, ...(r.medHand === true ? { medHand: true } : {}) };
  }
  return out;
}

/** 部品と行 → 済ませたら数える物（tools/daily_sum.py の ROUTINE_DID と同じ） */
export const ROUTINE_DID = { 'am_wake/m04': 'med', 'am_wake/m06': 'veg' };

/**
 * 端末の記録 → 日付（朝4時で替わる）ごとの { med, veg }。どのルーティンから流れても、部品の行を済み・次へで終えた日だけ。
 * 削除した記録・選び直しで取り消した分は外す（daily_sum.py・when.py と同じ数え方）
 * @param {any[]} runs @returns {Record<string, { med?: true, veg?: true }>}
 */
export function routineDid(runs) {
  const out = {};
  for (const r of liveRuns(runs || [])) {
    const ev = liveEvents(r.events || []);
    const rt = new Map(ev.filter((e) => e.k === 'item_start').map((e) => [e.item, e.routine]));
    for (const e of ev) {
      if (e.k !== 'item_end' || (e.how !== 'done' && e.how !== 'next')) continue;
      const what = ROUTINE_DID[`${rt.get(e.item)}/${String(e.item || '').split('/').pop()}`];
      const ms = typeof e.t === 'number' ? e.t : Date.parse(e.t);
      if (!what || !Number.isFinite(ms)) continue;
      (out[logicalDay(ms)] ||= {})[what] = true;
    }
  }
  return out;
}

/**
 * 置き場の中身に端末の記録の薬の印を重ねる（今日のように daily.json がまだ無い日のため）。true にするだけ・手の印（medHand）の日は変えない。
 * 野菜ジュースのたんぱく質・kcal は足さない（今日は途中・食事の CSV と二重になる。PC の daily_sum.py が足す）
 * @param {Record<string, any>} days @param {Record<string, { med?: true }>} did @param {string} today
 */
export function withRoutine(days, did, today) {
  const out = { ...days };
  for (const [k, x] of Object.entries(did || {})) {
    if (!x.med || k > today) continue;
    const r = out[k] || { study: 0, protein: null, kcal: null, med: false, train: false };
    if (!r.med && !r.medHand) out[k] = { ...r, med: true };
  }
  return out;
}

/** 勉強の連続：25分以上の日が続いた日数。今日がまだ25分未満なら昨日から数える */
export function studyRun(days, today) {
  const ok = (k) => (days[k]?.study || 0) >= STUDY_LINE;
  let k = ok(today) ? today : addDays(today, -1);
  let n = 0;
  while (ok(k)) { n++; k = addDays(k, -1); }
  return n;
}

/** 筋トレの連続：月曜〜日曜の週に2回以上の週が続いた数（今の週は数えない・2026-12-22 本人「筋トレの週の期を月から日にしてほしいね」） */
export function trainRun(days, today) {
  let mon = addDays(today, -((weekday(today) + 6) % 7));
  let n = 0;
  for (let w = 0; w < 520; w++) {
    mon = addDays(mon, -7);
    let c = 0;
    for (let i = 0; i < 7; i++) if (days[addDays(mon, i)]?.train) c++;
    if (c < 2) break;
    n++;
  }
  return n;
}

/** Protein の連続：96g 以上の日が昨日から続いた日数（今日は途中なので数えない・記録の無い日で切れる） */
export function proteinRun(days, today) {
  let k = addDays(today, -1);
  let n = 0;
  while ((days[k]?.protein ?? 0) >= GOAL_P) { n++; k = addDays(k, -1); }
  return n;
}

/**
 * 4行の集計。span＝'month'（ym の月）か 'all'。今日（途中）はたんぱく質・kcal に入れない
 * @param {Record<string, any>} days @param {string} today @param {'month'|'all'} span @param {[number, number]} ym
 */
export function summary(days, today, span, ym) {
  const pre = dkey(ym[0], ym[1], 1).slice(0, 8);
  const ks = Object.keys(days).filter((k) => k <= today && (span === 'all' || k.startsWith(pre)));
  const done = ks.filter((k) => k !== today).map((k) => days[k]);
  const ate = done.filter((r) => typeof r.kcal === 'number' && r.kcal > 0);
  const kAvg = ate.length ? Math.round(ate.reduce((a, r) => a + r.kcal, 0) / ate.length) : null;
  const pr = done.filter((r) => typeof r.protein === 'number' && r.protein > 0);
  const pAvg = pr.length ? Math.round(pr.reduce((a, r) => a + r.protein, 0) / pr.length) : null;
  return {
    studyRun: studyRun(days, today),
    studyMin: Math.round(ks.reduce((a, k) => a + (days[k].study || 0), 0)),
    trainRun: trainRun(days, today),
    trainN: ks.filter((k) => days[k].train).length,
    proteinRun: proteinRun(days, today),
    proteinAvg: pAvg,
    proteinShort: pAvg == null || pAvg >= GOAL_P ? null : GOAL_P - pAvg, // 平均が目標に何g足りないか（足りていれば null＝出さない）
    kcalAvg: kAvg,
    kcalDiff: kAvg == null ? null : kAvg - GOAL_K,
  };
}

/** 月のカレンダーのマス（月曜始まり・2026-12-22 本人「カレンダーは月曜始まりにしてほしいかな」）。null＝前の空き */
export function monthCells(y, m, days, today, sel) {
  const lead = (weekday(dkey(y, m, 1)) + 6) % 7;
  const out = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysIn(y, m); d++) {
    const k = dkey(y, m, d);
    const r = days[k];
    out.push({ key: k, d, future: k > today, level: k > today ? 0 : level(r?.study), train: k <= today && r?.train === true, today: k === today, sel: k === sel });
  }
  return out;
}

/** 前・次の月へ動けるか（データの最初の月〜今日の月） */
export function monthBounds(days, today) {
  const ks = Object.keys(days).filter((k) => k <= today).sort();
  const first = ks[0] || today;
  const ym = (k) => { const [y, m] = parse(k); return [y, m]; };
  return { min: ym(first), max: ym(today) };
}

export const shiftMonth = ([y, m], n) => { const t = y * 12 + (m - 1) + n; return [Math.floor(t / 12), (t % 12) + 1]; };
export const cmpYm = (a, b) => (a[0] - b[0]) * 12 + (a[1] - b[1]);

/** kcal の色（ok＝青・ng＝赤）：目標を超えたら赤（2026-12-22 本人「総キロカロリーは、超えてたら赤じゃないかな。ダメなんだから」） */
export const kcalTone = (v) => (v == null ? '' : v > GOAL_K ? 'ng' : 'ok');

/** 押した日の欄。今日のたんぱく質・kcal は途中なので色を付けない（たんぱく質＝目標以上で ok（青）・未満で ng（赤）／kcal＝kcalTone） */
export function dayDetail(days, k, today) {
  const r = days[k] || { study: 0, protein: null, kcal: null, med: false, train: false };
  const now = k === today;
  const pTone = now || r.protein == null ? '' : r.protein >= GOAL_P ? 'ok' : 'ng';
  return { ...r, study: Math.round(r.study || 0), pTone, kTone: now ? '' : kcalTone(r.kcal) };
}
