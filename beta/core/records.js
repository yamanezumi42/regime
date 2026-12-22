// @ts-check
// 記録のタブの計算（2026-12-22 本人）。データ＝非公開 regime-records の summary/daily.json（PC の tools/daily_sum.py が書く）。
// 形＝{ schema: 1, days: { "YYYY-MM-DD": { study: 分, protein: g, kcal, med: bool, train: bool } } }（足すだけ）。
// 日付は朝4時で替わる日（アプリの today）。DOM・Date.now を使わない（Node でテストする）。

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
    out[k] = { study: num(r.study) ?? 0, protein: num(r.protein), kcal: num(r.kcal), med: r.med === true, train: r.train === true };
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

/** 筋トレの連続：日曜〜土曜の週に2回以上の週が続いた数（今の週は数えない） */
export function trainRun(days, today) {
  let sun = addDays(today, -weekday(today));
  let n = 0;
  for (let w = 0; w < 520; w++) {
    sun = addDays(sun, -7);
    let c = 0;
    for (let i = 0; i < 7; i++) if (days[addDays(sun, i)]?.train) c++;
    if (c < 2) break;
    n++;
  }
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
  return {
    studyRun: studyRun(days, today),
    studyMin: Math.round(ks.reduce((a, k) => a + (days[k].study || 0), 0)),
    trainRun: trainRun(days, today),
    trainN: ks.filter((k) => days[k].train).length,
    proteinOk: done.filter((r) => typeof r.protein === 'number' && r.protein >= GOAL_P).length,
    kcalAvg: kAvg,
    kcalDiff: kAvg == null ? null : kAvg - GOAL_K,
  };
}

/** 月のカレンダーのマス（日曜始まり）。null＝前の空き */
export function monthCells(y, m, days, today, sel) {
  const lead = weekday(dkey(y, m, 1));
  const out = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysIn(y, m); d++) {
    const k = dkey(y, m, d);
    const r = days[k];
    out.push({ key: k, d, future: k > today, level: k > today ? 0 : level(r?.study), today: k === today, sel: k === sel });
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

/** 押した日の欄。今日のたんぱく質・kcal は途中なので色を付けない（up＝目標以上・down＝未満） */
export function dayDetail(days, k, today) {
  const r = days[k] || { study: 0, protein: null, kcal: null, med: false, train: false };
  const now = k === today;
  const tone = (v, goal) => (now || v == null ? '' : v >= goal ? 'up' : 'down');
  return { ...r, study: Math.round(r.study || 0), pTone: tone(r.protein, GOAL_P), kTone: tone(r.kcal, GOAL_K) };
}
