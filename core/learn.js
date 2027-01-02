// @ts-check
// 実測で部品の行の秒を直す計算（2027-01-01 本人：使うほど時間が合っていくように）。DOM・通信は使わない。つなぐのは app/learn.js。
// 直すのは「今回終えた行」だけ。記録が AVG_FROM 回未満＝今回の実測をそのまま／以上＝直近（最大 AVG_MAX 回）の平均。
// 止めた時間は、結果で「経過に入れる」にした回だけ足す（2027-01-01 本人）。足すと長すぎる時（STOP_MAX_RATE）は足さず、動いていた分だけ使う。
// 明らかに短い行（予定の SHORT_RATE 分の1未満＝送り直しなど）は、直しにも平均にも入れない（2027-01-01 本人「明らかにおかしい時間は入れなくていい」）。
// 数えない：下へはじいた・前の skip・戻って終え直していない行・やめた時の行・＋の印の行・0秒以下・計測・部品（ポモドーロ等）・「戻す」を押した回。
import { entryKind } from './schema.js';
import { setEntry, setHead } from './edit.js';
import { liveEvents } from './select.js';
import { liveRuns } from './fix.js';
import { iso } from './log.js';
import { stopsOf } from './stops.js';
import { redoOf } from './redo.js';

/** この回数から平均にする（それまでは今回の実測をそのまま） */
export const AVG_FROM = 3;
/** 平均に使う直近の回数 */
export const AVG_MAX = 5;
/** 止めた分を足した実測が「始めた時のその行の秒」のこの倍を超えたら、止めた分は押し間違いとみて入れない */
export const STOP_MAX_RATE = 3;
/** 実測（戻ってやり直した分も足した後）が予定のこの分の1未満なら数えない */
export const SHORT_RATE = 4;

/** 行の実際の秒（止めていた間を除く） */
export const realSec = (e) => (Number(e.sec) || 0) - (Number(e.paused) || 0);

/**
 * 行の実測（秒）＝動いていた分＋「経過に入れる」にした止めた分。行をまたいで止めた時は、その行にかかる分だけ
 * @param {any[]} parts 足す item_end（redo.js） @param {number} planSec @param {any[]} stops 「経過に入れる」にした回
 */
export function measured(parts, planSec, stops) {
  let real = 0;
  let ms = 0;
  for (const e of parts) {
    const a = e.t - (Number(e.sec) || 0) * 1000;
    real += realSec(e);
    ms += stops.reduce((n, x) => n + Math.max(0, Math.min(e.t, x.to) - Math.max(a, x.from)), 0);
  }
  real = Math.round(real * 10) / 10;
  const all = Math.round(real * 10 + ms / 100) / 10;
  return ms && all <= (Number(planSec) || 0) * STOP_MAX_RATE ? all : real;
}

/** 「経過に入れる」にした止めた回 */
export const countedStops = (events) => stopsOf(events).filter((x) => x.count);

/** この回の終えた行（0秒以下も）：[{ addr, routine, short, t, sec }]。戻ってやり直した行は、1回目とやり直しと間の数秒の合計（redo.js） */
function endsOf(run) {
  const ev = liveEvents(run.events || []);
  if (ev.some((e) => e.k === 'nolearn')) return [];
  const wanted = new Set(ev.filter((e) => e.k === 'want').map((e) => e.item));
  const stops = countedStops(run.events);
  const cut = ev.findIndex((e) => (e.k === 'run_start' && e.short) || e.k === 'short'); // ここから短い版
  const out = [];
  for (const { item, start: s, end: e, parts } of redoOf(ev)) {
    if (!s || s.isPart || s.measure || s.sel || wanted.has(item)) continue;
    if (e.how !== 'done' && e.how !== 'next') continue;
    out.push({ addr: item, routine: s.routine, short: cut >= 0 && ev.indexOf(e) > cut, t: e.t, plan: Number(s.planSec) || 0, sec: measured(parts, s.planSec, stops) });
  }
  return out;
}

/** この回の数える行 */
export const samplesOf = (run) => endsOf(run).filter((x) => x.sec > 0);

/**
 * その行の秒が実際に書いてある所（flatten.js と同じ決まり：外側の上書き → 短い版の秒 → 行の sec）。
 * 返す物＝{ r: ルーティン, e: 行, over?: 上書きの道, short?: true }。直せない行は null
 * @param {Map<string, any>} routines @param {{ addr: string, routine: string, short: boolean }} x
 */
export function targetOf(routines, x) {
  const ids = x.addr.split('/');
  const path = ids.slice(1);
  let r = routines.get(ids[0]);
  let held = null;
  for (let i = 0; r && i < path.length - 1; i++) {
    const e = r.items.find((y) => y.id === path[i] && !y.del);
    const key = path.slice(i + 1).join('/');
    if (!held && e && e.sec && typeof e.sec === 'object' && Number.isInteger(e.sec[key])) held = { r: r.id, e: e.id, over: key };
    r = e && e.routine ? routines.get(e.routine) : null;
  }
  // 流れがもう無い（前のその日だけのルーティン）時は、記録の部品の id で引く
  if (!r || r.id !== x.routine) { r = routines.get(x.routine); held = null; }
  const id = path[path.length - 1];
  const it = r && r.items.find((y) => y.id === id && !y.del);
  if (!it || entryKind(it) !== 'item' || it.measure || it.kind) return null;
  if (held) return held;
  if (x.short && Number.isInteger(r.short?.sec?.[id])) return { r: r.id, e: id, short: true };
  return { r: r.id, e: id };
}

const keyOf = (t) => [t.r, t.e, t.over || '', t.short ? 's' : ''].join('|');

/** 直す所の今の秒（無くなっていれば null） */
export function secAt(r, t) {
  const e = r && r.items.find((y) => y.id === t.e && !y.del);
  const v = !e ? null : t.over ? e.sec?.[t.over] : t.short ? r.short?.sec?.[t.e] : e.sec;
  return Number.isInteger(v) ? v : null;
}

/**
 * 自動の直しに付ける印：元の印のすぐ後（+1ミリ秒）の時刻にする。今の時刻にすると、端末が知らない間に本人や Claude が
 * 直した物より新しく見えて、古い中身で上書きしてしまう（合わせ方は行まるごと＝core/merge.js）。
 * by は「端末-auto」：端末ごとに分けるので seq の比べが混ざらない。
 */
export function autoStamp(prev, st) {
  const t = Date.parse(String(prev?.at || ''));
  return { at: iso((Number.isFinite(t) ? t : 0) + 1), by: `${st.by}-auto`, seq: st.seq };
}

/** 秒を1つ書いた写し */
export function writeSec(r, t, sec, st) {
  if (t.short) return setHead(r, { short: { ...r.short, sec: { ...r.short.sec, [t.e]: sec } } }, autoStamp(r.stamp?.head, st));
  const e = r.items.find((y) => y.id === t.e);
  return setEntry(r, t.e, { sec: t.over ? { ...e.sec, [t.over]: sec } : sec }, autoStamp(e, st));
}

/** 実測の並び（古い順）→ 次の秒 */
export function nextSec(list) {
  const use = list.length < AVG_FROM ? list.slice(-1) : list.slice(-AVG_MAX);
  return Math.max(1, Math.round(use.reduce((a, b) => a + b, 0) / use.length));
}

/**
 * 終えた回（runId）の行の次の秒（変わらない行も）：[{ r, e, over?, short?, name, from, to }]。実測が0秒・短すぎる行は to: null
 * @param {any[]} runs 端末の記録の全部 @param {string} runId @param {Map<string, any>} routines
 */
export function rowsOf(runs, runId, routines) {
  const by = new Map();
  const now = new Map();
  const plans = new Map(); // 今回の、始めた時の予定
  for (const x of liveRuns(runs).filter((r) => r.run === runId).flatMap(endsOf)) {
    const t = targetOf(routines, x);
    if (t) plans.set(keyOf(t), Math.max(x.plan, plans.get(keyOf(t)) || 0));
  }
  for (const run of liveRuns(runs)) {
    for (const x of endsOf(run)) {
      const t = targetOf(routines, x);
      if (!t) continue;
      const k = keyOf(t);
      // その時の予定と今回の予定のどちらから見ても短すぎない物だけ（前に短く直ってしまった回も外れる）
      const sec = x.sec * SHORT_RATE < Math.max(x.plan, plans.get(k) || 0) ? 0 : x.sec;
      if (!by.has(k)) by.set(k, []);
      if (sec > 0) by.get(k).push(x);
      if (run.run === runId && !(sec <= 0 && now.get(k)?.x.sec > 0)) now.set(k, { t, x: { ...x, sec } });
    }
  }
  const out = [];
  for (const [k, { t, x }] of now) {
    const to = x.sec > 0 ? nextSec(by.get(k).sort((a, b) => a.t - b.t).map((y) => y.sec)) : null;
    const from = secAt(routines.get(t.r), t);
    if (from == null) continue;
    const id = x.addr.split('/').pop();
    const name = routines.get(x.routine)?.items.find((y) => y.id === id)?.name || id;
    out.push({ ...t, name, from, to });
  }
  return out;
}

/** 変わる行だけ */
export const changesOf = (runs, runId, routines) => rowsOf(runs, runId, routines).filter((x) => x.to != null && x.to !== x.from);

/**
 * 直しを当てたルーティン（変わった物だけ）。今の秒が want の側と違う行（その後に誰かが直した）は触らない。
 * @param {Record<string, any>} raw @param {any[]} rows @param {'to'|'from'} side 'to'＝直す・'from'＝戻す @param {() => any} stamp
 */
export function applyRows(raw, rows, side, stamp) {
  const docs = new Map();
  for (const x of rows) {
    const r = docs.get(x.r) || raw[x.r];
    if (secAt(r, x) !== (side === 'to' ? x.from : x.to)) continue;
    docs.set(x.r, writeSec(r, x, x[side], stamp()));
  }
  return [...docs.values()];
}

/** その行に今付いている印（文字列）。後から誰かが直したかを見分ける */
export function markOf(r, t) {
  const s = (t.short ? r?.stamp?.head : r?.items.find((y) => y.id === t.e)) || {};
  return [s.at, s.by, s.seq].join('|');
}

/** 直した後の印を行に控える（docs＝いま直したルーティン） */
export const withMarks = (raw, docs, rows) => rows.map((x) => ({ ...x, mark: markOf(docs.find((d) => d.id === x.r) || raw[x.r], x) }));

/**
 * 止めた時間の答えが変わった時の計算し直し。from（この回の前の秒）は変えず、to だけを今の答えの結果にする。
 * この回の後に誰かが直した行（秒か印が控えと違う）は、控えごとそのまま。
 * @param {any[]} prev 前の計算の行（変わらなかった行も） @param {any[]} now rowsOf の今の答え @param {Record<string, any>} raw @param {() => any} stamp
 * @returns {{ rows: any[], docs: any[] } | null} 何も変わらなければ null
 */
export function relearn(prev, now, raw, stamp) {
  const ours = new Set();
  const next = prev.map((p) => {
    const n = now.find((x) => keyOf(x) === keyOf(p));
    if (!n || secAt(raw[p.r], p) !== p.to || (p.mark && p.mark !== markOf(raw[p.r], p))) return p;
    ours.add(keyOf(p));
    return { ...p, to: n.to ?? p.from };
  });
  const diff = next.map((x, i) => ({ ...x, from: prev[i].to })).filter((x) => x.to !== x.from);
  if (!diff.length) return null;
  const docs = applyRows(raw, diff, 'to', stamp);
  const marked = withMarks(raw, docs, next);
  return { rows: next.map((x, i) => (ours.has(keyOf(x)) ? marked[i] : x)), docs };
}
