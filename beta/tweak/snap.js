// @ts-check
// 直しモード：今の画面の DOM の写し（SPEC_直しモード §3-3・§3-4）。
// 写しから外す物：script・直しモードの覆いと帯・吹き出し・鍵と合言葉の欄の値（password と [data-secret]）。
// 写しに足す物：<base>（PC で開いた時に css と絵を同じ住所から読む）・入力欄の今の値（鍵以外）。
import { trimSnap } from '../core/tweak.js';

const isSecret = (el) => /** @type {HTMLInputElement} */ (el).type === 'password' || !!el.closest('[data-secret]');

/** @returns {{ html: string, bytes: number, trimmed: boolean }} */
export function makeSnap() {
  const live = document.documentElement;
  const clone = /** @type {HTMLElement} */ (live.cloneNode(true));
  const FIELDS = 'input,textarea,select';
  const a = [...live.querySelectorAll(FIELDS)];
  const b = [...clone.querySelectorAll(FIELDS)];
  a.forEach((src, i) => {
    const dst = b[i];
    if (!dst) return;
    if (isSecret(src)) {
      dst.removeAttribute('value');
      if (dst.tagName === 'TEXTAREA') dst.textContent = '';
      return;
    }
    if (src.tagName === 'TEXTAREA') dst.textContent = /** @type {HTMLTextAreaElement} */ (src).value;
    else if (src.tagName === 'SELECT') {
      const v = /** @type {HTMLSelectElement} */ (src).value;
      dst.querySelectorAll('option').forEach((o) => { if (o.value === v) o.setAttribute('selected', ''); else o.removeAttribute('selected'); });
    } else {
      const inp = /** @type {HTMLInputElement} */ (src);
      if (inp.type === 'checkbox' || inp.type === 'radio') { if (inp.checked) dst.setAttribute('checked', ''); else dst.removeAttribute('checked'); }
      else dst.setAttribute('value', inp.value);
    }
  });
  clone.querySelectorAll('script, [data-tweak], .tip, base, link[data-tweak-css]').forEach((n) => n.remove());
  const head = clone.querySelector('head');
  if (head) {
    const base = document.createElement('base');
    base.setAttribute('href', new URL('.', location.href.split('#')[0]).href);
    head.insertBefore(base, head.firstChild);
  }
  // 流した位置（PC で開いた時に戻す）
  const appEl = clone.querySelector('#app');
  if (appEl) appEl.setAttribute('data-snap-scroll', String(Math.round(document.getElementById('app')?.scrollTop || 0)));
  return trimSnap(`<!doctype html>\n${clone.outerHTML}`);
}
