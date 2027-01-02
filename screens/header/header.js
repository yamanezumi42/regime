// @ts-check
// 共通の右上（2027-01-01・前はロゴのあるヘッダー）。全部の画面がこれ1つを使う（画面ごとに持たない）。
// 'gear'＝右上に歯車だけ（ホーム・タスク・記録）。まだ見ていないお知らせがあれば赤い印。
// 'x'＝設定：右上に×だけ（ホームへ）。取り直す・未送信・試し版の印は設定の「つなぐ」（settings/link.js）、お知らせと音は設定の札。
// 'tools'＝声の確かめと直す画面：取り直す・読めなかった数・未送信の数・お知らせ・音・×（ホームへ）。
// 'none'＝出さない（入口・実行・終わり・部屋。自分の戻る丸を持つ）。中身（#app）の外に置くので、流しても動かない。
import { icon } from '../../icons/icons.js';
import { face, mb, seal } from '../../ui/kit.js';
import { mountCorner } from '../corner/corner.js';

const GEAR = ['home', 'tasks', 'records'];
/** 何も出さない画面 */
export const NO_HEAD = ['run', 'start', 'result', 'room'];
/** @returns {'gear' | 'x' | 'tools' | 'none'} */
export const headOf = (name) => (NO_HEAD.includes(name) ? 'none' : GEAR.includes(name) ? 'gear' : name === 'settings' ? 'x' : 'tools');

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
    <div class="hd-tools">
      <button class="hd-logo cn-btn" data-ui="regime/header/reload" aria-label="${a.beta ? 'ベータ版・更新' : '更新'}">${icon('reload')}</button>
      ${a.beta ? `<span class="hd-beta home-beta" data-ui="regime/header/beta" aria-label="ベータ版">${icon('flask')}</span>` : ''}
      <span class="hd-bad home-bad" data-ui="regime/header/bad" aria-label="読み込みエラー" hidden>${face('chuui')}<b></b></span>
      <span class="hd-out home-out" data-ui="regime/header/out" aria-label="未送信" hidden>${icon('upload')}<b></b></span>
      <div class="hd-btns" id="corner" data-ui="regime/header/buttons"></div>
    </div>
    ${mb('x', 'data-ui="regime/header/close" aria-label="閉じる"', 'hd-x')}
    ${mb('haguruma', 'data-ui="regime/header/settings" aria-label="設定"', 'hd-gear')}`;
  mountCorner(/** @type {HTMLElement} */ (el.querySelector('.hd-btns')), a);
  const gear = /** @type {HTMLElement} */ (el.querySelector('.hd-gear'));
  gear.addEventListener('click', () => a.go('settings'));
  const draw = () => { gear.querySelector('.k-seal')?.remove(); if (a.newsIsNew?.()) gear.insertAdjacentHTML('beforeend', seal('niku', 's')); };
  a.bus.on('news.seen', draw);
  draw();
  el.querySelector('.hd-x')?.addEventListener('click', () => a.go('home'));
  const logo = /** @type {HTMLElement} */ (el.querySelector('.hd-logo'));
  logo.addEventListener('click', () => {
    if (logo.classList.contains('is-busy')) return;
    logo.classList.add('is-busy');
    logo.setAttribute('aria-busy', 'true');
    Promise.resolve(a.reload?.()).catch(() => location.reload());
  });
  document.getElementById('app')?.addEventListener('scroll', lift, { passive: true });
  ['outbox', 'sync', 'data'].forEach((k) => a.bus.on(k, refreshHead));
  refreshHead();
}

/** 未送信の合計（記録＋秒の直し＋予定＋その日の分）。設定の「つなぐ」も同じ数を出す @param {any} a */
export const unsent = (a) => (a.outbox?.count() || 0) + (a.pubSync?.dirtyCount() || 0) + (a.planSync?.dirtyCount() || 0) + (a.days?.pending?.() || 0);

/** 送ると、右上の丸（歯車・×）も中身と一緒に上へ＝中身に重ならない（2027-01-02 全部の画面） */
function lift() {
  const y = document.getElementById('app')?.scrollTop || 0;
  if (root) root.style.translate = y > 0 && ['gear', 'x'].includes(document.body.dataset.head || '') ? `0 ${-y}px` : '';
}

/** 未送信の件数（0 なら出さない・24時間より古い溜めがあれば色を変える＝§5-8）と、読めなかったルーティンの数 */
export function refreshHead() {
  if (!root || !app) return;
  lift();
  const out = /** @type {HTMLElement} */ (root.querySelector('.hd-out'));
  const bad = /** @type {HTMLElement} */ (root.querySelector('.hd-bad'));
  const n = unsent(app);
  const old = app.outbox?.oldest();
  out.hidden = n === 0;
  /** @type {HTMLElement} */ (out.querySelector('b')).textContent = String(n);
  out.classList.toggle('is-old', old != null && app.clock.now() - old > DAY);
  const nb = app.bad?.size || 0;
  bad.hidden = nb === 0;
  /** @type {HTMLElement} */ (bad.querySelector('b')).textContent = String(nb);
}
