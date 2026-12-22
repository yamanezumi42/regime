// @ts-check
// その日だけのルーティンの読み係（2026-12-22）。置き場＝非公開 regime-records の routines/*.json（core/day.js）。
// 起動時とホームに戻った時に読む：一覧（1回）→ 版（sha）が変わった物だけ中身を読む。
// 読めない時（通信なし・鍵なし）は前に読んだ物（store 'days:docs'）のまま。エラーで止めない。
import { DAY_DIR } from '../core/day.js';

/**
 * @param {{ store: any, remote: any }} o
 */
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

  return {
    pull,
    /** 前に読んだ中身の全部 */
    docs: () => Object.values(cache()).map((x) => x.doc),
  };
}
