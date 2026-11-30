// @ts-check
// 部品：ポモドーロ（SPEC §3-13・§6-3 の run.item:pomodoro）。
// 流れの中の1行 { "part": "pomodoro", "args": { work, rest, count, long, every } }（分）を、
// 集中・休憩の何歩かに広げる。切り替わりの音と読み上げは本体の列（runner → audio.js）がそのまま鳴らす。
// 1歩終わるごとに記録へ part の出来事を足す。結果画面には「ポモドーロ 25分×4」の行を出す。
// 電験アプリとの連動（§3-14）は後で。

export const DEF = { work: 25, rest: 5, count: 4, long: 15, every: 4 };
/** 読み上げる決まった文（make_voice.py の FIXED と同じ） */
export const SAY = { work: '集中', rest: '休憩', long: '長い休憩' };
const COLOR = { work: 'c3', rest: 'c7', long: 'c13' };

const num = (v, d, min = 0) => (Number.isInteger(v) && v >= min ? v : d);

/** 項目のデータの値（無い・おかしい値は初めの値） */
export function conf(args) {
  const a = args || {};
  return {
    work: num(a.work, DEF.work, 1), rest: num(a.rest, DEF.rest), count: num(a.count, DEF.count, 1),
    long: num(a.long, DEF.long), every: num(a.every, DEF.every, 1),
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
  if (!w.length) return [];
  const min = Math.round((w[0].plan || 0) / 60);
  return [{ name: 'ポモドーロ', value: `${min}分×${w.length}` }];
}

let off = () => {};

export default {
  id: 'pomodoro',
  resolve: (step) => expand(step),
  /** 集中・休憩の1歩が終わるたびに part の出来事を残す */
  start(ctx) {
    off();
    off = ctx.bus.on('run.event', (ev) => {
      if (!ev || ev.k !== 'item_end') return;
      const s = ctx.steps().find((x) => x.addr === ev.item);
      if (!s || !s.pomo) return;
      ctx.record({ t: ev.t, part: 'pomodoro', phase: s.pomo.phase, n: s.pomo.n, of: s.pomo.of,
        item: ev.item, plan: s.planSec, sec: ev.sec, how: ev.how });
    });
  },
  /** run.item:pomodoro：何回目かの丸を出す */
  mount(slot, el, step) {
    if (slot === 'result.row') return;
    el.classList.add('pomo');
    el.innerHTML = Array.from({ length: step.pomo.of }, (_, i) => `<i data-n="${i + 1}"></i>`).join('');
    this.draw(slot, el, { step });
  },
  draw(slot, el, w) {
    const p = w.step.pomo;
    if (!p) return;
    el.querySelectorAll('i').forEach((d) => {
      const n = Number(/** @type {HTMLElement} */ (d).dataset.n);
      d.className = n < p.n || (n === p.n && p.phase !== 'work') ? 'is-done' : n === p.n ? 'is-now' : '';
    });
  },
  unmount(slot, el) { if (el) { el.classList.remove('pomo'); el.innerHTML = ''; } },
  rows: (st) => resultRows(st.events),
};
