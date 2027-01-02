// @ts-check
// 実行中に、今の行を消す（2027-01-02 本人「そのタスクを消すボタンが欲しい」）。左下のボタンと、下へはらう動きが使う。DOM・Date.now は使わない。
// 今の行を列から外して次の行へ＝戻っても出て来ない。今日だけの事で、部品のデータは変えない。最後の行なら流れの終わり。
// 記録は前からの「飛ばした」（item_end how:'skip'・unneeded）のまま。＋やチャットで足した行だけ cut（消した時の残りの秒）を足す＝予定に数えない。
// 消した直後の UNDO_MS の間は元に戻せる：記録 k:'undrop' を足し、読む側（select.js の liveEvents・rest.js の spans・tools/weekly_review.py）が前の skip を「置いた」に直す。
import { beginItem, endItem, next, resume, remainingMs, elapsedMs } from './runner.js';
import { LIVE, rebase } from './live.js';
import { strip, replan } from './rest.js';
import { askAt } from './ask.js';

/** 「元に戻す」を出しておく長さ */
export const UNDO_MS = 6000;

/** 消せる行か（選ぶ行・休憩・始める前の猶予は消さない） */
export const canDrop = (s) => !!s && !s.choice && !s.rest && !s.prep;

/** ＋・チャットで足した行か（名前や秒を直しただけの、元からある行は含まない） */
const isAdded = (s) => String(s.addr).startsWith(`${LIVE}/`);

const put = (st, out, ev) => { st.events.push(ev); out.push(ev); };

/** 今の行を消して次へ。休憩・猶予の間は、前からと同じく終えて次へ */
export function dropRow(st, now) {
  const s = !st || st.done || st.sheet ? null : st.steps[st.idx];
  if (!s || s.choice) return [];
  if (!canDrop(s)) return next(st, now, 'skip');
  const left = remainingMs(st, now) / 1000;
  const undo = { s, left, ms: elapsedMs(st, now) + (s.held?.ms || 0), sec: s.held?.sec ?? s.sec, t: now, n: 0 };
  const out = [];
  delete st.undrop;
  endItem(st, out, now, 'skip');
  if (isAdded(s)) {
    out[out.length - 1].cut = Math.round(left);
    st.plannedEnd -= left * 1000;
  }
  strip(st);
  if (st.idx + 1 >= st.steps.length) { // 最後の行：戻る先が無いので、列はそのまま終わる
    st.done = true;
    put(st, out, { t: now, k: 'run_end', how: 'done' });
    return out;
  }
  const before = st.steps;
  if (st.rest?.pin === s.addr) st.rest.pin = before[st.idx - 1]?.addr || null;
  st.steps = before.filter((x) => x !== s);
  rebase(st, before);
  st.dropped = [...(st.dropped || []), s]; // 名前と予定は結果（summary.js）・部品の記録（ポモドーロ）が使う
  if (st.idx > 0) { st.idx -= 1; replan(st, now, 1); st.idx += 1; } // 前の行との切れ目に、休憩を入れてよい
  beginItem(st, out, now);
  askAt(st, out, now);
  if (st.idx === 0) replan(st, now);
  st.undrop = { ...undo, n: st.events.length };
  return out;
}

/** 今なら元に戻せる行（無ければ null）。前へ戻った後は、列の場所が変わるので戻せない */
export function undoable(st, now) {
  const u = st && !st.done && !st.sheet ? st.undrop : null;
  if (!u || now - u.t > UNDO_MS) return null;
  return st.events.slice(u.n).some((e) => e.k === 'unchoice' || e.how === 'prev') ? null : u.s;
}

/** 消した行を今の行の前へ戻し、消した時の残りの秒から続ける。始まっていた次の行は、後で最初から */
export function undrop(st, now) {
  if (!undoable(st, now)) return [];
  const u = st.undrop;
  const { s } = u;
  delete st.undrop;
  const out = [];
  if (st.ask) out.push(...resume(st, now)); // 切れ目の「続ける・終了」が出ていた
  endItem(st, out, now, st.steps[st.idx].rest ? 'undo' : 'prev'); // 休憩の 'undo'＝休んだ事にしない
  const before = st.steps;
  st.steps = [...before.slice(0, st.idx), s, ...before.slice(st.idx)];
  rebase(st, before);
  st.dropped = st.dropped.filter((x) => x !== s && x.addr !== s.addr);
  s.held = { ms: u.ms, sec: u.sec };
  s.sec = u.left;
  if (isAdded(s)) st.plannedEnd += u.left * 1000;
  put(st, out, { t: now, k: 'undrop', item: s.addr });
  beginItem(st, out, now);
  replan(st, now);
  return out;
}
