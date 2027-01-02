// @ts-check
// 端末で直したルーティンの置き場（2027-01-01）＝非公開 regime-records の edits/routines/<id>.json（試し版は edits_beta/）。
// 書くのは doc_sync（model.js の pubSync）。ここは読む係：一覧（1回）→ 版（sha）が変わった物だけ中身を読み、端末に控える（store 'edits:docs'）。
// 読めない時（通信なし・鍵なし）は前に読んだ物のまま。
// もう1つ、送れない時の番号を live/sync.json に1つだけ書く係（画面では数しか分からないため。PC は tools/live.py sync で読む）。
import { iso } from '../core/log.js';

export const editsDir = (beta) => (beta ? 'edits_beta' : 'edits');

/** @param {{ store: any, remote: any, beta?: boolean, merge: (id: string, a: any, b: any) => any }} o */
export function makeEdits(o) {
  const dir = `${editsDir(o.beta)}/routines`;
  /** @returns {Record<string, { sha: string, doc: any }>} 'routines/<id>' → 版と中身 */
  const cache = () => o.store.get('edits:docs') || {};
  let busy = null;

  async function read() {
    if (!o.remote.ready() || !o.remote.list) return false;
    let list;
    try { list = await o.remote.list(dir); } catch { return false; }
    const files = list.filter((x) => x.type === 'file' && /\.json$/.test(x.name));
    if (!files.length) return false; // 空・読めないは前の物のまま
    const old = cache();
    const next = {};
    let changed = Object.keys(old).length !== files.length;
    await Promise.all(files.map(async (x) => {
      const id = `routines/${x.name.slice(0, -5)}`;
      if (old[id]) next[id] = old[id];
      if (old[id] && x.sha && old[id].sha === x.sha) return;
      try {
        const r = await o.remote.read(x.path);
        if (r.status === 200 && r.json) { next[id] = { sha: r.sha || '', doc: r.json }; changed = true; }
      } catch { /* 通信なし */ }
    }));
    if (changed) o.store.set('edits:docs', next);
    return changed;
  }

  return {
    pull() { busy = busy || read().finally(() => { busy = null; }); return busy; },
    /** 公開の部品に、置き場の直しを合わせて返す */
    overlay(id, fetched) {
      const e = cache()[id];
      return e ? o.merge(id, fetched, e.doc) : fetched;
    },
  };
}

/**
 * 送りの様子を置き場へ。書くのは「断られた番号が変わった時」と「直った時」だけ（初めの1回も書く）。
 * @param {any} app @param {{ remote: any, syncs: Record<string, any> }} io
 */
export function makeSyncNote(app, io) {
  const path = `live/sync${app.beta ? '_beta' : ''}.json`;
  const wait = new Set([0, 1, -1]); // まだ送っていない・通信なし・鍵なし＝番号が出ていない
  let busy = false;
  return async function tell() {
    const all = Object.entries(io.syncs).map(([k, s]) => [k, { left: s.dirtyCount(), status: s.last.status }]);
    if (busy || !io.remote.ready() || all.every(([, x]) => wait.has(x.status))) return;
    if (all.some(([, x]) => x.left && wait.has(x.status))) return;
    const sig = all.map(([k, x]) => `${k}:${x.left && x.status >= 300 ? x.status : 'ok'}`).join(' ');
    if (sig === app.store.get('sync:said')) return;
    busy = true;
    try {
      const doc = { schema: 1, at: iso(app.clock.now()), app: app.version?.ver || '', device: app.settings.device, records: app.outbox?.count?.() ?? null, ...Object.fromEntries(all) };
      const r = await io.remote.read(path);
      const w = await io.remote.write(path, doc, r.sha, 'phone sync');
      if (w.ok) app.store.set('sync:said', sig);
    } catch { /* 次の機会に */ } finally { busy = false; }
  };
}
