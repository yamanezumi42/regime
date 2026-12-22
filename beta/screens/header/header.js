// @ts-check
// 共通のヘッダー（2026-12-22 本人「どの画面に行ってもヘッダーは同じになるように」）。全部の画面がこれ1つを使う（画面ごとに持たない）。
// 左上＝リジームのロゴ（マークと文字・押すと取り直す＝前の更新のマークと同じ動き）・その右に未送信と読めなかったルーティンの数。
// 右上＝お知らせ・音（音が一番右）。中身（#app）の外に置くので、流しても動かない。
// 実行・入口の画面（NO_HEAD）ではヘッダーを出さず、音のボタンだけを右上に残す（実行中の消音のため）。
import { icon } from '../../icons/icons.js';
import { mountCorner } from '../corner/corner.js';

/** ヘッダーを出さない画面（全面に項目の色を出す・左の端の身振りを止める画面） */
export const NO_HEAD = ['run', 'start'];
export const headOn = (name) => !NO_HEAD.includes(name);

const DAY = 24 * 3600 * 1000;
/** @type {any} */
let app = null;
/** @type {HTMLElement | null} */
let root = null;

/** @param {HTMLElement} el ヘッダー（index.html の #hd） @param {any} a */
export function mountHeader(el, a) {
  app = a;
  root = el;
  el.innerHTML = `
    <button class="hd-logo" data-ui="regime/header/logo" aria-label="${a.beta ? '試し版・取り直す' : '取り直す'}" data-tip="${a.beta ? '今開いているのは試し版（本番とは別）。' : ''}押すと新しい版とルーティンを取り直して開き直す"><img src="icons/logo.svg" alt="リジーム"></button>
    ${a.beta ? `<span class="hd-beta home-beta" data-ui="regime/header/beta" aria-label="試し版">${icon('flask')}</span>` : ''}
    <span class="hd-bad home-bad" data-ui="regime/header/bad" aria-label="読めなかったルーティン" data-tip="中身が壊れていて読めなかったルーティンの数" hidden>${icon('alert')}<b></b></span>
    <span class="hd-out home-out" data-ui="regime/header/out" aria-label="未送信の記録" data-tip="まだ置き場へ送っていない記録と直しの数" hidden>${icon('upload')}<b></b></span>
    <div class="hd-btns" id="corner" data-ui="regime/header/buttons"></div>`;
  mountCorner(/** @type {HTMLElement} */ (el.querySelector('.hd-btns')), a);
  const logo = /** @type {HTMLElement} */ (el.querySelector('.hd-logo'));
  logo.addEventListener('click', () => {
    if (logo.classList.contains('is-busy')) return;
    logo.classList.add('is-busy');
    logo.setAttribute('aria-busy', 'true');
    Promise.resolve(a.reload?.()).catch(() => location.reload());
  });
  ['outbox', 'sync', 'data'].forEach((k) => a.bus.on(k, refreshHead));
  refreshHead();
}

/** 未送信の件数（記録＋直し。0 なら出さない・24時間より古い溜めがあれば色を変える＝§5-8）と、読めなかったルーティンの数 */
export function refreshHead() {
  if (!root || !app) return;
  const out = /** @type {HTMLElement} */ (root.querySelector('.hd-out'));
  const bad = /** @type {HTMLElement} */ (root.querySelector('.hd-bad'));
  const n = (app.outbox?.count() || 0) + (app.pubSync?.dirtyCount() || 0) + (app.planSync?.dirtyCount() || 0) + (app.days?.pending?.() || 0);
  const old = app.outbox?.oldest();
  out.hidden = n === 0;
  /** @type {HTMLElement} */ (out.querySelector('b')).textContent = String(n);
  out.classList.toggle('is-old', old != null && app.clock.now() - old > DAY);
  const nb = app.bad?.size || 0;
  bad.hidden = nb === 0;
  /** @type {HTMLElement} */ (bad.querySelector('b')).textContent = String(nb);
}
