// @ts-check
// 右上の＋から、本人が行を1つ足す（2027-01-01 本人「一時停止して、後ろに入れるか前に入れるかを選ぶ」）。DOM・Date.now は使わない。
// 窓を開く＝止める（記録 pause に by: 'add'＝結果で「何をしていましたか」と聞かない）。列へ入れるのは core/live.js の insertRows。
// 前に入れる＝今の行をいったん置く（item_end how: 'hold'）→ 足した行 → 残りの秒から続ける。秒の合計は redo.js が1つの行に足す。
import { beginItem, endItem, remainingMs, elapsedMs, resume } from './runner.js';
import { LIVE, insertRows } from './live.js';
import { strip, replan } from './rest.js';
import { around } from './run_more.js';

const range = (from, to, by) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);
/** スライダーの目盛り（秒）：1分までは5秒・3分までは10秒・10分までは30秒・その先は5分きざみ */
export const SCALE = [...range(5, 60, 5), ...range(70, 180, 10), ...range(210, 600, 30), ...range(900, 1800, 300)];
/** 最初の値（2027-01-01 本人「15秒だね」） */
export const FIRST_SEC = 15;
/** つまみが軽く吸い付く秒（30秒・1分・5分）と、吸い付く幅（目盛りいくつ分か）。隣の目盛りにも止められる幅にする */
export const MAGNET = [30, 60, 300];
const PULL = 0.9;
/** つまみの場所（目盛りの番号・小数）→ 止まる目盛りの番号 @param {number} x */
export function snapAt(x) {
  const m = MAGNET.map((s) => SCALE.indexOf(s)).find((i) => Math.abs(x - i) <= PULL);
  return Math.max(0, Math.min(SCALE.length - 1, m ?? Math.round(x)));
}
/** 名前が空の時 */
export const NO_NAME = '追加';
const NAME_MAX = 40;

/** ＋で足せるか（終わった後の休憩だけの回は、流れの記録が無いので足せない） */
export const canAdd = (st) => !!st && !st.done && !st.solo;

/** 前・後ろの元になる行の番号。始める前の猶予の間は、最初の行 */
const aim = (st) => st.idx + (st.steps[st.idx].prep && st.idx + 1 < st.steps.length ? 1 : 0);

/** 窓を開いた：止める。もう止まっていても、窓の間は別の回として記録する */
export function openSheet(st, now) {
  if (!canAdd(st) || st.sheet) return [];
  st.sheet = { was: st.pausedAt != null, item: st.steps[st.idx].addr, name: st.steps[aim(st)].name };
  if (!st.sheet.was) st.pausedAt = now;
  const ev = { t: now, k: 'pause', by: 'add' };
  st.events.push(ev);
  return [ev];
}

/** 窓を閉じた：動いていたなら再開、もともと止めていたなら止めたまま。stay＝どちらでも止めたまま（落ちた後） */
export function closeSheet(st, now, stay = false) {
  const w = st?.sheet;
  if (!w) return [];
  delete st.sheet;
  if (!w.was && !stay) return resume(st, now);
  const ev = { t: now, k: 'pause' };
  st.events.push(ev);
  return [ev];
}

/** 今の行をいったん置く。残りの秒を行に残し、後で続きから始める（元の秒は held に控える） */
function hold(st, out, now) {
  const s = st.steps[st.idx];
  if (s.choice) return; // 選ぶ行は、後でもう一度数え下げる
  const used = elapsedMs(st, now);
  const left = remainingMs(st, now) / 1000;
  const was = s.held || { ms: 0, sec: s.sec };
  endItem(st, out, now, 'hold');
  s.sec = left;
  s.held = { ms: was.ms + used, sec: was.sec };
}

/**
 * 窓で決めた行を入れて、窓を閉じる。
 * @param {any} st @param {number} now
 * @param {{ id: string, at: string, pos: 'before'|'after', name: string, sec: number, say: (name: string) => string }} o
 */
export function addRow(st, now, o) {
  if (!canAdd(st) || !st.sheet) return [];
  const moved = st.sheet.item !== st.steps[st.idx].addr; // 窓の間に元の行が終わった（筋トレの終わりの知らせ）：今すぐ＝元の行の後
  const out = closeSheet(st, now);
  strip(st);
  const t = aim(st);
  const near = st.steps[t];
  const front = o.pos === 'before' || moved;
  const at = front ? t : t + 1;
  const cut = front && t === st.idx; // 今の行に割り込む
  const inTop = near.top && (front || near.top === st.steps[at]?.top);
  const name = String(o.name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || NO_NAME;
  const row = { addr: `${LIVE}/${o.id}/1`, id: '1', routine: '', name, sec: o.sec, planSec: o.sec, color: near.color || 'c1', say: o.say(name), live: true,
    ...(front ? {} : { next: true }), // 後ろ＝すぐ次。間に自動の休憩を挟まない（rest.js の gates）
    ...(inTop ? { top: near.top, topName: near.topName } : {}) }; // 部品の途中に入れた行は、その部品の残りに数える
  const more = { by: 'hand', pos: front ? 'before' : 'after', near: around(st, t) };
  if (cut) hold(st, out, now);
  out.push(insertRows(st, at, [row], { id: o.id, act: 'add', at: o.at, more }, now));
  if (cut) { beginItem(st, out, now); replan(st, now); }
  return out;
}
