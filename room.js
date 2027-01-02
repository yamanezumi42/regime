// @ts-check
// 素材と部屋をアプリにつなぐ係（計算は core/loot.js・core/room.js、読み書きは ports/room_sync.js・2027-01-01）。大元のスイッチ＝flags.js の room。
// 動いている間は1秒おきに tick（実行の画面）、流れの外では settle（今日と昨日の記録をもう一度見る＝もれても後で入る・二重には入らない）。
import { drops, kindOfDrop } from './core/loot.js';
import { piecesOf, costOf, canMake, lackOf, gotIn, newlyReady, tally } from './core/room.js';
import { logicalDay } from './core/plan.js';
import { makeRoomSync } from './ports/room_sync.js';

const BACK_MS = 2 * 24 * 3600_000; // 見直す記録の幅
const KEEP_MS = 4 * 24 * 3600_000; // 回を始めた時の残りを持っておく長さ

/** @param {any} app @param {any} table data/room.json */
export function makeRoom(app, table) {
  const { store } = app;
  const sync = makeRoomSync({ store, remote: app.recRemote, path: app.beta ? 'room/beta.json' : 'room/room.json', onChange: () => app.bus.emit('room') });
  const mats = table.mats.map((m) => m.id);
  const series = table.series[0]; // 今のシリーズ（後で選べる形に）
  const pieces = piecesOf(table);
  const idOf = (k) => `${k}:${app.clock.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let at = 0;
  /** @type {any} */
  let later = 0;

  /** 1回の流れを数えて、まだ入っていない素材を入れる。now＝動いている途中 */
  function count(r, start, now) {
    const runs = store.get('room:runs') || {};
    if (!runs[r.run]) {
      for (const k of Object.keys(runs)) if (start - runs[k].at > KEEP_MS) delete runs[k];
      runs[r.run] = { at: start, left: store.get('room:left') };
      store.set('room:runs', runs);
    }
    const { ids, left } = drops(r, runs[r.run].left, table, now);
    const fresh = ids.filter((id) => !sync.has(id));
    for (const id of fresh) sync.add({ id, act: 'get', mat: kindOfDrop(id, mats, lackOf(sync.doc(), series.pieces), table.bias), ...app.stamp() });
    if (fresh.length || now == null) store.set('room:left', left);
  }

  const live = () => { const st = app.session?.state; return st && !st.done && !st.solo ? st : null; };

  function settle() {
    const now = app.clock.now();
    const mine = live()?.run;
    const t0 = (r) => r.events[0]?.t || 0;
    const list = app.history.runs().filter((r) => r.run !== mine && now - t0(r) < BACK_MS && logicalDay(t0(r)) >= table.from);
    for (const r of list.sort((a, b) => t0(a) - t0(b))) count(r, t0(r));
  }

  return {
    table, series, pieces, mats, sync, settle,
    doc: sync.doc,
    cost: (p) => costOf(sync.doc(), p),
    ready: (p) => canMake(sync.doc(), p),
    got: (run) => gotIn(sync.doc(), run),
    fresh: (run) => newlyReady(sync.doc(), series.pieces, run),
    img: (p) => `img/room/${series.id}/${p.id}.webp`,
    icon: (m) => `img/room/mat/${m}.webp`,
    name: (m) => table.mats.find((x) => x.id === m)?.name || m,
    /** 開いた時：置き場を読む → 今日と昨日の記録を見る → 送る */
    start() {
      const go = () => { try { settle(); } catch (e) { console.error(e); } };
      go();
      return sync.pull().then(() => { go(); app.osewa?.begin(); return sync.flush(); });
    },
    /** 実行の画面から毎こま呼ぶ（中で1秒おきにする） */
    tick(force = false) {
      const st = app.session?.state;
      const now = app.clock.now();
      if (!st || st.solo || (!force && Math.abs(now - at) < 1000)) return;
      at = now;
      count(st, st.startedAt, st.done ? undefined : now);
    },
    make(p) {
      if (!canMake(sync.doc(), p)) return false;
      sync.add({ id: idOf('m'), act: 'make', piece: p.id, cost: costOf(sync.doc(), p), ...app.stamp() });
      sync.flush();
      return true;
    },
    swap(from, to) {
      const stock = sync.doc().stock;
      if (from.length !== 2 || ![...from, to].every((m) => mats.includes(m)) || !Object.entries(tally(from)).every(([m, n]) => (stock[m] || 0) >= n)) return false;
      sync.add({ id: idOf('s'), act: 'swap', from, to, ...app.stamp() });
      sync.flush();
      return true;
    },
    put(p, x, y) { sync.add({ id: idOf('p'), act: 'put', piece: p.id, x, y, ...app.stamp() }); clearTimeout(later); later = setTimeout(() => sync.flush(), 4000); } // 続けて動かした分は1回で送る,
  };
}
