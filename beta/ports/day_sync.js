// @ts-check
// その日だけのルーティンの読み係（2026-12-22）。置き場＝非公開 regime-records の routines/*.json（core/day.js）。
// 起動時とホームに戻った時に読む：一覧（1回）→ 版（sha）が変わった物だけ中身を読む。
// 読めない時（通信なし・鍵なし）は前に読んだ物（store 'days:docs'）のまま。エラーで止めない。
import { DAY_DIR } from '../core/day.js';

/**
 * @param {{ store: any, remote: any }} o
 */
const RETRY = 3;

export function makeDays(o) {
  /** @returns {Record<string, { sha: string, doc: any }>} path → 版と中身 */
  const cache = () => o.store.get('days:docs') || {};
  let busy = null;

  /** 読み直す。{ status, changed }（status -1＝鍵なし・0＝通信なし） */
  function pull() {
    if (busy) return busy;
    busy = (async () => {
      if (!o.remote.ready()) return { status: -1, changed: false };
      let list;
      try { list = await o.remote.list(DAY_DIR); } catch { return { status: 0, changed: false }; }
      const files = list.filter((x) => x.type === 'file' && /\.json$/.test(x.name));
      if (!files.length) return { status: 200, changed: false }; // 空・読めない（401 等）は前の物のまま
      const old = cache();
      const next = {};
      let changed = Object.keys(old).some((p) => !files.some((x) => x.path === p));
      await Promise.all(files.map(async (x) => {
        if (old[x.path] && x.sha && old[x.path].sha === x.sha) { next[x.path] = old[x.path]; return; }
        try {
          const r = await o.remote.read(x.path);
          if (r.status === 200 && r.json) { next[x.path] = { sha: r.sha || x.sha || '', doc: r.json }; changed = true; return; }
        } catch { /* 通信なし */ }
        if (old[x.path]) next[x.path] = old[x.path];
      }));
      if (changed) o.store.set('days:docs', next);
      return { status: 200, changed };
    })().finally(() => { busy = null; });
    return busy;
  }

  // 左へスライドして削除（2026-12-22 本人）：hidden: true を書く。書けない時は溜め（store 'days:hide'）に残して後で送る
  const queue = () => /** @type {string[]} */ (o.store.get('days:hide') || []);
  let sending = null;

  /** 溜めた削除を送る：読む → hidden: true → 読んだ版（sha）を添えて書く。間に書かれた（409/422）時は読み直す */
  function flush() {
    if (sending) return sending;
    sending = (async () => {
      if (!queue().length) return { status: 0 };
      if (!o.remote.ready()) return { status: -1 };
      let status = 0;
      for (const id of queue()) {
        const path = `${DAY_DIR}/${id}.json`;
        let done = false;
        for (let i = 0; i < RETRY && !done; i++) {
          let r;
          try { r = await o.remote.read(path); } catch { r = { status: 0 }; }
          status = r.status;
          if (r.status === 404) { done = true; break; } // 無い＝消す物が無い
          if (r.status !== 200 || !r.json) break;
          const doc = { ...r.json, hidden: true };
          let w;
          try { w = await o.remote.write(path, doc, r.sha, `phone day hide ${id}`); } catch { w = { ok: false, status: 0 }; }
          status = w.status;
          if (w.ok) {
            done = true;
            const c = cache();
            c[path] = { sha: w.sha || '', doc };
            o.store.set('days:docs', c);
          } else if (w.status !== 409 && w.status !== 422) break;
        }
        if (done) o.store.set('days:hide', queue().filter((x) => x !== id));
        else break;
      }
      return { status };
    })().finally(() => { sending = null; });
    return sending;
  }

  return {
    pull, flush,
    /** 前に読んだ中身の全部（まだ送っていない削除は hidden にして返す） */
    docs: () => {
      const hide = new Set(queue());
      const c = cache(); // 置き場のファイル名の順（読んだ順に入れているので、そのままだと開くたびに並びが変わる）
      return Object.keys(c).sort().map((p) => c[p]).map((x) => (hide.has(x.doc?.id) ? { ...x.doc, hidden: true } : x.doc));
    },
    /** その日だけのルーティンを隠す（端末ではすぐ消え、置き場へは送れた時に） */
    hide(id) {
      if (!queue().includes(id)) o.store.set('days:hide', [...queue(), id]);
      return flush();
    },
    pending: () => queue().length,
  };
}
