// @ts-check
// 始める前の帯（2027-01-01）：流れの行を色と長さで並べる。上のカップ＝休憩が入る所。つまんで、入れてよい切れ目（core/rest.js の gates）へ動かす。
import { gates } from '../../core/rest.js';
import { topOf } from '../../core/run_more.js';
import { go, HA, E_BACK } from '../../ui/move.js';
import { pic } from '../../ui/kit.js';

/** @param {HTMLElement} el @param {string} flow @param {(addr: string) => void} move 動かした先（この住所の行の後） */
export function startBar(el, flow, move) {
  let key = '';
  let busy = false;
  /** @type {{ i: number, x: number }[]} 入れてよい切れ目：行の番号と場所 */
  let cuts = [];
  /** @param {any[]} list 行の列 @param {{ after: number, sec: number }[]} spots 休憩の所 @param {number} done 済んだ行の数（続きから） */
  return (list, spots, done = 0) => {
    const k = JSON.stringify([list.map((s) => [s.addr, s.sec]), spots, done, el.offsetWidth]);
    if (busy || k === key) return;
    key = k;
    const ok = gates(list, flow);
    /** 同じ部品の行は1つにまとめる（色＝いちばん長い行）。休憩を入れてよい所・続きからの所では切る
     * @type {{ color: string, sec: number, last: number, max: number }[]} */
    const seg = [];
    list.forEach((s, i) => {
      if (s.choice || s.prep) return;
      const was = seg[seg.length - 1];
      const p = list[i - 1];
      const sec = s.sec || 0;
      const color = s.color || 'c1';
      if (!was || ok[i - 1] || i === done || !topOf(s) || topOf(p) !== topOf(s)) { seg.push({ color, sec, last: i, max: sec }); return; }
      was.sec += sec; was.last = i;
      if (sec > was.max) { was.max = sec; was.color = color; }
    });
    const all = seg.reduce((a, s) => a + s.sec, 0) || 1;
    el.innerHTML = `<div class="st-bar${seg.length > 16 ? ' is-many' : ''}">${seg.map((s) => `<i class="${s.last < done ? 'is-past' : ''}" style="flex-grow:${Math.max(s.sec / all, 0.004)};--b:var(--c-${s.color})"></i>`).join('')}</div>${spots.map((p, i) => `<div class="st-cup${i ? ' is-after' : ''}" data-nogesture ${i ? '' : 'tabindex="0" role="slider" aria-label="休憩の場所"'}>${pic('kyukei')}</div>`).join('')}`;
    const bars = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.st-bar > i')]);
    const xOf = (i) => { const b = bars[seg.findIndex((s) => s.last >= i)]; return b ? b.offsetLeft + b.offsetWidth + 1.5 : 0; };
    cuts = list.map((_, i) => i).filter((i) => ok[i] && i >= done).map((i) => ({ i, x: xOf(i) }));
    const cups = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.st-cup')]);
    cups.forEach((c, i) => { c.style.left = `${xOf(spots[i].after)}px`; });
    const cup = cups[0];
    if (!cup || cuts.length < 2) return;
    /** @type {any} */
    let g = null;
    const home = xOf(spots[0].after);
    const near = (x) => cuts.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
    cup.onpointerdown = (e) => {
      g = { x: e.clientX, at: home };
      busy = true;
      try { cup.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ }
      go(cup.firstElementChild, [{ scale: 1 }, { scale: 1.14 }], { d: HA, fill: 'forwards' });
    };
    cup.onpointermove = (e) => {
      if (!g) return;
      g.at = Math.max(0, Math.min(el.offsetWidth, home + e.clientX - g.x));
      cup.style.transform = `translateX(${g.at - home}px)`;
    };
    const drop = (e) => {
      if (!g) return;
      const to = e.type === 'pointerup' ? near(g.at) : { i: spots[0].after, x: home };
      const from = g.at;
      g = null; busy = false;
      cup.style.transform = '';
      if (to.i !== spots[0].after) move(list[to.i].addr);
      go(el.querySelector('.st-cup'), [{ transform: `translateX(${from - to.x}px)` }, { transform: 'none' }], { d: 0.2, e: E_BACK });
    };
    cup.onpointerup = cup.onpointercancel = drop;
    cup.onkeydown = (e) => {
      const at = cuts.findIndex((c) => c.i === spots[0].after);
      const to = cuts[at + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)];
      if (to && to.i !== spots[0].after) { move(list[to.i].addr); /** @type {any} */ (el.querySelector('.st-cup'))?.focus(); }
    };
  };
}
