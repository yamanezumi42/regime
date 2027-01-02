// @ts-check
// 実行の計算（§6-4）。残りは「始まりの時刻＋予定秒＋足した秒＋止めていた時間 − 今」で出す。
// 状態は小さな1つの値（保存してそのまま戻せる）。関数は状態を書き換え、起きた事の一覧を返す。
// 返す物：記録（k: run_start など。state.events にも足す）と合図（k: 'cue'。記録には残さない）。

import { isWait, withChoices, dropOnPick, autoPick, cutPicked, unpick } from './select.js';
import { prepStep } from './prep.js';
import { isReal } from './pick.js';
import { replan, strip, GAP_MS } from './rest.js';
import { iso } from './log.js';
import { askAt } from './ask.js';

export { summary } from './summary.js';
export { switchSteps } from './short.js';

export const DEFAULT_CUES = { beeps: [3, 2, 1], nextAt: 6 };
/** うっかり次へはじいた時：この間に戻れば、はじいた時の残りから続ける（2027-01-01）。過ぎたら最初の秒から */
export const BACK_MS = 15_000;

/** @param {any[]} steps flatten の結果 */
export function start(steps, flow, run, now, cues = DEFAULT_CUES, extra = {}) {
  if (!steps.length) throw new Error('empty');
  steps = withChoices(steps);
  if (extra.prep > 0) steps = [prepStep(steps[0], extra.prep), ...steps]; // 始める前の猶予（prep.js）。予定（plan）には入れない
  const total = steps.reduce((a, s) => a + (s.prep ? 0 : s.sec), 0);
  const st = {
    run, flow, steps, cues, idx: 0, itemStartedAt: now, addSec: 0, pausedAt: null,
    pausedSec: 0, lastBeat: now, startedAt: now, plannedEnd: now + (total + (extra.prep > 0 ? extra.prep : 0)) * 1000,
    fired: [], done: false, events: [], short: !!extra.short, ...(extra.one ? { one: true } : {}), picks: extra.picks || {}, // one＝休みの行で止めて聞く（ask.js）・ picks＝まとまりごとの前回選んだ方
  };
  if (extra.rest) st.rest = { carry: extra.rest.carry, pin: extra.rest.pin || null }; // 25分くらいの切れ目の休憩（rest.js）
  const out = [];
  if (extra.solo) { // 流れが終わった後の休憩だけの回：流れの記録（run_start・run_end）は残さない
    st.solo = true;
    st.plannedEnd = now + steps[0].sec * 1000;
    beginItem(st, out, now);
    return { st, out };
  }
  const plan = steps.reduce((a, s) => a + (s.prep || s.rest ? 0 : s.sec), 0); // 記録の予定に、並べた休憩は入れない（かかった時間にも入れない）
  rec(st, out, { t: now, k: 'run_start', plan, n: steps.length, ...(extra.short ? { short: true } : {}) });
  beginItem(st, out, now);
  replan(st, now);
  return { st, out };
}

function rec(st, out, ev) { st.events.push(ev); out.push(ev); }

function cur(st) { return st.steps[st.idx]; }

function durMs(st) { return (cur(st).sec + st.addSec) * 1000; }

export function beginItem(st, out, t) {
  st.itemStartedAt = t; st.addSec = 0; st.pausedSec = 0;
  if (st.pausedAt != null) st.pausedAt = t;
  const s = cur(st);
  st.fired = allMarks(st).filter((m) => m * 1000 >= s.sec * 1000);
  if (s.choice) return; // 選ぶ行は記録に残さない（選んだ物は k:'choice'）
  if (s.rest && s.did) { s.did = false; s.sec = s.planSec; st.plannedEnd += s.sec * 1000; } // 前へ戻ってから、並べた休憩をもう一度通る
  if (s.rest) { rec(st, out, { t, k: 'rest_start', item: s.addr, sec: s.sec }); if (st.rest) st.rest.pin = null; } // 休憩は行の記録（item_…）にしない＝集計・秒の直しに入らない
  else if (!s.prep) rec(st, out, { t, k: 'item_start', routine: s.routine, item: s.addr, planSec: s.planSec, ...(s.tag ? { tag: s.tag } : {}), ...(s.part ? { isPart: true } : {}), ...(s.measure ? { measure: true } : {}), ...(s.pomo ? { pomo: true } : {}) });
  out.push({ t, k: 'cue', c: 'name', say: s.say, ...(s.sayParts ? { parts: s.sayParts } : {}) });
}

function allMarks(st) { return [st.cues.nextAt, ...st.cues.beeps]; }

export function endItem(st, out, t, how) {
  const s = cur(st);
  if (s.choice || s.prep) return; // 猶予の行も記録に残さない
  const paused = st.pausedAt != null ? t - st.pausedAt : 0;
  const sec = Math.round((t - st.itemStartedAt) / 1000 * 10) / 10;
  if (s.rest) {
    rec(st, out, { t, k: 'rest_end', item: s.addr, how, sec, paused: Math.round((st.pausedSec + paused) / 100) / 10 });
    const used = how === 'hold' ? s.sec : Math.min(s.sec, Math.round(elapsedMs(st, t) / 1000)); // 早く終えた分は「早め」に数えない
    st.plannedEnd -= (s.sec - used) * 1000;
    if (how === 'hold') { s.fixed = true; return; } // 後で続きから（入れ直しで外さない）
    s.sec = used;
    s.did = true;
    delete s.held;
    return;
  }
  rec(st, out, { t, k: 'item_end', item: s.addr, how, sec, paused: Math.round((st.pausedSec + paused) / 100) / 10,
    ...(how === 'skip' ? { unneeded: true } : {}) }); // unneeded＝下へはじいて「今日は要らない」（2027-01-01）。印の無い skip は前の「予定の1/3未満」
  if (s.held && how !== 'hold' && (how !== 'prev' || s.held.back)) { s.sec = s.held.sec; delete s.held; } // 続きが終わった（add_row.js・backTo）。戻ってきたら元の秒から
  // 始められた：最初の本当の行が済んだら、その回で1件だけ（途中でやめても残る・飛ばしただけでは付かない・2027-01-01 本人）
  if ((how === 'done' || how === 'next') && isReal(s) && !st.events.some((e) => e.k === 'began')) rec(st, out, { t, k: 'began', item: s.addr, routine: s.routine });
}

function advance(st, out, t) {
  replan(st, t, 1);
  if (st.idx + 1 >= st.steps.length) {
    st.done = true;
    if (!st.solo) rec(st, out, { t, k: 'run_end', how: 'done' });
    return;
  }
  st.idx += 1;
  beginItem(st, out, t); askAt(st, out, t);
}

/** 止めていない時の、今の項目の終わる時刻 */
function itemEndAt(st) { return isWait(cur(st)) ? Infinity : st.itemStartedAt + durMs(st) + st.pausedSec; }

/** 今の項目にかけた時間（ミリ秒・止めていた間を除く）。計測の行の数え上げ */
export function elapsedMs(st, now) {
  const at = st.pausedAt != null ? st.pausedAt : now;
  return Math.max(0, at - st.itemStartedAt - st.pausedSec);
}

/** 今の項目の残り（ミリ秒） */
export function remainingMs(st, now) {
  if (st.done) return 0;
  const s = cur(st);
  // 計測＝見込み（押すまで進まない）・選ぶ行＝数え下げ（0で前回選んだ方を選ぶ）
  if (isWait(s)) return Math.max(0, s.sec * 1000 - elapsedMs(st, now));
  const at = st.pausedAt != null ? st.pausedAt : now;
  return Math.max(0, itemEndAt(st) - at);
}

/** 時刻だけで切り替わりを決める。裏に回っていた間の分もまとめて進める。 */
export function tick(st, now) {
  const out = [];
  let guard = 0;
  while (!st.done && st.pausedAt == null && guard++ < 10000) {
    const c = cur(st);
    if (c.choice) { // 選ぶ行：3・2・1 を鳴らし、0で前回選んだ方を選ぶ（2026-12-02 15:12 本人）
      const end = st.itemStartedAt + c.sec * 1000 + st.pausedSec;
      for (const m of st.cues.beeps) if (!st.fired.includes(m) && now >= end - m * 1000) { st.fired.push(m); out.push({ t: end - m * 1000, k: 'cue', c: 'beep', n: m }); }
      if (now < end) break;
      out.push(...choose(st, autoPick(c, (st.picks || {})[c.group]), end, true));
      continue;
    }
    if (isWait(c)) break; // 計測の行は押すまで進まない
    const end = itemEndAt(st);
    const hasNext = st.idx + 1 < st.steps.length;
    for (const m of allMarks(st)) {
      if (st.fired.includes(m)) continue;
      const c = end - m * 1000;
      if (now < c) continue;
      st.fired.push(m);
      if (m === st.cues.nextAt && st.cues.beeps.includes(m) === false) {
        const nx = st.steps[st.idx + 1];
        if (hasNext) out.push({ t: c, k: 'cue', c: 'next', say: nx.say, ...(nx.sayParts ? { parts: nx.sayParts } : {}) });
      } else {
        out.push({ t: c, k: 'cue', c: 'beep', n: m });
      }
    }
    if (now < end) break;
    endItem(st, out, end, 'done');
    advance(st, out, end);
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

export function pause(st, now) {
  if (st.done || st.pausedAt != null) return [];
  st.pausedAt = now;
  const out = [];
  rec(st, out, { t: now, k: 'pause' });
  return out;
}

export function resume(st, now) {
  if (st.done || st.pausedAt == null) return [];
  const ms = now - st.pausedAt;
  st.pausedSec += ms;
  st.pausedAt = null; delete st.ask; // もう1つ
  const out = [];
  rec(st, out, { t: now, k: 'resume' });
  if (ms >= GAP_MS) replan(st, now); // 長く止めた＝動いた時間は0から
  return out;
}

/** −1・+1・+5・+10 秒 */
export function adjust(st, sec, now) {
  if (st.done || isWait(cur(st)) || cur(st).rest) return [];
  st.addSec += sec;
  const out = [];
  rec(st, out, { t: now, k: 'adjust', item: cur(st).addr, sec });
  const left = remainingMs(st, now);
  st.fired = st.fired.filter((m) => m * 1000 >= left);
  return out;
}

/**
 * 残りを決めた秒にする（数字をなぞる・2026-12-01 本人）。記録は adjust と同じ形（差の秒）。0秒未満にしない。
 * 画面の数字（切り上げの秒）からの差を足すので、離した時に見えていた数字になる。
 */
export function setLeft(st, sec, now) {
  if (st.done) return [];
  const want = Math.max(0, Math.round(Number(sec) || 0));
  const shown = Math.ceil(remainingMs(st, now) / 1000);
  const d = want - shown;
  return d === 0 ? [] : adjust(st, d, now);
}

/** 次へ（how='next'）・下へはじいて今日は要らない（how='skip'）・左へはじいて済み（how='done'・どれだけ短くても） */
export function next(st, now, how = 'next') {
  if (st.done || cur(st).choice) return [];
  const out = [];
  const s = cur(st);
  const off = how === 'skip' || s.prep || s.rest ? null : { t: now, ms: elapsedMs(st, now) + (s.held?.ms || 0), left: remainingMs(st, now) / 1000 };
  endItem(st, out, now, how);
  if (off) s.off = off;
  advance(st, out, now);
  return out;
}

/** 戻ってきた行：はじいてすぐなら、その時の残りから（行に残りを置く形は add_row.js の held と同じ）。記録は変えない＝秒の足し方（redo.js）もそのまま */
function backTo(s, now) {
  const { off } = s;
  delete s.off;
  if (!off || now - off.t > BACK_MS) return;
  s.held = { ms: off.ms, sec: s.sec, back: true };
  s.sec = off.left;
}

/**
 * 選ぶ行で選んだ（pick＝'yes'|'no'・選び肢の住所）。選ばれなかった行は飛ばした（item_start と item_end how:'skip'）として外す。
 * auto＝数え下げが0になって前回選んだ方を選んだ（記録に auto: true）。
 */
export function choose(st, pick, now, auto = false) {
  const c = st.done ? null : cur(st);
  if (!c || !c.choice) return [];
  strip(st); // 外した行の番号を覚える前に、先の休憩を外しておく（終わりに入れ直す）
  const out = [];
  const drop = new Set(dropOnPick(st.steps, st.idx, pick));
  const cut = [...drop].reduce((a, i) => a + (st.steps[i].sec || 0), 0);
  rec(st, out, { t: now, k: 'choice', item: c.group, pick, cut, ...(auto ? { auto: true } : {}) }); // cut＝外した行の予定の秒（結果の予定から引く）
  for (const i of drop) {
    const s = st.steps[i];
    if (s.choice) continue;
    rec(st, out, { t: now, k: 'item_start', routine: s.routine, item: s.addr, planSec: s.planSec, sel: c.group, ...(s.tag ? { tag: s.tag } : {}) });
    rec(st, out, { t: now, k: 'item_end', item: s.addr, how: 'skip', sec: 0, paused: 0, sel: c.group }); // sel＝選び直したら外す印
  }
  cutPicked(st, drop, cut); // 選ぶ行も外す。前へ戻ると選び直せる（unpick）
  if (st.idx >= st.steps.length) { st.idx = Math.max(0, st.steps.length - 1); st.done = true; rec(st, out, { t: now, k: 'run_end', how: 'done' }); return out; }
  beginItem(st, out, now); askAt(st, out, now);
  replan(st, now);
  return out;
}

export function prev(st, now) {
  if (st.done || st.solo) return [];
  const out = [];
  endItem(st, out, now, 'prev');
  strip(st);
  const back = unpick(st); // 選んだ直後の行から戻る＝選ぶ行へ戻り、選び直す（2026-12-02 19:48 本人）
  if (back) rec(st, out, { t: now, ...back }); else do st.idx = Math.max(0, st.idx - 1); while (st.idx && cur(st).rest); // 済んだ休憩へは戻らない
  backTo(cur(st), now);
  beginItem(st, out, now);
  replan(st, now);
  return out;
}

/** 長押しで終了 */
export function quit(st, now) {
  if (st.done) return [];
  const out = [];
  endItem(st, out, now, 'quit');
  st.done = true;
  if (!st.solo) rec(st, out, { t: now, k: 'run_end', how: 'quit', ...(st.ask ? { by: 'ask' } : {}) }); // by＝切れ目の「ここまで」
  delete st.ask;
  return out;
}

/** 生きている印。保存の前に呼ぶ。 */
export function beat(st, now) { st.lastBeat = now; }

/** 落ちた後の再開（§6-4-3）。最後の印の時点の残りから、一時停止で待つ。 */
export function restore(st, now) {
  if (!st || st.done) return [];
  if (cur(st).rest && st.pausedAt == null) { // 休憩は閉じている間も進む。もう終わっていたら、次の行の始めで止まって待つ
    const res = []; rec(st, res, { t: now, k: 'restore', item: cur(st).addr, left: Math.round(remainingMs(st, now) / 1000) });
    const end = itemEndAt(st);
    if (now < end) return res;
    endItem(st, res, end, 'done');
    advance(st, res, now);
    return st.done ? res : [...res, ...pause(st, now)];
  }
  // 行のリンク（動画のアプリ）へ移ったまま落ちた時は、止めずに時刻どおり進めておく（2026-12-01 11:37 本人）
  const tail = [...st.events].reverse().find((e) => e.k !== 'hidden' && e.k !== 'cue');
  const stop = st.pausedAt == null && !(tail && tail.k === 'link'); // ここで止めた＝止まった時刻を from に残す（結果で聞く・stops.js）
  if (stop) st.pausedAt = Math.min(st.lastBeat, now);
  const out = []; rec(st, out, { t: now, k: 'restore', item: cur(st).addr, left: Math.round(remainingMs(st, now) / 1000), ...(stop ? { from: iso(st.pausedAt) } : {}) });
  return out;
}

/** 終わる時刻（ミリ秒）＝今＋今の残り＋残りの項目の予定秒 */
export function endTime(st, now) {
  if (st.done) return now;
  let rest = 0;
  for (let i = st.idx + 1; i < st.steps.length; i++) rest += st.steps[i].sec;
  return now + remainingMs(st, now) + rest * 1000;
}

/** 遅れ（秒）。正＝予定より遅い、負＝早い。 */
export function delaySec(st, now) {
  return Math.round((endTime(st, now) - st.plannedEnd) / 1000);
}
