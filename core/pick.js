// @ts-check
// ホームの一番上に出す「次の1つ」の選び方（2027-01-01 本人「一番助けてほしいのは始める前」）。DOM・Date.now は使わない。
// 順＝その日だけの流れ（今日の分・まだ終えていない）→ 時間帯に合うホームの流れ（朝／夜・ふだん始める時刻）→ ほか。
// やりかけ（実行中のまま）の流れは画面の側（screens/home/one.js）が先に見る。今日もう終えた流れは出さない。
import { logicalDay, weekday, DAY_START_H } from './plan.js';

const DAY_MIN = 24 * 60;
/** 朝＝一日の区切り（4時）から11時まで */
const AM_END = (11 - DAY_START_H) * 60;
/** 夜＝寝る時刻の5時間半前から（0:00 なら 18:30） */
const PM_BEFORE = 330;
/** ふだん始める時刻（記録の真ん中の値）から前後この分までは「時間帯に合う」 */
const NEAR = 120;
/** ふだんの時刻を出すのに要る回数・さかのぼる日数 */
const MIN_RUNS = 2;
const BACK_DAYS = 60;

/** 仕事へ行く部品。入っている流れは休みの日に出さない */
const WORK = 'commute';
/** その日だけの流れに入っていたら「朝の分」とみなす部品 */
const MORNING = ['am_wake', 'am_prep'];

/** 知らせるだけの行（天気・明日の予告）・Prepare・選ぶ行・休憩を除いた、本当の行か */
export const isReal = (s) => !!s && !s.prep && !s.choice && !s.rest && s.kind !== 'weather' && s.part !== 'weather' && s.part !== 'tomorrow';

/** 最初の本当の行（無ければ null） */
export const firstReal = (steps) => (steps || []).find(isReal) || null;

/** 一日の区切り（4時）からの分 */
export function dayMin(ms) {
  const d = new Date(ms);
  return (d.getHours() * 60 + d.getMinutes() - DAY_START_H * 60 + DAY_MIN) % DAY_MIN;
}

/** 休みの日（土・日）か。祝日は見ない */
export const isOff = (ms) => [0, 6].includes(weekday(logicalDay(ms)));

/** 流れの時間帯：天気で始まる＝朝・明日の予告で終わる＝夜・どちらでもない＝'' */
export function bandOf(r) {
  const has = (k, v) => (r.items || []).some((e) => !e.del && v.includes(e[k]));
  if (has('part', ['weather']) || has('routine', MORNING)) return 'am';
  return has('part', ['tomorrow']) ? 'pm' : '';
}

/** 今がその時間帯か（-1＝もう過ぎた・0＝今・1＝これから） */
function bandNow(band, min, bedtime) {
  if (band === 'am') return min < AM_END ? 0 : -1;
  const m = String(bedtime || '').match(/^(\d{1,2}):(\d{2})$/) || ['', '0', '00'];
  const bed = (Number(m[1]) * 60 + Number(m[2]) - DAY_START_H * 60 + DAY_MIN) % DAY_MIN;
  return min >= bed - PM_BEFORE ? 0 : 1;
}

const startOf = (r) => r.events.find((e) => e.k === 'run_start');

/** その流れの、同じ種類の日（平日／休み）の始まりの分の一覧 */
function startsOf(runs, id, now) {
  const off = isOff(now);
  return runs.filter((r) => r.flow === id).map(startOf)
    .filter((e) => e && e.t < now && now - e.t < BACK_DAYS * DAY_MIN * 60_000 && isOff(e.t) === off)
    .map((e) => dayMin(e.t)).sort((a, b) => a - b);
}

/** 今日、最後まで終えた流れの id */
export function doneToday(runs, now) {
  const today = logicalDay(now);
  return new Set(runs.filter((r) => {
    const s = startOf(r);
    return s && logicalDay(s.t) === today && r.events.some((e) => e.k === 'run_end' && e.how === 'done');
  }).map((r) => r.flow));
}

/**
 * @param {{ flows: { r: any, steps: any[] }[], all?: Map<string, any>, runs: any[], now: number, bedtime?: string, tags?: Set<string>, tagDefs?: any }} o
 *   flows＝ホームに出ている流れ（隠した物を除く・並びの順）・all＝全部のルーティン（今日終えた、その日だけの流れの時間帯を見る）・
 *   runs＝端末の記録・tags＝今日の予定の印・tagDefs＝印の一覧（流れと同じ id の印がある流れは、その印の日だけ）
 * @returns {{ id: string, step: any } | null}
 */
export function pickFlow(o) {
  const { runs, now } = o;
  const done = doneToday(runs, now);
  const min = dayMin(now);
  const doneBands = new Set([...done].map((id) => o.all?.get(id) || o.flows.find((f) => f.r.id === id)?.r).filter(Boolean).map(bandOf));
  const list = [];
  o.flows.forEach((f, i) => {
    const step = firstReal(f.steps);
    const id = f.r.id;
    if (!step || done.has(id)) return;
    if (f.r.day) { list.push({ id, step, rank: 0, n: 0, i, at: f.r.at || '' }); return; } // at＝置いた時刻。無い物（前からある物）が先
    const band = bandOf(f.r);
    if (band && doneBands.has(band)) return; // 朝の2つ・夜の2つは、どちらか1つを終えたら今日の分は済み
    if (o.tagDefs && Object.hasOwn(o.tagDefs, id) && !o.tags?.has(id)) return; // サウナの日だけの流れ
    if (isOff(now) && f.steps.some((s) => s.routine === WORK)) return;
    const at = startsOf(runs, id, now);
    const near = at.length >= MIN_RUNS && Math.abs(at[Math.floor((at.length - 1) / 2)] - min) <= NEAR;
    const b = band ? bandNow(band, min, o.bedtime) : 1;
    if (near || b === 0) list.push({ id, step, rank: 1, n: at.length, i });
    else if (b > 0) list.push({ id, step, rank: band ? 3 : 2, n: at.length, i }); // 時間帯の無い物が先・夜の流れはその後
  });
  list.sort((a, b) => a.rank - b.rank || b.n - a.n || (a.at || '').localeCompare(b.at || '') || a.i - b.i);
  return list.length ? { id: list[0].id, step: list[0].step } : null;
}
