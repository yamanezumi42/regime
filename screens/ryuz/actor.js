// @ts-check
// リュズの動き：ふだん（コマAとBをくり返す）・成功・失敗（ため→絵の差し替え→演出→ふだんへ）。
// 時計を持たない。adv に進んだミリ秒を渡した分だけ進む（渡さない間＝一時停止・画面が見えない間は止まる）。
import { MOVES, cheer, oops } from './moves.js';
import { makeFx } from './fx.js';

const BEND = 'scale(1.045,.93)';
const ms = (k, duration, easing, more = {}) => /** @type {[Keyframe[], KeyframeAnimationOptions]} */ ([k.map((t) => (typeof t === 'string' ? { transform: t } : t)), { duration, easing, ...more }]);

/**
 * @param {{ fig: HTMLElement, body: HTMLElement, front: HTMLElement, back: HTMLElement, say: HTMLElement }} el
 * @param {{ calm: () => boolean, failed: () => void }} on calm＝動きを減らす設定・failed＝動かせなかった
 */
export function makeActor(el, on) {
  /** @type {{ left: number, go: () => void }[]} */
  let waits = [];
  /** @type {Set<Animation>} */
  const live = new Set();
  let frozen = false;
  let busy = false;
  let sayLeft = 0;
  let kind = '';
  /** @type {any} */
  let set = null; // 今の動きの絵 { layer, a, b, ok, ng }

  const keep = (/** @type {Animation} */ a) => {
    live.add(a);
    const off = () => live.delete(a);
    a.addEventListener('finish', () => { if (a.effect?.getTiming().fill !== 'forwards') off(); });
    a.addEventListener('cancel', off);
    if (frozen) a.playbackRate = 0;
  };
  const fx = makeFx(el.fig, el.front, el.back, keep);
  const nap = (/** @type {number} */ left) => new Promise((r) => { waits.push({ left, go: () => r(0) }); });
  const pose = (k, o = { duration: 420, easing: 'ease-out' }) => keep(el.body.animate(k, o));
  const still = () => el.body.getAnimations().forEach((a) => a.cancel());
  const show = (f) => { for (const k of ['a', 'b', 'ok', 'ng']) set[k].style.opacity = k === f ? '1' : '0'; };
  /** 今の流れを捨てて新しく始める（待ちを捨てるので、前の流れの続きは動かない） */
  const start = (fn) => {
    waits = [];
    [...live].forEach((a) => a.cancel());
    busy = false;
    fn().catch((e) => { stop(); on.failed(); console.warn('ryuz', e); });
  };

  async function work() {
    const m = MOVES[kind];
    for (let n = 0; ;) {
      show('a');
      if (on.calm()) { await nap(500); continue; }
      m.A(fx, n, pose);
      await nap(m.t[0]);
      show('b');
      m.B(fx, n, pose);
      await nap(m.t[1]);
      if (++n % 4 === 0) { show('a'); await nap(700); } // 4回ごとに一息
    }
  }

  async function hap(good, text, showMs) {
    const m = MOVES[kind];
    const go = !on.calm();
    busy = true;
    hush();
    if (go) { pose(...ms(['none', BEND], 300, 'cubic-bezier(.3,0,.3,1)', { fill: 'forwards' })); await nap(300); } // ため
    show(good ? 'ok' : 'ng');
    still();
    if (text) talk(text, showMs);
    if (go && good) {
      pose(...ms([BEND, { transform: 'translateY(-5%) scale(.97,1.05)', offset: 0.3, easing: 'ease-in' }, { transform: 'scale(1.035,.955)', offset: 0.6 },
        { transform: 'translateY(-1.5%) scale(.995,1.01)', offset: 0.8 }, 'none'], 720, 'ease-out'));
      cheer(fx);
    } else if (go) {
      if (m.bad === 'shake') pose(Array.from({ length: 13 }, (_, j) => ({ transform: `translateX(${j && j < 12 ? (j % 2 ? 0.7 : -0.7) : 0}%)` })), { duration: 1100, iterations: 2 });
      else pose(...ms([BEND, ...m.bad.map((t, j) => ({ transform: t, offset: [0.22, 0.5, 0.75, 1][j] }))], m.badMs || 1000, 'ease-in-out'));
      oops(fx, m);
    }
    await nap(go ? 1500 : 2900);
    if (go) {
      if (good) pose(...ms(['none', 'scale(1.015,.98)', 'translateY(-2.5%)', 'scale(1.01,.985)', 'none'], 520, 'ease-in-out'));
      else if (!m.still) pose(...ms(['none', 'rotate(-2.5deg)', 'rotate(1.5deg)', 'none'], 650, 'ease-in-out'));
      await nap(950);
      pose(...ms(['none', 'scale(1.03,.955)'], 150, 'ease-in', { fill: 'forwards' }));
      await nap(150);
      show('a');
      still();
      pose(...ms(['scale(1.03,.955)', { transform: 'scale(.99,1.012)', offset: 0.5 }, 'none'], 300, 'ease-out'));
    }
    busy = false;
    await work();
  }

  function talk(text, showMs) { el.say.textContent = text; el.say.classList.add('is-on'); sayLeft = showMs; }
  function hush() { el.say.classList.remove('is-on'); sayLeft = 0; }
  function stop() { waits = []; [...live].forEach((a) => a.cancel()); busy = false; hush(); }

  return {
    get busy() { return busy; },
    get kind() { return kind; },
    /** 動きを替える。pics は読み終わった絵（白く抜けない） */
    turn(k, pics) {
      hush();
      kind = k;
      set = pics;
      for (const f of ['ok', 'ng']) {
        set[f].style.left = `${MOVES[k][f][0] / 5.12}%`;
        set[f].style.width = `${MOVES[k][f][1] / 5.12}%`;
      }
      start(async () => { show('a'); el.body.replaceChildren(set.layer); await work(); });
    },
    hap(good, text, showMs) { if (set) start(() => hap(good, text, showMs)); },
    talk,
    hush,
    adv(dt) {
      if (sayLeft > 0 && (sayLeft -= dt) <= 0) hush();
      const due = [];
      waits = waits.filter((w) => { w.left -= dt; if (w.left <= 0) due.push(w); return w.left > 0; });
      due.forEach((w) => w.go());
    },
    /** 止める・続ける（進む速さを0と1にする。終わった物には触らない） */
    freeze(f) { if (f !== frozen) { frozen = f; live.forEach((a) => { if (a.playState !== 'finished') a.playbackRate = f ? 0 : 1; }); } },
    stop,
  };
}
