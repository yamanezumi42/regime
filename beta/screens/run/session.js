// @ts-check
// 実行のまとめ役：runner の計算・音の依頼・端末への保存をつなぐ。画面（DOM）は触らない。
import * as R from '../../core/runner.js';
import { soundsFor } from '../../core/cues.js';
import { isMeasure } from '../../core/select.js';
import { extend, leave, groupLeft, allLeft } from '../../core/run_more.js';
import { applyLive } from '../../core/live.js';
import { openSheet, closeSheet, addRow, canAdd } from '../../core/add_row.js';
import { dropRow, undrop, undoable } from '../../core/drop_row.js';
import { stop, canReopen, reopen } from '../../core/reopen.js';
import { iso } from '../../core/log.js';
import { nextRest, moveRest } from '../../core/rest.js';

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
  /** @type {any} 次の休憩（列か行が替わった時だけ計算する） */
  let rest = { steps: null, idx: -1, v: null };
  const restOf = () => {
    if (rest.steps !== st.steps || rest.idx !== st.idx) rest = { steps: st.steps, idx: st.idx, v: st.rest ? nextRest(st.steps, st.flow, st.idx) : null };
    return rest.v;
  };

  function handle(out) {
    if (!st) return;
    const now = clock.now();
    if (out.length) play(soundsFor(out, now, settings));
    for (const ev of out) deps.bus?.emit('run.event', ev);
    R.beat(st, now);
    save(now);
  }

  /** 途中でやめた流れの控え（流れごとに1つ・別の流れを間にやっても残る）。昨日までの物は捨てる */
  function half(flow, s) {
    const was = store.get('half') || {};
    const keep = Object.fromEntries(Object.entries(was).filter(([k, x]) => k !== flow && canReopen(x, clock.now())));
    if (s || Object.keys(was).length) store.set('half', s ? { ...keep, [flow]: s } : keep);
  }

  function save(now) {
    lastSave = now;
    if (st.done) {
      if (!st.solo) { store.set('last', st); half(st.flow, canReopen(st, now) ? st : null); } // 休憩だけの回は、前の流れの結果を残す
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

  const op = (fn) => (...a) => { if (st && !st.ask) handle(fn(st, ...a, clock.now())); }; // 「もう1つ／ここまで」を選んでいる間は、ほかの操作を受けない

  return {
    get state() { return st; },
    begin(steps, flow, run, extra = {}) {
      const r = R.start(steps, flow, run, clock.now(), deps.cues || R.DEFAULT_CUES, { prep: deps.prep || 0, ...extra });
      st = r.st;
      if (!st.solo) half(flow, null); // 最初から始めた
      handle(r.out);
    },
    /** 保存された状態から再開（一時停止で待つ）。無ければ false */
    restoreSaved() {
      const saved = store.get('run');
      if (!saved || saved.done || !Array.isArray(saved.steps)) return false;
      st = saved;
      closeSheet(st, Math.min(st.lastBeat, clock.now()), true); // ＋の窓を開いたまま落ちた：止めて待つ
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
    resume: op((s, now) => { if (s.sheet) { s.sheet.was = false; return []; } return R.resume(s, now); }), // ＋の窓の間に部品が再開した：閉じた時に動かす
    /** 切れ目で選んだ（core/ask.js）：もう1つ＝休憩から続ける・ここまで＝終える（「続きから」は残る） */
    more() { if (st?.ask) handle(R.resume(st, clock.now())); },
    enough() { if (st?.ask) handle(stop(st, clock.now())); },
    next: op((s, now) => R.next(s, now, 'next')),
    /** 今の行を消して次へ（core/drop_row.js）・消した直後の「元に戻す」（切れ目の板が出ていても押せる） */
    drop: op(dropRow),
    undrop() { if (st) handle(undrop(st, clock.now())); },
    /** 左へはじいて次へ＝終わった（どれだけ短くても済み・2027-01-01 本人）。要らない時は消す＝drop */
    done: op((s, now) => R.next(s, now, 'done')),
    prev: op(R.prev),
    /** 選ぶ行で選んだ（'yes'|'no'・選び肢の住所） */
    choose: op(R.choose),
    adjust: op(R.adjust),
    /** 残りを決めた秒に（数字をなぞって離した時） */
    setLeft: op(R.setLeft),
    quit: op(stop),
    /** 途中でやめた流れを、やめた行から続ける（core/reopen.js）。続けられなければ false */
    reopen(flow) {
      const s = (store.get('half') || {})[flow];
      if ((st && !st.done) || !canReopen(s, clock.now())) return false;
      st = s;
      handle(reopen(st, clock.now()));
      half(flow, null);
      return true;
    },
    /** 下から上へスライド＝今の行を5秒伸ばす（2026-12-22 本人） */
    extend: op((s, now) => extend(s, now)),
    /** 右上の＋：止めて窓を開く。返す物＝前・後ろの元になる行の名前（足せない所では null） */
    addOpen() { if (!canAdd(st) || st.ask) return null; handle(openSheet(st, clock.now())); return st.sheet.name; },
    /** 窓で決めた行を入れて閉じる（core/add_row.js の addRow） */
    addRow: op((s, o, now) => addRow(s, now, { ...o, at: iso(now), id: `h${now.toString(36)}` })),
    /** 何も足さずに閉じる */
    addClose: op((s, now) => closeSheet(s, now)),
    /** 部品の行（prefix の下）を途中で終えて後ろへ（無ければ終わり） */
    leave: op((s, prefix, now) => leave(s, now, prefix)),
    /** チャットで言われた行を、動いている列に入れる（速足し）。入った物の記録を返す */
    live(ops, kit) { if (!st) return []; const out = applyLive(st, ops, clock.now(), kit); if (out.length) handle(out); return out; },
    /** 次の休憩を、この住所の行の後ろへ動かす */
    moveRest: op((s, addr, now) => moveRest(s, addr, now)),
    /** 短い版へ切り替える（§3-9）。steps＝短い版の列 */
    toShort: (steps) => { if (st && !st.short && !st.ask) handle(R.switchSteps(st, steps, clock.now())); },
    /** 部品の出来事（k: 'part'）を記録に足す。終わった後（中断の理由）でもよい */
    record(ev) {
      if (!st || !ev) return;
      const e = { t: clock.now(), ...ev, k: 'part' };
      st.events.push(e);
      deps.bus?.emit('run.event', e);
      save(clock.now());
    },
    /**
     * 止めた回の答え（k: 'stop'・core/stops.js の stopEvent）を、終わった実行の記録に足す。
     * 結果の画面を読み直した後（実行の状態が無い）は、端末に残した last から続ける。足せなければ false
     */
    answer(run, ev) {
      const last = store.get('last');
      const mine = last && last.run === run ? last : null;
      if (mine && (!st || (st.done && st.run !== run))) st = mine;
      if (!st || !st.done || st.run !== run || !ev) return false;
      if (mine && mine.measSaved) st.measSaved = true; // 計測の確定（meas.js）は last にだけ付くので、上書きで消さない
      const e = { t: clock.now(), ...ev, k: 'stop' };
      st.events.push(e);
      deps.bus?.emit('run.event', e);
      save(clock.now());
      return true;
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
      const real = (a) => a.filter((x) => !x.choice && !x.prep && !x.rest).length; // 選ぶ行・猶予・休憩は数えない
      return {
        step, nextStep: st.steps[st.idx + 1] || null,
        measure: isMeasure(step), watch: isMeasure(step) && !!step.watch, elapsed: R.elapsedMs(st, now) + (step?.held?.ms || 0), choice: step && step.choice ? step : null,
        left: R.remainingMs(st, now), end: R.endTime(st, now), delay: R.delaySec(st, now), grp: groupLeft(st, now), all: allLeft(st, now),
        paused: st.pausedAt != null, ask: !!st.ask, done: st.done, idx: Math.max(0, real(st.steps.slice(0, st.idx + 1)) - 1), count: real(st.steps), short: !!st.short,
        undo: undoable(st, now), rest: restOf(), solo: !!st.solo,
      };
    },
  };
}
