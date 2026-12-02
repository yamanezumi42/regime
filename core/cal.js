// @ts-check
// 予定表のカレンダー（2026-12-01 本人の決定：リストでなくカレンダー。1日のマス＝予定の流れ＋結果、日を押すとかかった時間）。
// Google カレンダーの写し（非公開 calendar/events.json・SPEC §6-11 乙）の日ごとの振り分けと、アプリから書く1件の形。
// DOM・Date.now を使わない（Node でテストする）。
import { addDays, weekday } from './plan.js';
import { runInfo } from './stats.js';
import { cmpStamp } from './merge.js';

const p2 = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM' に n か月を足す */
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const t = (y * 12 + (m - 1)) + n;
  return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`;
}

/** 月の表：日曜はじまりの週の列。月の外の日も入れる（{ key, inMonth }） */
export function monthGrid(ym) {
  const first = `${ym}-01`;
  let key = addDays(first, -weekday(first));
  const weeks = [];
  do {
    const w = [];
    for (let i = 0; i < 7; i++) { w.push({ key, inMonth: key.startsWith(ym) }); key = addDays(key, 1); }
    weeks.push(w);
  } while (key.startsWith(ym));
  return weeks;
}

/**
 * 日ごと・流れごとの結果。how＝'done'（最後まで）・'quit'（途中で終えた）・null（記録なし）。
 * sec＝その日のその流れにかかった時間の合計。list＝1回ずつ（始めた時刻の順）
 * @param {any[]} runs 削除した記録は呼ぶ側で外す（core/fix.js の liveRuns）
 * @returns {Map<string, Map<string, { how: string|null, sec: number, list: any[] }>>}
 */
export function dayResults(runs) {
  const out = new Map();
  for (const r of runs) {
    const i = runInfo(r);
    if (!i.day) continue;
    let d = out.get(i.day);
    if (!d) { d = new Map(); out.set(i.day, d); }
    let x = d.get(i.flow);
    if (!x) { x = { how: null, sec: 0, list: [] }; d.set(i.flow, x); }
    x.list.push({ t: i.t, sec: i.sec, how: i.how });
    if (i.sec != null) x.sec += i.sec;
    if (i.how === 'done') x.how = 'done';
    else if (x.how !== 'done') x.how = 'quit';
  }
  for (const d of out.values()) for (const x of d.values()) x.list.sort((a, b) => a.t - b.t);
  return out;
}

/**
 * Google の予定の写し → 日ごとの一覧（消した物は外す）。
 * 時刻つきは始まりの日（日本時間）。終日は start から end の前の日まで（end は含まない・Google と同じ）。
 * @param {any[]} items calendar/events.json の items
 * @returns {Map<string, { id: string, cal: string, title: string, time: string, allDay: boolean, start: string }[]>}
 */
export function eventsByDay(items) {
  const out = new Map();
  const put = (k, e) => { if (!out.has(k)) out.set(k, []); out.get(k).push(e); };
  for (const it of items || []) {
    if (!it || it.del || typeof it.start !== 'string' || isPlanItem(it)) continue; // 印から書いた物はマスの印と同じなので出さない
    const e = { id: it.id, cal: it.cal, title: it.title || '', allDay: !!it.allDay, start: it.start, time: it.allDay ? '' : it.start.slice(11, 16) };
    if (!it.allDay) { put(it.start.slice(0, 10), e); continue; }
    const end = typeof it.end === 'string' && it.end > it.start ? it.end.slice(0, 10) : addDays(it.start, 1);
    for (let k = it.start.slice(0, 10), n = 0; k < end && n < 62; k = addDays(k, 1), n++) put(k, e);
  }
  for (const l of out.values()) l.sort((a, b) => (a.allDay === b.allDay ? a.time.localeCompare(b.time) : a.allDay ? -1 : 1));
  return out;
}

/**
 * アプリから「リジーム」のカレンダーへ書く1件（PC/Actions の gcal_sync が Google に作る）。
 * time が空なら終日。min＝長さ（分）
 * @param {{ id: string, day: string, title: string, time?: string, min?: number }} o
 * @param {{ at: string, by: string, seq: number }} stamp
 */
export function newEvent(o, stamp) {
  const title = String(o.title || '').trim();
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(o.day)) return null;
  const base = { id: o.id, cal: 'regime', title, note: '', ...stamp };
  if (!o.time) return { ...base, allDay: true, start: o.day, end: addDays(o.day, 1) };
  if (!/^\d{2}:\d{2}$/.test(o.time)) return null;
  const [h, m] = o.time.split(':').map(Number);
  const s = h * 60 + m;
  const e = s + Math.max(5, Math.round(o.min || 30));
  const at = (min) => {
    const k = addDays(o.day, Math.floor(min / 1440));
    const r = ((min % 1440) + 1440) % 1440;
    return `${k}T${p2(Math.floor(r / 60))}:${p2(r % 60)}:00+09:00`;
  };
  return { ...base, allDay: false, start: at(s), end: at(e) };
}

/** 1件ごとに後から入れた方を採る（gid は無い方へ写す。gcal_sync の merge_items と同じ） */
export function mergeEvents(a, b) {
  const by = new Map((a || []).map((it) => [it.id, it]));
  for (const it of b || []) {
    const cur = by.get(it.id);
    if (!cur || cmpStamp(it, cur) > 0) by.set(it.id, cur && cur.gid && !it.gid ? { ...it, gid: cur.gid } : it);
  }
  return [...by.values()].sort((x, y) => String(x.id).localeCompare(String(y.id)));
}

/** 予定表のマスに出す印の初め（schedule.json のどの印にも cal が無い時） */
export const CAL_DEFAULT = ['train', 'gomi', 'sauna'];

/**
 * マスに出す印（2026-12-02 本人：筋トレのほかゴミ捨て・サウナも。曜日だけの印は出さない）。
 * schedule.json の印に cal: true を付けた物だけ。どれにも cal が無ければ CAL_DEFAULT。順は schedule.json の並び
 * @param {any} schedule @returns {string[]}
 */
export function calTags(schedule) {
  const defs = schedule?.tags || {};
  const names = Object.keys(defs);
  if (!names.some((n) => defs[n] && 'cal' in defs[n])) return CAL_DEFAULT.filter((n) => n in defs);
  return names.filter((n) => defs[n]?.cal === true);
}

/** 印から書いた1件の id の頭（この頭の物だけ、リジームが直し・消す） */
export const PLAN_ID = 'rg-';
export const PLAN_DAYS = 30;
export const isPlanItem = (it) => !!it && it.cal === 'regime' && String(it.id || '').startsWith(PLAN_ID);

/**
 * 印（ずらし・繰り越し・外しを当てた結果）→ 「リジーム」カレンダーへ書く終日の予定。今日から days 日分
 * @param {string} today @param {(key: string) => { tags: Set<string> }} planOf
 * @param {string[]} shown 書く印（calTags） @param {(tag: string) => string} nameOf 印の名前
 */
export function planEvents(today, planOf, shown, nameOf, days = PLAN_DAYS) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const key = addDays(today, i);
    const tags = planOf(key).tags;
    for (const t of shown) if (tags.has(t)) out.push({ id: `${PLAN_ID}${t}-${key}`, title: nameOf(t), day: key });
  }
  return out;
}

/**
 * 写しと比べて、書き直す1件の一覧。リジームが書いた物（isPlanItem）だけを足す・直す・消す。
 * 窓（今日から days 日）の外は触らない。Google 側で消した・直した物（最後の印が by: gcal）は戻さない。
 * @param {any[]} items 今の写し @param {{ id: string, title: string, day: string }[]} want
 * @param {() => { at: string, by: string, seq: number }} stamp
 */
export function planDiff(items, want, today, stamp, days = PLAN_DAYS) {
  const end = addDays(today, days);
  const have = new Map((items || []).filter(isPlanItem).map((it) => [it.id, it]));
  const out = [];
  const wantIds = new Set();
  for (const w of want) {
    wantIds.add(w.id);
    const cur = have.get(w.id);
    if (cur && cur.by === 'gcal') continue;
    if (cur && !cur.del && cur.title === w.title && cur.allDay && cur.start === w.day) continue;
    out.push({ id: w.id, cal: 'regime', title: w.title, note: '', allDay: true, start: w.day, end: addDays(w.day, 1),
      ...(cur && cur.gid ? { gid: cur.gid } : {}), ...stamp() });
  }
  for (const cur of have.values()) {
    const day = String(cur.start || '').slice(0, 10);
    if (cur.del || wantIds.has(cur.id) || day < today || day >= end || cur.by === 'gcal') continue;
    out.push({ ...cur, del: true, ...stamp() });
  }
  return out;
}
