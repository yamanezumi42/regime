// @ts-check
// 実行の計算（§6-4）。残りは「始まりの時刻＋予定秒＋足した秒＋止めていた時間 − 今」で出す。
// 状態は小さな1つの値（保存してそのまま戻せる）。関数は状態を書き換え、起きた事の一覧を返す。
// 返す物：記録（k: run_start など。state.events にも足す）と合図（k: 'cue'。記録には残さない）。

import { isWait, withChoices, dropOnPick, autoPick, cutPicked, unpick, liveEvents } from './select.js';
import { prepStep } from './prep.js';

export const DEFAULT_CUES = { beeps: [3, 2, 1], nextAt: 6 };

/** 左へはじいて次へ：かかった時間（止めていた間を除く）が予定の秒のこの割合より短い＝飛ばした（skip）、以上＝済み（done）（2026-12-01 11:04 本人） */
export const SKIP_RATIO = 1 / 3;

/** @param {any[]} steps flatten の結果 */
export function start(steps, flow, run, now, cues = DEFAULT_CUES, extra = {}) {
  if (!steps.length) throw new Error('empty');
  steps = withChoices(steps);
  if (extra.prep > 0) steps = [prepStep(steps[0], extra.prep), ...steps]; // 始める前の猶予（prep.js）。予定（plan）には入れない
  const total = steps.reduce((a, s) => a + (s.prep ? 0 : s.sec), 0);
  const st = {
    run, flow, steps, cues, idx: 0, itemStartedAt: now, addSec: 0, pausedAt: null,
    pausedSec: 0, lastBeat: now, startedAt: now, plannedEnd: now + (total + (extra.prep > 0 ? extra.prep : 0)) * 1000,
    fired: [], done: false, events: [], short: !!extra.short, picks: extra.picks || {}, // picks＝まとまりごとの前回選んだ方
  };
  const out = [];
  rec(st, out, { t: now, k: 'run_start', plan: total, n: steps.length, ...(extra.short ? { short: true } : {}) });
  beginItem(st, out, now);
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
  if (!s.prep) rec(st, out, { t, k: 'item_start', routine: s.routine, item: s.addr, planSec: s.planSec, ...(s.tag ? { tag: s.tag } : {}), ...(s.part ? { isPart: true } : {}) });
  out.push({ t, k: 'cue', c: 'name', say: s.say, ...(s.sayParts ? { parts: s.sayParts } : {}) });
}

function allMarks(st) { return [st.cues.nextAt, ...st.cues.beeps]; }

export function endItem(st, out, t, how) {
  const s = cur(st);
  if (s.choice || s.prep) return; // 猶予の行も記録に残さない
  const paused = st.pausedAt != null ? t - st.pausedAt : 0;
  const sec = Math.round((t - st.itemStartedAt) / 1000 * 10) / 10;
  rec(st, out, { t, k: 'item_end', item: s.addr, how, sec, paused: Math.round((st.pausedSec + paused) / 100) / 10 });
}

function advance(st, out, t) {
  if (st.idx + 1 >= st.steps.length) {
    st.done = true;
    rec(st, out, { t, k: 'run_end', how: 'done' });
    return;
  }
  st.idx += 1;
  beginItem(st, out, t);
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
  st.pausedSec += now - st.pausedAt;
  st.pausedAt = null;
  const out = [];
  rec(st, out, { t: now, k: 'resume' });
  return out;
}

/** −1・+1・+5・+10 秒 */
export function adjust(st, sec, now) {
  if (st.done || isWait(cur(st))) return [];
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

/** 左へはじいた時の記録の種：計測の項目・予定の秒が無い項目は常に済み */
export function swipeHow(st, now) {
  const s = cur(st);
  const plan = Number.isFinite(s.planSec) ? s.planSec : s.sec;
  if (s.measure || !(plan > 0)) return 'done';
  const paused = st.pausedSec + (st.pausedAt != null ? now - st.pausedAt : 0);
  const spent = (now - st.itemStartedAt - paused) / 1000;
  return spent < plan * SKIP_RATIO ? 'skip' : 'done';
}

/** 次へ（how='next'）・飛ばす（how='skip'）・左へはじいて済み（how='done'） */
export function next(st, now, how = 'next') {
  if (st.done || cur(st).choice) return [];
  const out = [];
  endItem(st, out, now, how);
  advance(st, out, now);
  return out;
}

/**
 * 選ぶ行で選んだ（pick＝'yes'|'no'・選び肢の住所）。選ばれなかった行は飛ばした（item_start と item_end how:'skip'）として外す。
 * auto＝数え下げが0になって前回選んだ方を選んだ（記録に auto: true）。
 */
export function choose(st, pick, now, auto = false) {
  const c = st.done ? null : cur(st);
  if (!c || !c.choice) return [];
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
  beginItem(st, out, now);
  return out;
}

export function prev(st, now) {
  if (st.done) return [];
  const out = [];
  endItem(st, out, now, 'prev');
  const back = unpick(st); // 選んだ直後の行から戻る＝選ぶ行へ戻り、選び直す（2026-12-02 19:48 本人）
  if (back) rec(st, out, { t: now, ...back }); else st.idx = Math.max(0, st.idx - 1);
  beginItem(st, out, now);
  return out;
}

/** 長押しで終了 */
export function quit(st, now) {
  if (st.done) return [];
  const out = [];
  endItem(st, out, now, 'quit');
  st.done = true;
  rec(st, out, { t: now, k: 'run_end', how: 'quit' });
  return out;
}

/** 生きている印。保存の前に呼ぶ。 */
export function beat(st, now) { st.lastBeat = now; }

/** 落ちた後の再開（§6-4-3）。最後の印の時点の残りから、一時停止で待つ。 */
export function restore(st, now) {
  if (!st || st.done) return [];
  // 行のリンク（動画のアプリ）へ移ったまま落ちた時は、止めずに時刻どおり進めておく（2026-12-01 11:37 本人）
  const tail = [...st.events].reverse().find((e) => e.k !== 'hidden' && e.k !== 'cue');
  if (st.pausedAt == null && !(tail && tail.k === 'link')) st.pausedAt = Math.min(st.lastBeat, now);
  const out = [];
  rec(st, out, { t: now, k: 'restore', item: cur(st).addr, left: Math.round(remainingMs(st, now) / 1000) });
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

/** 結果の一覧：項目ごとの予定と実際 */
export function summary(st) {
  const rows = [];
  const evs = liveEvents(st.events); // 選び直しで取り消した分は外す
  for (const ev of evs) {
    if (ev.k !== 'item_end') continue;
    const s = st.steps.find((x) => x.addr === ev.item) || (st.gone || []).find((x) => x.addr === ev.item);
    rows.push({ addr: ev.item, name: s ? s.name : ev.item, plan: s ? s.planSec : 0, sec: ev.sec, how: ev.how });
  }
  const startEv = st.events.find((e) => e.k === 'run_start');
  const endEv = [...st.events].reverse().find((e) => e.k === 'run_end');
  // 途中で終えた時（how='quit'）：手を付けなかった項目と、手を付けた所までの予定（2026-12-01 本人「中断が結果に出ない」）
  const quit = endEv?.how === 'quit';
  const real = st.steps.filter((x) => !x.choice && !x.prep); // 選ぶ行・猶予は数えない
  const left = quit ? st.steps.slice(st.idx + 1).filter((x) => !x.choice && !x.prep).map((x) => ({ addr: x.addr, name: x.name, plan: x.planSec })) : [];
  const reached = new Set(rows.map((r) => r.addr));
  const planDone = st.steps.filter((x) => reached.has(x.addr)).reduce((a, x) => a + (x.planSec || 0), 0);
  const cut = evs.reduce((a, e) => a + (e.k === 'choice' ? e.cut || 0 : 0), 0);
  return { rows, plan: startEv ? startEv.plan - cut : 0,
    actual: startEv && endEv ? Math.round((endEv.t - startEv.t) / 1000) : null, how: endEv?.how,
    left, planDone, at: quit ? st.steps.slice(0, st.idx + 1).filter((x) => !x.choice && !x.prep).length : real.length, count: real.length };
}

/**
 * 途中で短い版へ切り替える（§3-9・§6-4-4）。終わった分と今の項目はそのまま、残りを新しい列にする。
 * 今の項目が短い版にもあれば、その秒にそろえる。記録に short を残す。
 */
export function switchSteps(st, steps, now) {
  if (st.done) return [];
  steps = withChoices(steps);
  const pos = new Map(st.steps.map((s, i) => [s.addr, i]));
  const curStep = cur(st);
  const same = steps.find((s) => s.addr === curStep.addr);
  const rest = steps.filter((s) => (pos.get(s.addr) ?? -1) > st.idx);
  const oldPlan = curStep.sec + st.steps.slice(st.idx + 1).reduce((a, s) => a + s.sec, 0);
  const head = st.steps.slice(0, st.idx + 1);
  if (same) head[st.idx] = { ...curStep, sec: same.sec, planSec: same.planSec };
  st.steps = [...head, ...rest];
  st.undo = []; // 列が変わったので、選び直しは切り替えの後から
  const newPlan = cur(st).sec + rest.reduce((a, s) => a + s.sec, 0);
  st.plannedEnd += (newPlan - oldPlan) * 1000;
  st.short = true;
  const left = remainingMs(st, now);
  st.fired = st.fired.filter((m) => m * 1000 >= left);
  const out = [];
  rec(st, out, { t: now, k: 'short', plan: newPlan, n: st.steps.length });
  return out;
}
