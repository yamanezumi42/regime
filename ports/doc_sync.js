// @ts-check
// 直した物を置き場へ書く係（SPEC §5-7-3）。端末ではすぐその値で動き、送る時は
// 置き場のファイルを読む → 1件ごとに合わせる（core/merge.js）→ 読んだ版（sha）を添えて書く。
// 間に誰かが書いていた（409/422）時は読み直して合わせ直す。送れなかった物は残して次の機会に。
// 端末の写し（store の key）は送った後も持っておく：置き場の配信（Pages）が遅れて古い物を返しても、
// 起動時に合わせ直せば新しい方が残る。

const RETRY = 5; // 記録・タスクと同じ置き場へ同時に書くと 409 が出るので、少しずつ間を空けて読み直す

/**
 * @param {{ store: any, key: string, remote: any, pathOf: (id: string) => string,
 *   merge: (id: string, a: any, b: any) => any, msg?: (id: string) => string, onChange?: () => void,
 *   delayMs?: number, timer?: (fn: Function, ms: number) => any, wait?: (ms: number) => Promise<any> }} o
 */
export function makeDocSync(o) {
  const docs = () => o.store.get(o.key) || {};
  const dirty = () => /** @type {string[]} */ (o.store.get(`${o.key}:dirty`) || []);
  let busy = null;
  let pending = null;
  let last = { status: 0 };

  function put(id, doc) {
    const d = docs();
    d[id] = doc;
    o.store.set(o.key, d);
    const ds = dirty();
    if (!ds.includes(id)) { ds.push(id); o.store.set(`${o.key}:dirty`, ds); }
    o.onChange?.();
    later();
  }

  function later() {
    if (!o.timer) return;
    if (pending) return;
    pending = o.timer(() => { pending = null; flush(); }, o.delayMs ?? 1500);
  }

  async function one(id) {
    for (let i = 0; i < RETRY; i++) {
      const local = docs()[id];
      const snap = JSON.stringify(local);
      const cur = await o.remote.read(o.pathOf(id));
      if (cur.status !== 200 && cur.status !== 404) return cur.status;
      const merged = cur.status === 200 ? o.merge(id, cur.json, local) : local;
      const w = await o.remote.write(o.pathOf(id), merged, cur.sha, o.msg ? o.msg(id) : `edit ${id}`);
      if (w.ok) {
        const d = docs();
        // 送っている間にまた直していたら、その直しも残して次にもう一度送る（1＝まだ残っている）
        const changed = JSON.stringify(d[id]) !== snap;
        d[id] = changed ? o.merge(id, merged, d[id]) : merged;
        o.store.set(o.key, d);
        return changed ? 1 : w.status;
      }
      if (w.status !== 409 && w.status !== 422) return w.status;
      await o.wait?.(300 * (i + 1));
    }
    return 409;
  }

  function flush() {
    if (busy) return busy;
    busy = (async () => {
      if (!o.remote.ready()) { last = { status: -1 }; return last; }
      const ids = [...dirty()];
      let status = 0;
      for (const id of ids) {
        let s;
        try { s = await one(id); } catch { s = 0; }
        status = s;
        if (s === 200 || s === 201) o.store.set(`${o.key}:dirty`, dirty().filter((x) => x !== id));
        else if (s === 1) later();
        else break;
      }
      last = { status };
      o.onChange?.();
      return last;
    })().finally(() => { busy = null; });
    return busy;
  }

  return {
    put, flush,
    get: (id) => docs()[id],
    all: docs,
    dirtyCount: () => dirty().length,
    get last() { return last; },
    /** 置き場から読んだ物と端末の写しを合わせて返す（起動時） */
    overlay(id, fetched) {
      const mine = docs()[id];
      return mine === undefined ? fetched : o.merge(id, fetched, mine);
    },
  };
}
