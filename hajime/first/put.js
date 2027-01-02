// @ts-check
// ブラウザで開いた時の画面：ホーム画面に置く3こま。ほかのアプリの中なら「Safari で開く」。お話もホームも始めない。
import { komas, compass, phone } from './koma.js';

const HEAD = `<header class="fi-head">
  <img class="fi-nui" src="img/ryuz/common_ok.webp" alt="">
  <img class="fi-logo" src="first/mark/logo.png" alt="リジーム">
  <img class="fi-nui" src="img/friend/fumi/common_ok.webp" alt="">
</header>`;
const COPY = '<button class="fi-btn sub" type="button" data-a="copy">リンクをコピー</button>';

/** @param {{ at: string, os: string, line: boolean, safari: number }} w */
function body(w) {
  if (w.at === 'safari' || w.at === 'android') {
    return `<ol class="fi-komas">${komas(w).map((s, i) => `<li><b class="fi-no">${i + 1}</b>${s}</li>`).join('')}</ol>`;
  }
  if (w.at === 'inapp') {
    const name = w.os === 'ios' ? 'Safari で開く' : 'Chrome で開く';
    // LINE は、住所に openExternalBrowser=1 があると外のブラウザで開く
    const open = w.line ? `<a class="fi-btn" href="?openExternalBrowser=1">${name}</a>` : `<p class="fi-say">${name}</p>`;
    return `<div class="fi-one">${w.os === 'ios' ? compass : ''}${open}${COPY}</div>`;
  }
  return `<div class="fi-one">${phone}<p class="fi-say">スマホで開く</p>${COPY}</div>`;
}

/** @param {HTMLElement} el @param {{ at: string, os: string, line: boolean, safari: number }} w */
export function mountPut(el, w) {
  el.innerHTML = `<div class="fi-put">${HEAD}${body(w)}</div>`;
  const c = el.querySelector('[data-a="copy"]');
  c?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      c.textContent = 'コピーしました';
    } catch { /* 使えない端末 */ }
  });
}
