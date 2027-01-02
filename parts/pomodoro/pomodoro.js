// @ts-check
// 部品：ポモドーロ（SPEC §3-13・§6-3 の run.item:pomodoro）。
// 流れの中の1行 { "part": "pomodoro", "args": { work, rest, count, long, every } }（分）を、
// 集中・休憩の何歩かに広げる。切り替わりの音と読み上げは本体の列（runner → audio.js）がそのまま鳴らす。
// 1歩終わるごとに記録へ part の出来事を足す。結果画面には「ポモドーロ 25分×4」の行を出す。
// args.wait が "denken" なら、集中の1回目で電験アプリが開くのを待つ（denken.js・§3-14）。結果に「実際に解いていた」も出す。
import { makeWaiter } from './denken.js';
import { icon } from '../../icons/icons.js';
import { face } from '../../icons/marks.js';

export const DEF = { work: 25, rest: 5, count: 4, long: 15, every: 4, wait: '' };
/** 読み上げる決まった文（make_voice.py の FIXED と同じ） */
export const SAY = { work: '集中', rest: '休憩', long: '長い休憩' };
const COLOR = { work: 'c3', rest: 'c7', long: 'c13' };

const num = (v, d, min = 0) => (Number.isInteger(v) && v >= min ? v : d);

/** 項目のデータの値（無い・おかしい値は初めの値） */
export function conf(args) {
  const a = args || {};
  return {
    work: num(a.work, DEF.work, 1), rest: num(a.rest, DEF.rest), count: num(a.count, DEF.count, 1),
    long: num(a.long, DEF.long), every: num(a.every, DEF.every, 1), wait: a.wait === 'denken' ? 'denken' : '',
  };
}

/**
 * 1行を集中・休憩の列に広げる。休憩は集中の後ごと。最後の集中の後は、長い休憩の回だけ休む。
 * @param {any} step flatten の1歩（part: 'pomodoro'）
 */
export function expand(step) {
  const c = conf(step.args);
  const out = [];
  const add = (phase, n, min) => {
    if (!min) return;
    const id = `${phase[0]}${n}`;
    out.push({
      addr: `${step.addr}/${id}`, id, routine: step.routine, name: SAY[phase], sec: min * 60, planSec: min * 60,
      color: COLOR[phase], say: SAY[phase], kind: 'pomodoro', pomo: { phase, n, of: c.count },
      ...(step.tag ? { tag: step.tag } : {}),
      ...(c.wait && phase === 'work' && n === 1 ? { wait: c.wait } : {}),
    });
  };
  for (let n = 1; n <= c.count; n++) {
    add('work', n, c.work);
    if (n % c.every === 0) add('long', n, c.long);
    else if (n < c.count) add('rest', n, c.rest);
  }
  return out;
}

/** 結果の行：集中を終えた回（時間で進んだ・次へ）を数える。無ければ出さない */
export function resultRows(events) {
  const w = (events || []).filter((e) => e.k === 'part' && e.part === 'pomodoro' && e.phase === 'work'
    && (e.how === 'done' || e.how === 'next'));
  const out = w.length ? [{ name: 'ポモドーロ', value: `${Math.round((w[0].plan || 0) / 60)}分×${w.length}` }] : [];
  const a = (events || []).filter((e) => e.k === 'part' && e.part === 'pomodoro' && e.ev === 'active').at(-1);
  if (a) out.push({ name: '学習時間', value: `${Math.round(a.sec / 60)}分` });
  return out;
}

let off = () => {};
/** @type {any} */
let waiter = null;
/** @type {any} */
let cx = null;

/** 勉強した実時間（秒）＝集中の歩の（かかった秒 − 止めていた秒）の合計。休憩・一時停止は数えない（2026-12-22 本人） */
export function studySec(events) {
  return Math.round((events || []).filter((e) => e.k === 'part' && e.part === 'pomodoro' && e.phase === 'work')
    .reduce((a, e) => a + Math.max(0, (Number(e.sec) || 0) - (Number(e.paused) || 0)), 0));
}
let offVis = () => {};

export default {
  id: 'pomodoro',
  resolve: (step) => expand(step),
  /** 集中・休憩の1歩が終わるたびに part の出来事を残す */
  start(ctx) {
    off();
    offVis();
    waiter = ctx.state ? makeWaiter(ctx) : null;
    cx = ctx;
    off = ctx.bus.on('run.event', (ev) => {
      if (!ev) return;
      if (ev.k === 'item_start' && waiter) {
        const s = ctx.steps().find((x) => x.addr === ev.item);
        // 本体の切り替わりの途中なので、終わってから止める
        if (s && s.wait === 'denken') Promise.resolve().then(() => waiter.begin(ev.item));
        return;
      }
      if (ev.k === 'resume' && waiter) { waiter.byHand('resume'); return; }
      if (ev.k === 'run_end') {
        // 勉強した実時間をまとめて1つ残す（途中で終えた時・長押しで終えた時も、そこまでの分）
        const st = ctx.state?.();
        const sec = st ? studySec(st.events) : 0;
        if (st && st.events.some((e) => e.k === 'part' && e.part === 'pomodoro' && e.phase)) {
          Promise.resolve().then(() => ctx.record({ t: ev.t, part: 'pomodoro', ev: 'study', sec }));
        }
        if (waiter) Promise.resolve().then(() => waiter.refresh());
        return;
      }
      if (ev.k !== 'item_end') return;
      const s = [...ctx.steps(), ...(ctx.state?.()?.dropped || [])].find((x) => x.addr === ev.item); // dropped＝今消した行（core/drop_row.js）。そこまでの分は勉強に数える
      if (!s || !s.pomo) return;
      ctx.record({ t: ev.t, part: 'pomodoro', phase: s.pomo.phase, n: s.pomo.n, of: s.pomo.of,
        item: ev.item, plan: s.planSec, sec: ev.sec, paused: ev.paused || 0, how: ev.how });
    });
    if (typeof document !== 'undefined' && waiter) {
      const onVis = () => { if (document.visibilityState === 'visible' && waiter.pending()) waiter.poll(); };
      document.addEventListener('visibilitychange', onVis);
      offVis = () => document.removeEventListener('visibilitychange', onVis);
    }
  },
  /** 結果の画面を開いた時：実際に解いていた分を測り直す（電験の出来事は5分ごとに届くため） */
  refresh(st) { return waiter ? waiter.refresh(st) : Promise.resolve(null); },
  /** run.item:pomodoro：何回目かの丸を出す */
  mount(slot, el, step) {
    if (slot === 'result.row') return;
    el.classList.add('pomo');
    el.innerHTML = Array.from({ length: step.pomo.of }, (_, i) => `<i data-n="${i + 1}"></i>`).join('')
      + `<button class="pomo-end" data-a="pomo-end" aria-label="終了">${face('owari')}</button>`
      + (step.wait ? `<button class="pomo-go" data-a="pomo-go" aria-label="start"><span>${icon('tablet')}${icon('play')}</span></button>` : '');
    // 途中で終わる：ポモドーロの残りの歩を外して後ろへ（無ければ流れの終わり）
    const prefix = String(step.addr).slice(0, String(step.addr).lastIndexOf('/'));
    el.querySelector('[data-a="pomo-end"]')?.addEventListener('click', (e) => { e.stopPropagation(); cx?.leave?.(prefix); });
    el.querySelector('[data-a="pomo-go"]')?.addEventListener('click', (e) => { e.stopPropagation(); waiter?.byHand('hand'); });
    if (step.wait) waiter?.ensure();
    this.draw(slot, el, { step });
  },
  draw(slot, el, w) {
    const p = w.step.pomo;
    if (!p) return;
    el.querySelectorAll('i').forEach((d) => {
      const n = Number(/** @type {HTMLElement} */ (d).dataset.n);
      d.className = n < p.n || (n === p.n && p.phase !== 'work') ? 'is-done' : n === p.n ? 'is-now' : '';
    });
    const wait = !!(w.step.wait && waiter && waiter.pending());
    if (el.classList.contains('is-wait') !== wait) el.classList.toggle('is-wait', wait);
  },
  unmount(slot, el) { if (el) { el.classList.remove('pomo', 'is-wait'); el.innerHTML = ''; } },
  rows: (st) => resultRows(st.events),
};

/** テスト用：今の待ちの係 */
export const waiterNow = () => waiter;
