// @ts-check
// 部屋の持ち物の読み書き係（2027-01-01）。やり方は tasks_sync.js と同じ：端末の操作の溜め（store 'room:ops'）→
// 置き場を読む → 1件ずつ当てる（core/room.js）→ 読んだ版（sha）を添えて書く。409/422 は読み直して当て直す。
// 端末の写し（'room:doc'）は置き場から読んだ物。画面に出すのは「写し＋まだ送っていない操作」。通信なしでも動く。
import { applyOps, emptyDoc } from '../core/room.js';

const RETRY = 4;

/** @param {{ store: any, remote: any, path: string, onChange?: () => void }} o */
export function makeRoomSync(o) {
  const ops = () => /** @type {any[]} */ (o.store.get('room:ops') || []);
  /** @type {any} */
  let view = null; // 今の姿（変わった時だけ計算し直す）
  /** @type {Promise<any>|null} */
  let busy = null;
  let last = { status: 0 };
  const changed = () => { view = null; o.onChange?.(); };
  const read = async () => { try { return await o.remote.read(o.path); } catch { return { status: 0, json: null, sha: null }; } };

  async function send() {
    if (!ops().length) return { status: 0 };
    if (!o.remote.ready()) return { status: -1 };
    let status = 0;
    for (let i = 0; i < RETRY; i++) {
      const snap = ops();
      const cur = await read();
      status = cur.status;
      if (cur.status !== 404 && !(cur.status === 200 && cur.json)) break; // 404＝まだ無い（初めて）
      const next = applyOps(cur.json || o.store.get('room:doc') || emptyDoc(), snap);
      let w;
      try { w = await o.remote.write(o.path, next, cur.sha, `${snap[0].by || 'phone'} room ${snap.length}`); } catch { w = { ok: false, status: 0 }; }
      status = w.status;
      if (w.ok) {
        const sent = new Set(snap.map((x) => x.id));
        o.store.set('room:doc', next);
        o.store.set('room:ops', ops().filter((x) => !sent.has(x.id)));
        changed();
        break;
      }
      if (w.status !== 409 && w.status !== 422) break;
    }
    return { status };
  }

  const doc = () => (view ||= applyOps(o.store.get('room:doc') || emptyDoc(), ops()));
  return {
    doc,
    pending: () => ops().length,
    get last() { return last; },
    has: (id) => doc().log.some((e) => e.id === id),
    async pull() {
      if (!o.remote.ready()) return { status: -1 };
      const r = await read();
      if (r.status === 200 && r.json) { o.store.set('room:doc', r.json); changed(); }
      return { status: r.status };
    },
    /** 溜めを送る。送っている途中なら、その終わりを待つ */
    flush() { return (busy ||= send().then((r) => (last = r)).finally(() => { busy = null; })); },
    /** 操作を1つ溜める。まだ送っていない置き場所は、同じ家具の新しい物だけ残す */
    add(op) {
      o.store.set('room:ops', [...ops().filter((x) => !(op.act === 'put' && x.act === 'put' && x.piece === op.piece)), op]);
      changed();
    },
  };
}
