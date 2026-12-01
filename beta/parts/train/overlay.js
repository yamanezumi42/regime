// @ts-check
// 部品：筋トレの重ねる窓。リジームの画面の上に自宅トレアプリを全画面で重ねる（2026-12-01 本人「Aで」）。
// ホーム画面のリジームからリンクで開くと iOS はアプリの中のブラウザで開き、自宅トレが使えなかった。
// 同じ住所（yamanezumi42.github.io）なので、重ねた自宅トレはリジームと同じ保存を読める（リジームの鍵で送れる）。
// 窓は閉じるボタンでだけ閉じる（筋トレの項目が時間で終わっても、トレの途中で消さない）。
// 自宅トレからの知らせ（postMessage）は、送り元がこの窓の中で、住所が ORIGIN の物だけ受け取る。
import { icon } from '../../icons/icons.js';

export const ORIGIN = 'https://yamanezumi42.github.io';

/** @type {{ el: HTMLElement, onMsg: (e: MessageEvent) => void, win: Window } | null} */
let cur = null;

export const isOpen = () => !!cur;

/** 知らせを受け取ってよいか（住所と送り元を見る） */
export const fromFrame = (e, frameWin) => e.origin === ORIGIN && !!frameWin && e.source === frameWin;

/**
 * 重ねる窓を開く（開いていれば閉じてから）
 * @param {string} url 自宅トレアプリの住所
 * @param {(data: any) => void} onData 自宅トレからの知らせ
 */
export function openOverlay(url, onData, doc = document, win = window) {
  closeOverlay();
  const el = doc.createElement('div');
  el.className = 'trn-ov';
  el.innerHTML = `<iframe class="trn-ov-fr" allow="screen-wake-lock; autoplay"></iframe>`
    + `<button class="trn-ov-x" data-t="close" aria-label="close">${icon('close')}</button>`;
  const fr = /** @type {HTMLIFrameElement} */ (el.querySelector('iframe'));
  fr.src = url;
  // 下の実行の画面の指の動き（押す・はじく）へ届かせない
  for (const t of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click']) el.addEventListener(t, (e) => e.stopPropagation());
  el.querySelector('[data-t="close"]')?.addEventListener('click', () => closeOverlay());
  const onMsg = (/** @type {MessageEvent} */ e) => { if (fromFrame(e, fr.contentWindow)) onData(e.data); };
  win.addEventListener('message', onMsg);
  doc.body.appendChild(el);
  cur = { el, onMsg, win };
  return el;
}

export function closeOverlay() {
  if (!cur) return;
  cur.win.removeEventListener('message', cur.onMsg);
  cur.el.remove();
  cur = null;
}
