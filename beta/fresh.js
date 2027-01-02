// @ts-check
// ホームに戻った時、新しい部品・予定・声の一覧も読み直す係（2027-01-01）。ロゴを押さなくても、その日の流れに新しい部品が出る。
// 多くて20秒に1回・流れの途中では読まない（読む場所＝ports/home_data.js・読み直しの中身は model.js の pullParts）。
import { makeIcons } from './core/icon_of.js';

const EVERY_MS = 20_000;

/** @param {any} app @param {{ data: any, atHome: () => boolean, reload: () => void }} io */
export function makeFresh(app, io) {
  let at = app.clock.now();
  const quiet = () => { const st = app.session.state; return io.atHome() && (!st || st.done); };
  return async () => {
    const none = io.data.empty();
    if (!quiet() || (!none && app.clock.now() - at < EVERY_MS)) return;
    at = app.clock.now();
    await io.data.pull();
    if (!quiet()) return; // 待つ間に流れが始まった
    if (none && !io.data.empty() && !io.data.open && app.store.persistent) { // 鍵を入れたばかりの端末：全部の表がそろった形で開き直す（1回だけ）
      await app.store.flushed();
      io.reload();
      return;
    }
    const voice = io.data.getJSON('data/voice/index.json').then((v) => { app.voice = v; }).catch(() => {});
    const icons = io.data.getJSON('data/icons.json').then((d) => { app.icons = makeIcons(d); }).catch(() => {});
    await Promise.all([voice, icons, app.pullParts()]);
    await io.data.report();
  };
}
