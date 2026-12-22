// @ts-check
// 実行のまとめ役：runner の計算・音の依頼・端末への保存をつなぐ。画面（DOM）は触らない。
import * as R from '../../core/runner.js';
import { soundsFor } from '../../core/cues.js';
import { isMeasure } from '../../core/select.js';
import { extend, want, leave, groupLeft, allLeft } from '../../core/run_more.js';

/**
 * @param {{ clock: {now:()=>number}, store: any, play: (reqs:any[])=>void, bus?: any,
 *   settings?: { sfx?: boolean, voice?: boolean }, cues?: any, prep?: number }} deps prep＝始める前の猶予の秒（core/prep.js）
 */
export function makeSession(deps) {
  const { clock, store, play } = deps;
  const settings = deps.settings || {};
  /** @type {any} */
  let st = null;
  let lastSave = 0;

  function handle(out) {
    if (!st) return;
    const now = clock.now();
    if (out.length) play(soundsFor(out, now, settings));
    for (const ev of out) deps.bus?.emit('run.event', ev);
    R.beat(st, now);
    save(now);
  }

  function save(now) {
    lastSave = now;
    if (st.done) {
      store.set('last', st);
      store.del('run');
    } else {
      store.set('run', st);
    }
  }

  function mark(k) {
    const ev = { t: clock.now(), k };
    st.events.push(ev);
    deps.bus?.emit('run.event', ev);
  }

  const op = (fn) => (...a) => { if (st) handle(fn(st, ...a, clock.now())); };

  return {
    get state() { return st; },
    begin(steps, flow, run, extra = {}) {
      const r = R.start(steps, flow, run, clock.now(), deps.cues || R.DEFAULT_CUES, { prep: deps.prep || 0, ...extra });
      st = r.st;
      handle(r.out);
    },
    /** 保存された状態から再開（一時停止で待つ）。無ければ false */
    restoreSaved() {
      const saved = store.get('run');
      if (!saved || saved.done || !Array.isArray(saved.steps)) return false;
      st = saved;
      handle(R.restore(st, clock.now()));
      return true;
    },
    /** 画面の更新ごと・戻った時に呼ぶ */
    frame() {
      if (!st) return null;
      const now = clock.now();
      const out = R.tick(st, now);
      if (out.length) handle(out);
      else if (now - lastSave >= 1000) { R.beat(st, now); save(now); }
      return st;
    },
    pause: op(R.pause),
    resume: op(R.resume),
    next: op((s, now) => R.next(s, now, 'next')),
    skip: op((s, now) => R.next(s, now, 'skip')),
    /** 左へはじいて次へ：予定の 1/3 以上かけた＝済み・未満＝飛ばした（2026-12-01 11:03・11:04 本人。分け目は runner の SKIP_RATIO） */
    done: op((s, now) => R.next(s, now, R.swipeHow(s, now))),
    prev: op(R.prev),
    /** 選ぶ行で選んだ（'yes'|'no'・選び肢の住所） */
    choose: (pick) => { if (st) handle(R.choose(st, pick, clock.now())); },
    adjust: (sec) => { if (st) handle(R.adjust(st, sec, clock.now())); },
    /** 残りを決めた秒に（数字をなぞって離した時） */
    setLeft: (sec) => { if (st) handle(R.setLeft(st, sec, clock.now())); },
    quit: op(R.quit),
    /** 下から上へスライド＝今の行を5秒伸ばす（2026-12-22 本人） */
    extend: op((s, now) => extend(s, now)),
    /** 右上の＋＝「ここに何か足したい」印（実行は止めない） */
    want: op(want),
    /** 部品の行（prefix の下）を途中で終えて後ろへ（無ければ終わり） */
    leave: op((s, prefix, now) => leave(s, now, prefix)),
    /** 短い版へ切り替える（§3-9）。steps＝短い版の列 */
    toShort: (steps) => { if (st && !st.short) handle(R.switchSteps(st, steps, clock.now())); },
    /** 部品の出来事（k: 'part'）を記録に足す。終わった後（中断の理由）でもよい */
    record(ev) {
      if (!st || !ev) return;
      const e = { t: clock.now(), ...ev, k: 'part' };
      st.events.push(e);
      deps.bus?.emit('run.event', e);
      save(clock.now());
    },
    /** 行のリンクを開いた印（1回の実行で同じ行を二度自動で開かない・開いたまま落ちても止めずに再開する） */
    linkOpened(addr) {
      if (!st || st.done) return;
      const ev = { t: clock.now(), k: 'link', item: addr };
      st.events.push(ev);
      deps.bus?.emit('run.event', ev);
      save(clock.now());
    },
    linkSeen(addr) { return !!st && st.events.some((e) => e.k === 'link' && e.item === addr); },
    hidden() { if (st && !st.done) { mark('hidden'); save(clock.now()); } },
    shown() { if (st && !st.done) mark('shown'); },
    view() {
      if (!st) return null;
      const now = clock.now();
      const step = st.steps[st.idx];
      const real = (a) => a.filter((x) => !x.choice && !x.prep).length; // 選ぶ行・猶予は数えない
      return {
        step, nextStep: st.steps[st.idx + 1] || null,
        measure: isMeasure(step), watch: isMeasure(step) && !!step.watch, elapsed: R.elapsedMs(st, now), choice: step && step.choice ? step : null,
        left: R.remainingMs(st, now), end: R.endTime(st, now), delay: R.delaySec(st, now), grp: groupLeft(st, now), all: allLeft(st, now),
        paused: st.pausedAt != null, done: st.done, idx: Math.max(0, real(st.steps.slice(0, st.idx + 1)) - 1), count: real(st.steps), short: !!st.short,
      };
    },
  };
}
