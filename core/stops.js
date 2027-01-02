// @ts-check
// 止めていた時間（2027-01-01 本人）：止めた回の一覧・経過に入れない回を引いた結果・答えの出来事。
// 回は記録の pause → resume（再開せずに終えたら run_end）から出す。落ちた後の再開は restore の from（止まった時刻）から。
// from の無い restore（2027-01-01 より前の記録）は止まった時刻が分からないので、回に数えない。
// ＋の窓を開いていた間（pause に by: 'add'・add_row.js）と、切れ目で選んでいた間（by: 'ask'・ask.js）は add: true の回＝聞かない・経過に入れない。
// 答え＝{ t, k: 'stop', item, from, to, sec, count, text }。1つが「その回の今の姿」を丸ごと持ち、後から足した方が勝つ。
// count＝経過に入れる（true）／入れない（false）。答えの無い回は「入れない」（本人決定）。
import { summary } from './runner.js';
import { foldHold } from './summary.js';
import { liveEvents } from './select.js';
import { iso } from './log.js';
import { restMs } from './rest.js';

/** これより短い回（ミリ秒）は回に数えない（押し間違い） */
export const MIN_STOP_MS = 1000;
/** この長さ（ミリ秒）から結果の画面で聞く。短い回は聞かないだけで、記録に残り「入れない」で引く（2027-01-01 本人） */
export const ASK_STOP_MS = 10_000;

/** 部品が止めた待ち（ポモドーロが電験アプリの開始を待つ）か。本人が止めた回ではない */
const isPartWait = (next) => !!next && next.k === 'part' && next.ev === 'wait';

/**
 * 止めた回の一覧（古い順）
 * @param {any[]} events
 * @returns {{ from: number, to: number, sec: number, item: string, count: boolean, text: string, add?: boolean }[]}
 */
export function stopsOf(events) {
  const evs = events || [];
  const out = [];
  let item = '';
  let rest = false; // 休憩の間は、止めても回に数えない
  /** @type {{ from: number, item: string, part: boolean, add?: boolean } | null} */
  let open = null;
  let part = false; // 窓を開く前の回が、部品の待ちだったか
  const shut = (t) => {
    if (open && !open.part && t - open.from >= MIN_STOP_MS) out.push({ from: open.from, to: t, sec: Math.round((t - open.from) / 1000), item: open.item, count: false, text: '', ...(open.add ? { add: true } : {}) });
    open = null;
  };
  let paused = false;
  evs.forEach((e, i) => {
    if (e.k === 'pause' || (e.k === 'restore' && e.from)) paused = true; else if (e.k === 'resume' || e.k === 'reopen') paused = false;
    if (e.k === 'rest_start') { shut(e.t); rest = true; }
    else if (e.k === 'rest_end') { rest = false; if (paused) open = { from: e.t, item, part: false }; }
    else if (rest) return;
    else if (e.k === 'item_start') { item = e.item; if (open && open.from === e.t) open.item = item; } // 休憩を止めたまま次の行へ
    else if (e.k === 'pause' && (e.by === 'add' || e.by === 'ask')) { part = !!open?.part; shut(e.t); open = { from: e.t, item, part: false, add: true }; }
    else if (e.k === 'pause' && open?.add) { shut(e.t); open = { from: e.t, item, part }; }
    else if (e.k === 'pause' && !open) open = { from: e.t, item, part: isPartWait(evs[i + 1]) };
    else if (e.k === 'restore' && !open && e.from) open = { from: Date.parse(e.from), item: e.item, part: false };
    else if (e.k === 'resume' || e.k === 'run_end' || e.k === 'run_break') shut(e.t);
  });
  for (const e of evs) {
    const s = e.k === 'stop' ? out.find((x) => x.from === Date.parse(e.from)) : null;
    if (s) { s.count = e.count === true; s.text = e.text || ''; }
  }
  return out;
}

/** 結果の画面で聞く回：10秒以上で、まだ答えていない物（sec は丸めてあるので、時刻の差で比べる） */
export function askStops(events) {
  return stopsOf(events).filter((s) => !s.text && !s.add && s.to - s.from >= ASK_STOP_MS);
}

/** 答え・入れる／入れないの出来事の中身（時刻 t は足す時に付く） */
export function stopEvent(s, change = {}) {
  const x = { ...s, ...change };
  return { k: 'stop', item: x.item, from: iso(x.from), to: iso(x.to), sec: x.sec, count: !!x.count, text: x.text };
}

/** 結果の一覧（runner の summary）から、経過に入れない回を引く。合計も行の秒も同じ決まり */
export function stopSummary(st) {
  const s = summary(st);
  const off = stopsOf(st.events).filter((x) => !x.count);
  if (!off.length) return { ...s, rows: foldHold(s.rows) };
  const cut = (a, b) => off.reduce((n, x) => n + Math.max(0, Math.min(b, x.to) - Math.max(a, x.from)), 0);
  const ends = liveEvents(st.events).filter((e) => e.k === 'item_end'); // summary の rows と同じ並び
  const rows = s.rows.map((r, i) => {
    const ms = cut(ends[i].t - r.sec * 1000, ends[i].t);
    return ms ? { ...r, sec: Math.max(0, Math.round(r.sec * 10 - ms / 100) / 10) } : r;
  });
  const a = st.events.find((e) => e.k === 'run_start');
  const b = [...st.events].reverse().find((e) => e.k === 'run_end');
  return { ...s, rows: foldHold(rows), actual: a && b ? Math.round((b.t - a.t - cut(a.t, b.t) - restMs(st.events)) / 1000) : s.actual };
}
