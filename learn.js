// @ts-check
// 実測で秒を直す係（2027-01-01 本人）：流れの終わりに1回だけ計算し、ふだんの直しの道（saveRoutine → doc_sync）で書く。
// 直した事・戻した事は、その回の記録に出来事で残す（k:'learn'＝直した行・k:'nolearn'＝戻した＝この回は計算に使わない）。
// k:'learn' は rows＝秒が変わった行・keep＝変わらなかった行。止めた時間の答えが変わると計算し直して足す（最後の1つが今の姿）。
// 出来事があるので、読み込み直しても同じ回で2回直さない。flags.js の edit が切でも動く。
import { rowsOf, applyRows, relearn, withMarks } from './core/learn.js';
import { iso } from './core/log.js';

/** @param {any} app */
export function makeLearner(app) {
  const runOf = (id) => app.history.runs().find((r) => r.run === id);
  const all = (r, k) => r.events.filter((e) => e.k === k);
  const has = (r, k) => all(r, k).pop(); // いちばん後の物

  function note(r, k, more) {
    const n = all(r, k).length; // 2つ目からは1ミリ秒ずつ後ろ（端末の記録は同じ時刻・同じ種類を2つ入れない）
    const t = has(r, 'run_end').t + n; // 終わりの時刻にそろえる（集計の「終わり」が延びない）。本当の時刻は at
    const ev = { t, k, at: iso(app.clock.now()), ...more };
    app.outbox.add(ev, r.run, r.flow, n ? `${k}${n + 1}` : k);
    app.history.add(ev, r.run, r.flow);
  }

  const moved = (x) => x.to !== x.from;
  function write(r, rows, docs) {
    note(r, 'learn', { rows: rows.filter(moved), keep: rows.filter((x) => !moved(x)) });
    for (const doc of docs) app.saveRoutine(doc);
  }

  return {
    /** 流れが終わった時（記録に run_end が入った後）に呼ぶ */
    ended(id) {
      const r = runOf(id);
      if (!r || !has(r, 'run_end')) return;
      const was = has(r, 'learn');
      if (was && !(has(r, 'reopen')?.t >= was.t)) return;
      if (was) { this.again(r, was); return; }
      const rows = rowsOf(app.history.runs(), id, app.routines).filter((x) => app.raw[x.r]).map((x) => ({ ...x, to: x.to ?? x.from }));
      const docs = applyRows(app.raw, rows.filter(moved), 'to', app.stamp);
      write(r, withMarks(app.raw, docs, rows), docs);
    },
    /** 続きから始めた回（k:'reopen'）が終わった：前半で直した行は今の合計で計算し直し、後半の行を足す（同じ回を2回数えない） */
    again(r, was) {
      if (has(r, 'nolearn')) return;
      const key = (x) => [x.r, x.e, x.over || '', x.short ? 's' : ''].join('|');
      const prev = [...was.rows, ...(was.keep || [])];
      const now = rowsOf(app.history.runs(), r.run, app.routines).filter((x) => app.raw[x.r]);
      const x = relearn(prev, now, app.raw, app.stamp) || { rows: prev, docs: [] };
      for (const doc of x.docs) app.saveRoutine(doc);
      const had = new Set(prev.map(key));
      const more = now.filter((y) => !had.has(key(y))).map((y) => ({ ...y, to: y.to ?? y.from }));
      const docs = applyRows(app.raw, more.filter(moved), 'to', app.stamp);
      write(r, [...x.rows, ...withMarks(app.raw, docs, more)], docs);
    },
    /** 止めた時間を「入れる／入れない」にした時（答えが記録に入った後）に呼ぶ。戻した回・直していない回は何もしない */
    answered(id) {
      const r = runOf(id);
      const was = r && !has(r, 'nolearn') && has(r, 'learn');
      if (!was) return;
      const x = relearn([...was.rows, ...(was.keep || [])], rowsOf(app.history.runs(), id, app.routines), app.raw, app.stamp);
      if (x) write(r, x.rows, x.docs);
    },
    /** 結果に出す行（戻した後・無い時は空） */
    rows(id) {
      const r = runOf(id);
      return r && !has(r, 'nolearn') ? has(r, 'learn')?.rows || [] : [];
    },
    /** その回で直した全部を元の秒へ */
    undo(id) {
      const r = runOf(id);
      const rows = this.rows(id);
      if (!r || !rows.length) return;
      note(r, 'nolearn', {});
      for (const doc of applyRows(app.raw, rows, 'from', app.stamp)) app.saveRoutine(doc);
      app.sendNow?.();
    },
  };
}
