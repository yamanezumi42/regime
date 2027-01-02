// @ts-check
// 実行の足し（2026-12-22 本人）：大きい部品ごとの残り・全体の残り・下から上へスライドで5秒伸ばす・行の前後。
// 状態（runner.js の st）を読む／足すだけ。DOM・Date.now は使わない。
import { remainingMs, endTime, beginItem, endItem } from './runner.js';
import { isWait } from './select.js';
import { strip, replan } from './rest.js';
import { askAt } from './ask.js';

/** 下から上へ1回で伸ばす秒 */
export const EXTEND_SEC = 5;

/** 行の大きい部品（流れの直下の部品の住所）。選ぶ行はまとまりの住所から出す。無ければ '' */
export function topOf(s) {
  if (!s) return '';
  if (s.top) return s.top;
  if (s.choice && typeof s.group === 'string') return s.group.split('/').slice(0, 2).join('/');
  return '';
}

/** 今の大きい部品の名前と残り（ミリ秒）。続いている同じ部品の行の予定秒を足す。部品が無い行は null */
export function groupLeft(st, now) {
  if (!st || st.done) return null;
  const s = st.steps[st.idx];
  const g = topOf(s);
  if (!g) return null;
  let ms = remainingMs(st, now);
  for (let i = st.idx + 1; i < st.steps.length && topOf(st.steps[i]) === g; i++) ms += st.steps[i].sec * 1000;
  const named = st.steps.find((x) => x.top === g && x.topName);
  return { top: g, name: named ? named.topName : '', ms };
}

/** 全体の残り（ミリ秒） */
export const allLeft = (st, now) => (!st || st.done ? 0 : Math.max(0, endTime(st, now) - now));

/** 今の行を sec 秒伸ばす（記録 k:'extend'・n＝この行に来てから何回目）。数え上げ・選ぶ行は何もしない */
export function extend(st, now, sec = EXTEND_SEC) {
  if (!st || st.done) return [];
  const s = st.steps[st.idx];
  if (!s || s.rest || isWait(s)) return [];
  st.addSec += sec;
  const n = st.events.filter((e) => e.k === 'extend' && e.item === s.addr && e.t >= st.itemStartedAt).length + 1;
  const ev = { t: now, k: 'extend', item: s.addr, routine: s.routine, sec, n };
  st.events.push(ev);
  const left = remainingMs(st, now);
  st.fired = st.fired.filter((m) => m * 1000 >= left); // 伸ばした分の合図はもう一度鳴らす
  return [ev];
}

/** i 番の行・その前の行・次の行（選ぶ行・休憩は飛ばす）。＋で足した時の記録（core/add_row.js） */
export function around(st, at) {
  const s = st.steps[at];
  let p = null, n = null;
  for (let i = at - 1; i >= 0 && !p; i--) if (!st.steps[i].choice && !st.steps[i].prep && !st.steps[i].rest) p = st.steps[i];
  for (let i = at + 1; i < st.steps.length && !n; i++) if (!st.steps[i].choice && !st.steps[i].rest) n = st.steps[i];
  return { flow: st.flow, routine: s.routine || '', item: s.addr, name: s.name,
    prev: p ? p.addr : '', prevName: p ? p.name : '', next: n ? n.addr : '', nextName: n ? n.name : '' };
}

/**
 * 部品の行（住所 prefix の下に続く歩＝例 ポモドーロの集中・休憩）を途中で終えて、その後ろへ進む（2026-12-22 本人「途中で終われるように」）。
 * 今の歩は how:'done'（そこまでの秒が残る）。残りの歩は記録に残さず外し、予定の終わりからも引く。後ろが無ければ流れの終わり。
 */
export function leave(st, now, prefix) {
  if (!st || st.done || !prefix) return [];
  const under = (s) => !!s && typeof s.addr === 'string' && s.addr.startsWith(`${prefix}/`);
  if (!under(st.steps[st.idx])) return [];
  const out = [];
  strip(st); // 先の休憩を外してから、次の部品を探す
  if (st.live) { // 部品の途中に足した行（core/live.js）は、部品の後ろへ回して残す
    const tail = st.steps.slice(st.idx + 1);
    st.steps = [...st.steps.slice(0, st.idx + 1), ...tail.filter(under), ...tail.filter((s) => !under(s))];
  }
  endItem(st, out, now, 'done');
  let i = st.idx + 1;
  let cut = 0;
  for (; i < st.steps.length && under(st.steps[i]); i++) cut += st.steps[i].sec;
  st.plannedEnd -= cut * 1000;
  const ev = { t: now, k: 'leave', item: prefix, cut };
  st.events.push(ev);
  out.push(ev);
  if (i >= st.steps.length) {
    st.done = true;
    const end = { t: now, k: 'run_end', how: 'done' };
    st.events.push(end);
    out.push(end);
    return out;
  }
  replan(st, now, i - st.idx); // 部品の切れ目の休憩を見る
  st.idx = i;
  beginItem(st, out, now);
  askAt(st, out, now);
  return out;
}
