// @ts-check
// 初めての人用（/regime/hajime/）の入口。ブラウザで開いた時＝ホーム画面に置く画面だけ・アイコンから開いた時＝まっ暗な所に光が1つ。
// 通信は自分の住所の中だけ（index.html の Content-Security-Policy でも止めてある）。
import { kindOf } from '../core/kind.js';
import { openStore, storePrefix } from '../ports/store.js';
import { whereIs } from './where.js';
import { mountPut } from './put.js';
import { mountLight } from './light.js';

/** 新しい版が来たら、すぐ入れ替えて1回だけ開き直す（段1の画面には、途中で消えて困る物が無い） */
function wireSw() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  const had = !!sw.controller;
  let done = false;
  sw.addEventListener('controllerchange', () => {
    if (!had || done) return;
    done = true;
    location.reload();
  });
  sw.register('sw.js').then((r) => {
    const skip = () => r.waiting?.postMessage('skip');
    skip();
    r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', skip));
  }).catch(() => {});
}

async function boot() {
  if (kindOf(location.pathname) !== 'hajime') return; // ほかの住所では何もしない（保存の名前を混ぜない）
  const el = /** @type {HTMLElement} */ (document.getElementById('first'));
  const w = whereIs({
    ua: navigator.userAgent,
    touch: navigator.maxTouchPoints || 0,
    standalone: /** @type {any} */ (navigator).standalone === true || matchMedia('(display-mode: standalone)').matches,
    asApp: new URLSearchParams(location.search).get('app') === '1',
  });
  document.documentElement.dataset.at = w.at;
  wireSw();
  if (w.at !== 'app') { mountPut(el, w); return; }
  mountLight(el);
  await openStore(storePrefix(location.pathname)); // この人の保存場所を、本番・試し版と別の名前で作る
  navigator.storage?.persist?.().catch(() => {});
}

boot().catch((e) => { console.error(e); });
