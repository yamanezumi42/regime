// @ts-check
// 記録のタブの読み係（2026-12-22）。置き場＝非公開 regime-records の summary/daily.json（PC の tools/daily_sum.py が書く・アプリは書かない）。
// 起動時とタブを開いた時に読む。端末の記録（local＝history.runs）で朝の準備の薬を済ませた日は、daily.json がまだ無くても薬の印を出す（2026-12-23）。
// 読めた物は端末に控え（store 'records:daily'）、読めない時（通信なし・鍵なし）は控えで出す。
import { DAILY_PATH, cleanDays, routineDid, withRoutine } from '../core/records.js';

/** @param {{ store: any, remote: any, onChange?: () => void, local?: () => any[], today?: () => string }} o */
export function makeRecords(o) {
  let busy = null;
  let sha = (o.store.get('records:daily') || {}).sha || '';

  /** 読み直す。{ status, changed }（status -1＝鍵なし・0＝通信なし） */
  function pull() {
    if (busy) return busy;
    busy = (async () => {
      if (!o.remote.ready()) return { status: -1, changed: false };
      let r;
      try { r = await o.remote.read(DAILY_PATH); } catch { return { status: 0, changed: false }; }
      if (r.status !== 200 || !r.json) return { status: r.status, changed: false };
      const changed = !sha || r.sha !== sha;
      if (changed) {
        sha = r.sha || '';
        o.store.set('records:daily', { sha, doc: r.json });
        o.onChange?.();
      }
      return { status: 200, changed };
    })().finally(() => { busy = null; });
    return busy;
  }

  return {
    pull,
    /** 控えの日ごとの中身（形の悪い日は外す） */
    days: () => {
      const d = cleanDays((o.store.get('records:daily') || {}).doc);
      return o.local && o.today ? withRoutine(d, routineDid(o.local()), o.today()) : d;
    },
  };
}
