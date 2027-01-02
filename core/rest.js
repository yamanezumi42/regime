// @ts-check
// 25分くらい動いたら休憩（2027-01-01 本人「だいたい25分ぐらいのところで区切りいいところで1回休憩挟む」）。DOM・Date.now は使わない。
// 実際に動いた時間を記録（出来事）から足し、20〜30分の間で25分に一番近い部品の切れ目に「休憩」の行を1つ入れる。
// 行が替わるたびに、まだ来ていない休憩を入れ直す（実際の時間に合わせて動く）。置いた行は steps の中の普通の1行（rest: true）。
import { topOf } from './run_more.js';

const MIN = 60_000;
/** 切れ目を探す幅と、いちばん近づけたい長さ（動いた時間・ミリ秒） */
export const SPAN = { from: 20 * MIN, aim: 25 * MIN, to: 30 * MIN };
/** 間がこれ以上空いたら、動いた時間を0から数え直す */
export const GAP_MS = 10 * MIN;
/** 残りの予定がこれ以下なら入れない（最後までやってから休む） */
const LEFT_MS = 5 * MIN;
export const REST_NAME = '休憩';
/** 残りがこれ以下になったら「次いこう」 */
export const REST_END_MS = 10_000;

/** 休憩を入れない所（対象外の表はここだけ） */
export const NO_REST = {
  /** 朝の流れ：丸ごと入れない（出かける時刻がある） */
  flows: ['morning', 'morning_hair', 'commute', 'am_prep'],
  /** その日だけの流れに入っている朝の部品：最後の1つが終わるまで入れない */
  morning: ['am_wake', 'am_shave', 'am_bath', 'am_room', 'commute'],
  /** お風呂の途中：wet に入ってから、服を着て部屋に戻る dry が終わるまで入れない */
  wet: ['dressing_in', 'shampoo', 'rinse', 'body', 'am_bath'],
  dry: ['after_bath', 'am_room', 'room_off', 'go_out'],
  /** 休んでいるのと同じ行（ルーティン/行）：済んだら動いた時間を0に戻す。勉強のポモドーロも同じ */
  calm: ['sauna/sa4'],
  /** 自分で並べた休憩の部品（tools/day.py で入れる）。ここの行は「休憩」として動く（asRest） */
  rests: ['rest_now'],
};

const isCalm = (routine, addr) => NO_REST.calm.includes(`${routine}/${String(addr).split('/').pop()}`);

/**
 * 記録を行ごとの「動いていた区間」に分ける。入れない＝止めた分・Prepare・休憩（休憩は { rest: 終わった時刻 } だけ）。素材（core/loot.js）も使う。
 * @param {any[]} events @param {number} [now] 渡すと、今の行の途中までも入れる（how は ''）
 * @returns {{ item?: any, how?: string, t?: number, got?: number[][], rest?: number }[]}
 */
export function spans(events, now) {
  const out = [];
  let paused = false;
  /** @type {any} */
  let item = null;
  /** @type {number|null} */
  let from = null;
  /** @type {number[][]} */
  let got = [];
  const close = (t) => { if (from != null && t > from) got.push([from, t]); from = null; };
  for (const e of events || []) {
    if (e.k === 'item_start') { item = e; got = []; from = paused ? null : e.t; }
    else if (e.k === 'pause') { close(e.t); paused = true; }
    else if (e.k === 'restore' && e.from && !paused) { close(Date.parse(e.from)); paused = true; }
    else if (e.k === 'resume') { paused = false; if (item) from = e.t; }
    else if (e.k === 'item_end') { close(e.t); out.push({ item, how: e.how, t: e.t, got }); got = []; item = null; }
    else if (e.k === 'rest_end' && e.how !== 'undo') out.push({ rest: e.t });
    else if (e.k === 'undrop') { const x = [...out].reverse().find((y) => y.item?.item === e.item); if (x?.how === 'skip') x.how = 'hold'; } // 消した行を戻した（drop_row.js）
    else if (e.k === 'run_end' || e.k === 'run_break') { item = null; paused = false; }
  }
  if (now != null && item) { close(now); out.push({ item, how: '', t: now, got }); }
  return out;
}

/** 休んでいるのと同じ行か（NO_REST.calm） */
export const isCalmItem = (item) => isCalm(item.routine, item.item);

/**
 * 動いた時間を足す。数えない＝止めた分・下へはじいた行・Prepare・休憩。ポモドーロと休憩が済んだら0。
 * @param {any[]} events 1回の記録 @param {{ ms: number, end: number }} [carry] 前の流れまでの分（end＝最後に動いていた時刻）
 * @param {number} [now] 渡すと、今の行の途中までの分も足す
 */
export function worked(events, carry = { ms: 0, end: 0 }, now) {
  let { ms, end } = carry;
  for (const { item, how, t, got = [], rest } of spans(events, now)) {
    if (rest != null) { ms = 0; end = rest; continue; }
    if (how !== 'skip') for (const [a, b] of got) { if (a - end >= GAP_MS) ms = 0; ms += b - a; end = b; }
    if (how && item && how !== 'hold' && (item.pomo || isCalmItem(item))) { ms = 0; end = /** @type {number} */ (t); }
  }
  if (now != null && now - end >= GAP_MS) ms = 0;
  return { ms, end };
}

/** 前の流れまでの分（端末の記録から。アプリを閉じても時刻で続く） @param {any[]} runs @param {number} now */
export function carryOf(runs, now) {
  const at = (r) => r.events[0]?.t || 0;
  const list = runs.filter((r) => now - at(r) < 12 * 60 * MIN).sort((a, b) => at(a) - at(b));
  const c = list.reduce((w, r) => worked(r.events, w), { ms: 0, end: 0 });
  return now - c.end >= GAP_MS ? { ms: 0, end: 0 } : c;
}

/** 長さ（秒）＝動いた時間の5分の1・30秒きざみ（25分→5分・30分→6分） */
export const restSec = (ms) => Math.max(60, Math.round(ms / 5 / 30_000) * 30);

/** 部品の切れ目を見分ける名札：ポモドーロは全部で1つ・大きい部品・流れに直に置いた行は1行で1つ */
const unitOf = (s) => (s.pomo ? String(s.addr).slice(0, String(s.addr).lastIndexOf('/')) : topOf(s) || s.addr);
const workSec = (s) => (s.prep || s.choice || s.rest ? 0 : s.sec || 0);
const isBreak = (s) => !!s.fixed || !!s.pomo || isCalm(s.routine, s.addr);

/** それぞれの行の後ろに休憩を入れてよいか */
export function gates(steps, flow) {
  const last = steps.reduce((a, s, i) => (NO_REST.morning.includes(s.routine) ? i : a), -1);
  const none = NO_REST.flows.includes(flow);
  let wet = false;
  return steps.map((s, i) => {
    const n = steps[i + 1];
    if (NO_REST.wet.includes(s.routine)) wet = true;
    else if (NO_REST.dry.includes(s.routine) && n?.routine !== s.routine) wet = false;
    return !none && !wet && i >= last && !!n && !s.prep && !s.choice && !s.rest && !n.rest && !n.held && !n.next && !(n.pomo && n.pomo.phase !== 'work') && unitOf(s) !== unitOf(n);
  });
}

/**
 * 休憩を入れる所：[{ after: 行の番号, sec }]
 * @param {any[]} steps @param {string} flow
 * @param {{ from?: number, ms?: number, left?: number, edge?: boolean, pin?: string|null }} [o]
 *   from＝まだ済んでいない最初の行・ms＝そこまでに動いた時間・left＝from の行の残り（ミリ秒）・edge＝from のすぐ前の切れ目にも入れてよい・
 *   pin＝本人が動かした先（この住所の行の後ろ。最初の1つだけ）
 */
export function place(steps, flow, o = {}) {
  const from = o.from || 0;
  const ok = gates(steps, flow);
  const after = new Array(steps.length).fill(0);
  for (let i = steps.length - 2; i >= 0; i--) after[i] = steps[i + 1].fixed ? 0 : after[i + 1] + workSec(steps[i + 1]) * 1000; // 並べた休憩の手前も、終わりと同じに見る
  const cost = (i) => (i === from && o.left != null && workSec(steps[i]) ? o.left : workSec(steps[i]) * 1000);
  const out = [];
  let t = o.ms || 0;
  let pick = -1;
  let pickT = 0;
  let pin = o.pin ? steps.findIndex((s, i) => s.addr === o.pin && i >= from - (o.edge ? 1 : 0) && ok[i]) : -1;
  for (let i = from - (o.edge && from > 0 ? 1 : 0); i < steps.length; i++) {
    if (i >= from) t += cost(i);
    if (i >= from && isBreak(steps[i])) t = 0;
    const near = (x) => Math.abs(x - SPAN.aim);
    if (pin >= 0) { if (i === pin) { out.push({ after: i, sec: restSec(t) }); t = 0; pin = -1; } continue; }
    if (ok[i] && t >= SPAN.from && (t <= SPAN.to ? pick < 0 || near(t) < near(pickT) : pick < 0)) { pick = i; pickT = t; }
    const over = t > SPAN.to || t === 0 || i === steps.length - 1;
    if (pick < 0 || !over) continue;
    if (after[pick] <= LEFT_MS) { pick = -1; continue; }
    out.push({ after: pick, sec: restSec(pickT) });
    i = pick; // 休憩の後から数え直す
    t = 0;
    pick = -1;
  }
  return out;
}

/** 休憩の行 */
export function restStep(sec, key) {
  return { addr: `_rest:${key}`, id: '', routine: '', name: REST_NAME, say: REST_NAME, sec, planSec: sec, color: 'c7', rest: true };
}

/** 自分で並べた休憩の部品の行を、休憩の行にする（fixed＝入れ直しで外さない・左右で動かさない） */
export const asRest = (steps) => steps.map((s) => (NO_REST.rests.includes(s.routine) ? { ...s, rest: true, fixed: true } : s));

/** 入れた後の列（始める前の画面・終わる時刻） */
export function withRests(steps, spots) {
  const out = steps.slice();
  for (const p of [...spots].reverse()) out.splice(p.after + 1, 0, restStep(p.sec, steps[p.after].addr));
  return out;
}

/** まだ来ていない休憩を外す（選ぶ行の選び直しは列の番号で戻すので、その前にも呼ぶ） */
export function strip(st) {
  if (!st.rest) return;
  st.steps = st.steps.filter((s, i) => {
    if (i <= st.idx || !s.rest || s.fixed) return true;
    if (!s.did) st.plannedEnd -= s.sec * 1000; // 済んだ休憩（前へ戻った時に残っている）の時間は、もう使った分
    return false;
  });
}

/** 休憩を入れ直す。skip＝今の行が終わった所で、次に行く行までいくつ進むか（その切れ目にも入れてよい）。0＝今の行の途中 */
export function replan(st, now, skip = 0) {
  if (!st.rest || st.done) return;
  strip(st);
  const s = st.steps[st.idx];
  const { ms } = worked(st.events, st.rest.carry, now);
  const left = Math.max(0, (s.sec + st.addSec) * 1000 - Math.max(0, now - st.itemStartedAt - st.pausedSec));
  const spots = place(st.steps, st.flow, skip ? { from: st.idx + skip, ms, edge: true, pin: st.rest.pin } : { from: st.idx, ms, left, pin: st.rest.pin });
  st.steps = withRests(st.steps, spots);
  st.plannedEnd += spots.reduce((a, p) => a + p.sec * 1000, 0);
}

/** 次の休憩：{ at: 列の番号, name: どの部品の後か, sec, prev, next（動かせる先の住所。無ければ ''） }。無ければ null */
export function nextRest(steps, flow, from = 0) {
  const at = steps.findIndex((s, i) => i > from && s.rest && !s.fixed);
  if (at < 0) return null;
  const list = steps.filter((s, i) => i <= from || !s.rest || s.fixed);
  const ok = gates(list, flow);
  const here = at - 1;
  let prev = '';
  let next = '';
  for (let i = here - 1; i >= from && !prev; i--) if (ok[i]) prev = list[i].addr;
  for (let i = here + 1; i < list.length && !next; i++) if (ok[i]) next = list[i].addr;
  const s = list[here];
  return { at, name: s.topName || list.find((x) => x.top && x.top === topOf(s))?.topName || s.name, sec: steps[at].sec, prev, next };
}

/** 次の休憩を、住所 addr の行の後ろへ動かす */
export function moveRest(st, addr, now) {
  if (!st?.rest || st.done || !addr) return [];
  st.rest.pin = addr;
  replan(st, now);
  return [];
}

/** 休憩と、途中でやめて続きから始めるまでの間（core/reopen.js）の時間（ミリ秒）。結果のかかった時間から引く */
export function restMs(events) {
  let from = null;
  let end = null;
  let ms = 0;
  for (const e of events || []) {
    if (e.k === 'rest_start') from = e.t;
    else if (e.k === 'rest_end' && from != null) { ms += e.t - from; from = null; }
    else if (e.k === 'run_end' || e.k === 'run_break') end = e.t;
    else if (e.k === 'reopen' && end != null) { ms += e.t - end; end = null; }
  }
  return ms;
}

/** 流れが終わった後に出す休憩の長さ（秒）。出さない時は 0（動いた時間が20分未満・朝の流れ・ポモドーロの後） */
export function restAfter(steps, flow, ms) {
  const am = NO_REST.flows.includes(flow) || (steps || []).some((s) => NO_REST.morning.includes(s.routine));
  return am || ms < SPAN.from ? 0 : restSec(ms);
}
