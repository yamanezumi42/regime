// @ts-check
// Google カレンダーの写し（SPEC §3-16・§6-11 乙）。アプリは Google に直接つながず、非公開の置き場
// regime-records の calendar/events.json だけを読む・書く（Google との合わせは regime-records の Actions が30分おき）。
// 写しは端末にも持つ（電波なしでも出す）。アプリで足した・消した1件は送るまで端末に溜める。
import { mergeEvents } from '../core/cal.js';

const PATH = 'calendar/events.json';
const K_DOC = 'gcal:doc';
const K_MINE = 'gcal:mine';

/**
 * @param {{ remote: any, store: { get: (k: string) => any, set: (k: string, v: any) => any }, onChange?: () => void }} o
 */
export function makeGcal(o) {
  const mine = () => /** @type {any[]} */ (o.store.get(K_MINE) || []);
  const doc = () => o.store.get(K_DOC) || { schema: 1, items: [] };
  let busy = false;

  /** 置き場の写し＋まだ送っていない分 */
  function items() { return mergeEvents(doc().items || [], mine()); }

  async function pull() {
    if (!o.remote || !o.remote.ready()) return false;
    const r = await o.remote.read(PATH);
    if (r.status !== 200 || !r.json) return false;
    o.store.set(K_DOC, r.json);
    o.onChange?.();
    return r.sha;
  }

  /** 溜めた分を置き場へ（ぶつかったら読み直して1件ごとに合わせ、3回まで） */
  async function flush() {
    if (busy || !mine().length || !o.remote || !o.remote.ready()) return false;
    busy = true;
    try {
      for (let i = 0; i < 3; i++) {
        const r = await o.remote.read(PATH);
        if (r.status !== 200 && r.status !== 404) return false;
        const base = r.json || { schema: 1, items: [] };
        const sent = mine();
        const next = { ...base, schema: base.schema || 1, items: mergeEvents(base.items || [], sent) };
        const w = await o.remote.write(PATH, next, r.sha, 'calendar: app');
        if (w.ok) {
          o.store.set(K_DOC, next);
          const ids = new Set(sent.map((x) => `${x.id}@${x.seq}`));
          o.store.set(K_MINE, mine().filter((x) => !ids.has(`${x.id}@${x.seq}`)));
          o.onChange?.();
          return true;
        }
        if (w.status !== 409 && w.status !== 422) return false;
      }
      return false;
    } catch { return false; } finally { busy = false; }
  }

  /** 1件を足す・直す（同じ id は後の方が正） */
  function put(it) {
    o.store.set(K_MINE, [...mine().filter((x) => x.id !== it.id), it]);
    o.onChange?.();
    flush();
  }

  /** 何件かをまとめて足す・直す（送るのは1回） */
  function putAll(list) {
    if (!list.length) return;
    const ids = new Set(list.map((x) => x.id));
    o.store.set(K_MINE, [...mine().filter((x) => !ids.has(x.id)), ...list]);
    o.onChange?.();
    flush();
  }

  return { items, pull, flush, put, putAll, pending: () => mine().length };
}
