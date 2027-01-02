// @ts-check
// デイリークエスト8つの計算（2027-01-01・お世話_設計.md「GO」）。DOM・通信・時計は使わない。表＝data/quest.json（何をどの行で数えるかはここだけ）。
// 日は朝4時で替わる。早送りした行・飛ばした行・削除した記録・選び直しで取り消した分は数えない（素材と同じ core/loot.js の movedRows）。
// 一度もらった物は、後で記録を削除しても戻さない（埋まったまま）。名札（id）が「日と品」なので、後から何度数えても1回だけ。
import { liveRuns } from './fix.js';
import { liveEvents } from './select.js';
import { logicalDay } from './plan.js';
import { movedRows } from './loot.js';

const MIN = 60_000;
/** 終えた行だけ（やめた・途中で別の行へ、は入れない） */
const ended = (how) => how === 'done' || how === 'next';
const blank = () => ({ rows: {}, studySec: 0, moved: 0, runs: [], good: {} });

/**
 * 端末の記録 → 日ごとの「した事」。
 * @param {any[]} runs @param {{ rows: Record<string, string[]>, good?: Record<string, { pomo?: boolean, routines?: string[] }>, runMin?: number, capMin?: number }} o
 *   rows＝数える物ごとの行（部品/行）・good＝仲間ごとの得意・runMin＝「一緒に済ませた」に数える分・capMin＝1行の上限（分）
 * @returns {Record<string, { rows: Record<string, number>, studySec: number, moved: number, runs: string[], good: Record<string, number> }>}
 */
export function daysOf(runs, o) {
  /** @type {any} */
  const out = {};
  const at = (t) => (out[logicalDay(t)] ||= blank());
  for (const r of liveRuns(runs)) {
    const ev = liveEvents(r.events || []);
    const seen = new Set();
    let sum = 0;
    for (const { item, how, t, ms } of movedRows(ev, undefined, (o.capMin || Infinity) * MIN)) {
      const d = at(t);
      d.moved += ms;
      sum += ms;
      for (const [who, g] of Object.entries(o.good || {})) if ((g.pomo && item.pomo) || (g.routines || []).includes(item.routine)) d.good[who] = (d.good[who] || 0) + ms;
      if (!ended(how) || seen.has(item.item)) continue; // 戻ってやり直した行は1回
      seen.add(item.item);
      const row = `${item.routine}/${String(item.item).split('/').pop()}`;
      for (const [id, list] of Object.entries(o.rows)) if (list.includes(row)) d.rows[id] = (d.rows[id] || 0) + 1;
    }
    for (const e of ev) { // 勉強の分＝記録のタブと同じ（ポモドーロの集中の秒 − 止めていた秒）
      if (e.k === 'part' && e.part === 'pomodoro' && e.phase === 'work') at(e.t).studySec += Math.max(0, (Number(e.sec) || 0) - (Number(e.paused) || 0));
    }
    const end = (r.events || []).filter((e) => e.k === 'run_end').at(-1);
    if (end && sum >= (o.runMin || 0) * MIN) at(end.t).runs.push(r.run);
  }
  return out;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * 1つの数。q.by：row＝端末の行＋報告／study＝勉強の分／shake＝プロテイン（食事の表の杯数と、行＋報告の多い方）／med・food＝報告（飲み忘れた・食べていない、も報告）／tap＝アプリで押す
 * @param {any} q @param {string} day @param {any} local daysOf のその日 @param {any} daily summary/daily.json のその日 @param {any} doc
 */
export function countOf(q, day, local, daily, doc) {
  const x = daily?.quest || {};
  const hand = num(x.hand?.[q.id]);
  const rows = (local?.rows[q.id] || 0) + hand;
  if (q.by === 'study') return Math.max(0, Math.max(Math.round((local?.studySec || 0) / 60), num(daily?.study)) + hand);
  if (q.by === 'shake') return Math.max(0, rows, num(x.shake));
  if (q.by === 'med') return daily?.med || daily?.medHand ? 1 : 0;
  if (q.by === 'food') return Math.max(typeof daily?.kcal === 'number' ? 1 : 0, num(x.food), hand > 0 ? 1 : 0, (x.none || []).includes('food') ? 1 : 0);
  if (q.by === 'tap') return doc.log.some((e) => e.id === `check:${day}|${q.id}`) ? 1 : 0;
  return Math.max(0, rows);
}

/** その日の8つ：[{ id, name, unit, need, n, filled, tap }] @param {any} table @param {string} day @param {any} local @param {any} daily @param {any} doc */
export function questsOf(table, day, local, daily, doc) {
  const given = new Set(doc.log.filter((e) => e.act === 'quest' && e.day === day).map((e) => e.q));
  return table.quests.map((q) => {
    const n = countOf(q, day, local, daily, doc);
    return { id: q.id, name: q.name, unit: q.unit || '', need: q.need, n, filled: n >= q.need || given.has(q.id), tap: q.by === 'tap' };
  });
}

/** 宝箱3つ：[{ at, filled, open, got }] filled＝いくつ埋まったか・open＝もう中身が入った @param {any} table @param {string} day @param {any[]} quests @param {any} doc */
export function chestsOf(table, day, quests, doc) {
  const filled = quests.filter((q) => q.filled).length;
  return table.chests.map((c) => {
    const e = doc.log.find((x) => x.id === `chest:${day}|${c.at}`);
    return { at: c.at, filled: Math.min(c.at, filled), open: !!e, got: e?.got || {} };
  });
}

/** 中身の表 → 実際の素材。any＝部屋の素材のどれか（足りない物が出やすい） */
function gotOf(give, id, pick) {
  const { any = 0, ...rest } = give;
  const got = { ...rest };
  for (let i = 0; i < any; i++) { const m = pick(`${id}|${i}`); got[m] = (got[m] || 0) + 1; }
  return got;
}

/**
 * まだ渡していない分の操作（クエスト → 宝箱の順）。前の日の分も同じ形で出せる
 * @param {any} table @param {string} day @param {any[]} quests questsOf の答え @param {any} doc @param {(id: string) => string} pick 素材の種類を選ぶ
 */
export function questOps(table, day, quests, doc, pick) {
  const has = new Set(doc.log.map((e) => e.id));
  const list = quests.filter((q) => q.filled).map((q) => ({ id: `quest:${day}|${q.id}`, act: 'quest', day, q: q.id, got: gotOf(table.give, `quest:${day}|${q.id}`, pick) }));
  const n = list.length;
  const chests = table.chests.filter((c) => n >= c.at).map((c) => {
    const id = `chest:${day}|${c.at}`;
    return { id, act: 'chest', day, n: c.at, full: c.at >= table.quests.length, got: gotOf(c.give, id, pick) };
  });
  return [...list, ...chests].filter((op) => !has.has(op.id));
}
