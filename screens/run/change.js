// @ts-check
// 行が替わる時の動き（2027-01-01）：新しい色の面が横から入る（休憩の出入りは下から）。数字は下から・名前は横から。タイマーの計算には触らない。
// 色の面は body のすぐ上（#app の下）に置く＝時刻の所も下の帯も一緒に替わる。body の色（--page-bg）は、面が入り終わってから替える。
import { H } from '../../ui/kit.js';
import { go, after, calm, NA, E_BACK, E_OUT } from '../../ui/move.js';

const page = document.documentElement.style;

/** @param {HTMLElement} root .run */
export function makeChange(root) {
  /** @type {HTMLElement | null} */
  let wipe = null;
  let color = '';
  const q = (s) => root.querySelector(s);
  const settle = () => { if (color) page.setProperty('--page-bg', `var(--c-${color})`); wipe?.remove(); wipe = null; };
  return {
    /** @param {string} c 色 @param {number} dir 1＝次・-1＝前・0＝最初 @param {boolean} rest 休憩に入る・出る */
    turn(c, dir, rest) {
      settle();
      const same = c === color;
      color = c;
      root.style.setProperty('--run-bg', `var(--c-${c})`);
      if (!dir || same || calm()) settle();
      else {
        const e = H(`<div class="run-wipe" style="--b:var(--c-${c})"></div>`);
        wipe = e;
        document.body.prepend(e);
        after(go(e, [{ transform: rest ? 'translateY(100%)' : `translateX(${dir * 100}%)` }, { transform: 'none' }], { d: rest ? 0.34 : 0.28, fill: 'both' }), () => { if (wipe === e) settle(); });
      }
      if (!dir) return;
      go(q('.run-left'), [{ translate: '0 60%', opacity: 0 }, { translate: '0 0', opacity: 1 }], { d: NA, o: 0.05, e: E_BACK });
      go(q('.run-name'), [{ translate: `${dir * 56}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { d: NA, o: 0.08 });
      go(q('.rz'), [{ scale: 0.86, opacity: 0 }, { scale: 1, opacity: 1 }], { d: NA, o: 0.06, e: E_BACK });
      if (rest) go(q('.run-room'), [{ scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1 }], { d: 0.2, o: 0.15, e: E_BACK });
    },
    stop() { wipe?.remove(); wipe = null; page.removeProperty('--page-bg'); },
  };
}

/** 名前の大きさ：2行までに収まる一番大きい字（親の --run-name から順に小さく）。行が替わった時だけ測る @param {HTMLElement} el */
export function fitName(el) {
  for (const k of [1, 0.92, 0.84, 0.76, 0.69, 0.62, 0.55]) {
    el.style.setProperty('--k', String(k));
    const h = parseFloat(getComputedStyle(el).lineHeight) || 1;
    if (el.scrollHeight <= h * 2.2 && el.scrollWidth <= el.clientWidth + 1) return;
  }
}

/** 止めた板を出す・しまう @param {HTMLElement} el @param {boolean} on */
export function slideStop(el, on) {
  el.getAnimations().forEach((a) => a.cancel());
  if (on) { el.hidden = false; go(el, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { d: NA }); return; }
  after(go(el, [{ transform: 'none' }, { transform: 'translateY(105%)' }], { d: 0.15, e: E_OUT, fill: 'both' }), () => { if (!el.dataset.on) el.hidden = true; });
}

/** 止めた板が出ている間、2人を板の上に収める（上＝止めた印の下・下＝板の上の端。入らない分だけ縮める）。毎こま呼ぶ＝置き場所が変わった時だけ書く
 * @param {HTMLElement} root @param {HTMLElement} stop @param {boolean} on */
export function fitPals(root, stop, on) {
  // 板に少しでも掛かる物（ダンベルと済み・ポモドーロの終わりのボタン）は、板が出ている間だけ隠す。掛からない物（回数の丸）は残す
  const part = /** @type {HTMLElement} */ (root.querySelector('.run-part'));
  const edge = on ? root.getBoundingClientRect().top + root.clientHeight - stop.offsetHeight : Infinity;
  for (const c of part.children) { const under = on && c.getBoundingClientRect().bottom > edge; if (c.classList.contains('is-under') !== under) c.classList.toggle('is-under', under); }
  const rz = /** @type {HTMLElement|null} */ (root.querySelector('.rz'));
  if (!rz || (!on && !rz.style.transform)) return;
  let to = '';
  if (on && root.classList.contains('has-rz')) {
    const base = /** @type {HTMLElement} */ (rz.parentElement).offsetTop + rz.offsetTop;
    const low = base + rz.offsetHeight;
    const floor = root.clientHeight - stop.offsetHeight - 12;
    const mark = /** @type {HTMLElement} */ (root.querySelector('.run-paused'));
    const head = base + (mark.offsetHeight ? mark.offsetTop - rz.offsetTop + mark.offsetHeight / 2 : 0) + 8;
    const fig = /** @type {HTMLElement} */ (rz.querySelector('.rz-fig')).offsetHeight;
    if (low > floor && fig) to = `translateY(${floor - low}px) scale(${Math.min(1, Math.max(0.3, (floor - head) / fig)).toFixed(3)})`;
  }
  if (rz.dataset.up === to) return;
  rz.dataset.up = to;
  rz.style.transform = to;
}

/** 長押しのボタンを短く押した：輪が3分の1ほど回って戻る @param {HTMLElement} btn */
export function shortHold(btn) {
  const c = btn.querySelector('.run-hold circle');
  if (!c) return;
  go(c, [{ strokeDashoffset: getComputedStyle(c).strokeDashoffset }, { strokeDashoffset: 0.62, offset: 0.4, easing: 'cubic-bezier(.5,0,.3,1)' }, { strokeDashoffset: 1 }], { d: 0.6 });
}
