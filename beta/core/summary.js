// @ts-check
// 結果の一覧：項目ごとの予定と実際（runner.js から分けた・2027-01-01）
import { liveEvents } from './select.js';
import { restMs } from './rest.js';

/** 結果に数える行か（選ぶ行・猶予・休憩は数えない） */
const counted = (x) => !x.choice && !x.prep && !x.rest;

/** いったん置いた分（how: 'hold'・add_row.js）を、後で続けた同じ行に足して1行にする */
export function foldHold(rows) {
  const out = [];
  const kept = new Map();
  for (const r of rows) {
    const k = kept.get(r.addr);
    if (k) { out.splice(out.indexOf(k), 1); kept.delete(r.addr); }
    const x = k ? { ...r, sec: Math.round((k.sec + r.sec) * 10) / 10 } : r;
    if (r.how === 'hold') kept.set(r.addr, x);
    out.push(x);
  }
  return out;
}

export function summary(st) {
  const rows = [];
  const evs = liveEvents(st.events); // 選び直しで取り消した分は外す
  for (const ev of evs) {
    if (ev.k !== 'item_end') continue;
    const s = st.steps.find((x) => x.addr === ev.item) || [...(st.dropped || []), ...(st.gone || [])].find((x) => x.addr === ev.item); // dropped＝消した行（drop_row.js）
    rows.push({ addr: ev.item, name: s ? s.name : ev.item, plan: s ? s.planSec : 0, sec: ev.sec, how: ev.how });
  }
  const startEv = st.events.find((e) => e.k === 'run_start');
  const endEv = [...st.events].reverse().find((e) => e.k === 'run_end');
  // 途中で終えた時（how='quit'）：手を付けなかった項目と、手を付けた所までの予定（2026-12-01 本人「中断が結果に出ない」）
  const quit = endEv?.how === 'quit';
  const real = st.steps.filter(counted);
  const left = quit ? st.steps.slice(st.idx + 1).filter((x) => counted(x) && !x.held).map((x) => ({ addr: x.addr, name: x.name, plan: x.planSec })) : [];
  const reached = new Set(rows.map((r) => r.addr));
  const planDone = st.steps.filter((x) => reached.has(x.addr)).reduce((a, x) => a + (x.planSec || 0), 0);
  const cut = evs.reduce((a, e) => a + (e.k === 'choice' ? e.cut || 0 : 0), 0);
  const off = evs.reduce((a, e) => a + (e.k === 'item_end' ? e.cut || 0 : 0), 0); // 足してから消した行の、消した時の残り（core/drop_row.js）
  const added = evs.reduce((a, e) => a + (e.k === 'live' ? e.plan || 0 : 0), 0); // 途中で足した行（core/live.js）
  return { rows, plan: startEv ? startEv.plan - cut - off + added : 0,
    actual: startEv && endEv ? Math.round((endEv.t - startEv.t - restMs(evs)) / 1000) : null, how: endEv?.how,
    left, planDone, at: quit ? st.steps.slice(0, st.idx + 1).filter(counted).length : real.length, count: real.length };
}
