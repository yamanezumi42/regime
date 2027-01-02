// @ts-check
// ポモドーロの「電験を待つ」（SPEC §3-14・連動_電験.md）。置き場とのやりとりは部品へ渡す ctx.remote だけ。
// 勉強の流れで集中の1回目に来たら一時停止で待ち、denken/now.json を15秒おきと画面に戻った時に見る。
// まだ使っていない session で開いていれば集中を始める。来なくても手で始められる（待ちのボタン・本体の再開）。
// 待っていない時（ポモドーロが動いている間）に来た新しい session は使わない（次の待ちまで見ない）。
import { NOW_PATH, POLL_MS, newSession, dirsBetween, activeSec, pomoWindow } from '../../core/denken.js';

const SEEN = 'denken:seen';

/** 出来事の中の、待ち（wait）と始め（go） */
const pe = (st, ev) => (st?.events || []).filter((e) => e.k === 'part' && e.part === 'pomodoro' && e.ev === ev);

/** 今待っている項目の住所（無ければ null）：待ちの印があり、始めの印が無く、今の項目がその項目 */
export function pendingWait(st) {
  if (!st || st.done) return null;
  const w = pe(st, 'wait').at(-1);
  if (!w || pe(st, 'go').some((g) => g.t >= w.t)) return null;
  return st.steps?.[st.idx]?.addr === w.item ? w.item : null;
}

/** 待っている間に前へ別の行を入れて（core/add_row.js）戻ってきたか、消してから戻したか（core/drop_row.js）：もう一度待つ */
const back = (st, item) => { const e = pendingWait(st) === item && st.events.filter((x) => (x.k === 'item_end' || x.k === 'undrop') && x.item === item).at(-1); return !!e && (e.how === 'hold' || e.k === 'undrop'); };

/** 置き場の now.json を見て、使える session を返す（無ければ null） */
export async function checkNow(ctx) {
  if (!ctx?.remote?.ready?.()) return null;
  const r = await ctx.remote.read(NOW_PATH);
  if (!r || r.status !== 200) return null;
  return newSession(r.json, ctx.clock.now(), ctx.store.get(SEEN) || []);
}

function markSeen(ctx, s) {
  const seen = (ctx.store.get(SEEN) || []).filter((x) => x !== s).slice(-30);
  ctx.store.set(SEEN, [...seen, s]);
}

/** @type {Map<string, any>} 出来事のファイルは書き換えられないので、読んだ物は覚えておく */
const files = new Map();

/** その間に実際に解いていた秒。読めなければ null、ファイルが1つも無ければ { sec: 0, n: 0 } */
export async function measure(ctx, from, to) {
  if (!ctx?.remote?.ready?.()) return null;
  const got = [];
  for (const dir of dirsBetween(from, to)) {
    const list = await ctx.remote.list(dir);
    for (const f of list || []) {
      if (f.type !== 'file' || !/\.json$/.test(f.name)) continue;
      if (!files.has(f.path)) {
        const r = await ctx.remote.read(f.path);
        if (!r || r.status !== 200 || !r.json) continue;
        files.set(f.path, r.json);
      }
      got.push(files.get(f.path));
    }
  }
  return { sec: activeSec(got, from, to), n: got.length };
}

/**
 * 待ちの係。ctx＝部品へ渡す物（remote・store・clock・record・pause・resume・state・bus）
 * @param {any} ctx
 */
export function makeWaiter(ctx) {
  let timer = null;
  let busy = false;
  let measuring = '';

  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  /** 1回見る。始めたら true */
  async function poll() {
    const st = ctx.state();
    const item = pendingWait(st);
    if (!item) { stop(); return false; }
    if (busy) return false;
    busy = true;
    try {
      const s = await checkNow(ctx).catch(() => null);
      if (!s || pendingWait(ctx.state()) !== item) return false;
      markSeen(ctx, s);
      ctx.record({ part: 'pomodoro', ev: 'go', how: 'denken', session: s, item });
      ctx.resume();
      stop();
      return true;
    } finally { busy = false; }
  }

  function ensure() {
    if (timer || !pendingWait(ctx.state())) return;
    timer = setInterval(() => { poll(); }, POLL_MS);
    timer?.unref?.();
    poll();
  }

  /** 集中の1回目に来た時：この流れでまだ待っていなければ、止めて待つ */
  function begin(item) {
    const st = ctx.state();
    if (!st || st.done || st.steps[st.idx]?.addr !== item || (pe(st, 'wait').length && !back(st, item))) return false;
    if (!ctx.remote?.ready?.()) return false;
    ctx.pause();
    ctx.record({ part: 'pomodoro', ev: 'wait', item });
    ensure();
    return true;
  }

  /** 手で始める（待ちのボタン・本体の再開） */
  function byHand(how = 'hand') {
    const st = ctx.state();
    const item = pendingWait(st);
    if (!item) return false;
    ctx.record({ part: 'pomodoro', ev: 'go', how, item });
    if (st.pausedAt != null) ctx.resume();
    stop();
    return true;
  }

  /** 実際に解いていた分を測って記録へ（変わった時だけ）。結果の画面に知らせる */
  async function refresh(st = ctx.state()) {
    const w = pomoWindow(st);
    if (!w || !st || measuring === st.run) return null;
    measuring = st.run;
    try {
      const m = await measure(ctx, w.from, w.to).catch(() => null);
      if (!m || !m.n) return m;
      const cur = ctx.state();
      if (!cur || cur.run !== st.run) return m;
      const last = pe(cur, 'active').at(-1);
      if (!last || last.sec !== m.sec) {
        ctx.record({ part: 'pomodoro', ev: 'active', sec: m.sec, files: m.n, from: w.from, to: w.to });
        ctx.bus?.emit('rows');
      }
      return m;
    } finally { measuring = ''; }
  }

  return { poll, ensure, begin, byHand, refresh, stop, pending: () => pendingWait(ctx.state()) };
}
