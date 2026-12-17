// @ts-check
// タスクの読み書き係（2026-12-17）。正本＝非公開 regime-records の tasks/tasks.json（Claude は tools/task.py で読み書きする）。
// 端末で押したチェックは操作の溜め（store 'tasks:ops'）に入れ、送る時に「置き場を読む → 操作を1件ずつ当てる（core/tasks.js）→ 読んだ版（sha）を添えて書く」。
// 間に誰かが書いた（409/422）時は読み直して当て直す。送れなかった操作は残して次に送る（記録の溜めと同じ考え方）。
// 端末の写し（store 'tasks:doc'）は置き場から読んだ物だけ。画面に出すのは「写し＋まだ送っていない操作」。
import { applyOps } from '../core/tasks.js';

export const TASKS_PATH = 'tasks/tasks.json';
const RETRY = 3;

/**
 * @param {{ store: any, remote: any, stamp: () => { at: string, by: string, seq: number }, onChange?: () => void }} o
 */
export function makeTasks(o) {
  const ops = () => /** @type {any[]} */ (o.store.get('tasks:ops') || []);
  const base = () => o.store.get('tasks:doc') || null;
  let busy = null;
  let last = { status: 0 };
  const changed = () => o.onChange?.();

  /** 置き場から読み直して写しにする（開いた時） */
  async function pull() {
    if (!o.remote.ready()) return { status: -1 };
    let r;
    try { r = await o.remote.read(TASKS_PATH); } catch { return { status: 0 }; }
    if (r.status === 200 && r.json) { o.store.set('tasks:doc', r.json); changed(); }
    return { status: r.status };
  }

  /** まだ送っていない操作を全部送る */
  function flush() {
    if (busy) return busy;
    busy = (async () => {
      if (!ops().length) return (last = { status: 0 });
      if (!o.remote.ready()) return (last = { status: -1 });
      let status = 0;
      for (let i = 0; i < RETRY; i++) {
        const snap = ops();
        let cur;
        try { cur = await o.remote.read(TASKS_PATH); } catch { cur = { status: 0 }; }
        if (cur.status !== 200 || !cur.json) { status = cur.status; break; }
        const next = applyOps(cur.json, snap);
        let w;
        try { w = await o.remote.write(TASKS_PATH, next, cur.sha, `${snap[0]?.by || 'phone'} tasks ${snap.length}`); } catch { w = { ok: false, status: 0 }; }
        status = w.status;
        if (w.ok) {
          const sent = new Set(snap.map((x) => `${x.id}|${x.act}|${x.at}`));
          o.store.set('tasks:ops', ops().filter((x) => !sent.has(`${x.id}|${x.act}|${x.at}`)));
          o.store.set('tasks:doc', next);
          break;
        }
        if (w.status !== 409 && w.status !== 422) break;
      }
      last = { status };
      changed();
      return last;
    })().finally(() => { busy = null; });
    return busy;
  }

  return {
    pull, flush,
    /** 画面に出す文書（写し＋まだ送っていない操作） */
    doc: () => { const b = base(); return b ? applyOps(b, ops()) : null; },
    pending: () => ops().length,
    get last() { return last; },
    /** チェックを押した：済み（done）か戻す（reopen） */
    mark(id, act) {
      const list = ops();
      list.push({ id, act, ...o.stamp() });
      o.store.set('tasks:ops', list);
      changed();
      flush();
    },
  };
}
