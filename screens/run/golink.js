// @ts-check
// 行のリンク（動画など）の大きな再生の印（2026-12-01 18:40 本人）：自動では開かない。印を1回押すと開く。
// 押した時に開くので止められない（ポップアップの許可が出ない）。YouTube は youtube:// で直接アプリへ、
// アプリが開かなかった時（画面が残ったまま）だけ https を新しいタブで開く。印を押してもタイマーは止めない。
import { youtubeApp } from '../../core/link.js';

const FALLBACK_MS = 2500;

/**
 * @param {HTMLAnchorElement} a 大きな再生の印
 * @param {any} ses 実行のまとめ役
 */
export function makeGoLink(a, ses) {
  let url = '';
  let swipedAt = 0;
  let wait = 0;

  /** 行が変わった時に印を合わせる（毎こま呼んでよい） */
  function step(link) {
    const next = link || '';
    if (next === url) return;
    url = next;
    const app = url ? youtubeApp(url) : null;
    if (!url) { a.removeAttribute('href'); a.hidden = true; return; }
    a.href = app || url;
    if (app) a.removeAttribute('target'); else a.target = '_blank';
    a.hidden = false;
  }

  a.addEventListener('click', (e) => {
    // はじいた直後に出る押しは取り違えなので開かない
    if (Date.now() - swipedAt < 200 || !url) { e.preventDefault(); return; }
    const w = ses.view();
    if (w && !w.done) ses.linkOpened(w.step.addr);
    if (a.target === '_blank') return;  // ふつうの https は a のまま新しいタブで開く
    // YouTube：a のまま youtube:// へ。アプリが開けば画面は隠れる。隠れなければ https で開き直す
    const web = url;
    let gone = false;
    const off = () => { gone = true; };
    document.addEventListener('visibilitychange', off, { once: true });
    window.addEventListener('pagehide', off, { once: true });
    window.addEventListener('blur', off, { once: true });
    clearTimeout(wait);
    wait = window.setTimeout(() => {
      document.removeEventListener('visibilitychange', off);
      window.removeEventListener('pagehide', off);
      window.removeEventListener('blur', off);
      if (!gone && document.visibilityState === 'visible') {
        try { const nw = window.open(web, '_blank'); if (nw) nw.opener = null; } catch { /* 開けなくてもよい */ }
      }
    }, FALLBACK_MS);
  });

  return { step, swiped() { swipedAt = Date.now(); }, stop() { clearTimeout(wait); } };
}
