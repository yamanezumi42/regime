// @ts-check
// データの係：ルーティン・予定の決まり・ずらし・部品を読み、端末の直しを重ね、今日の列を出す。
// 直した物は doc_sync で置き場へ（ルーティン＝公開リポジトリ・ずらし＝非公開リポジトリ）。
import { validateAll } from './core/schema.js';
import { mergeRoutine, mergeIndex, mergeDays } from './core/merge.js';
import { dayPlan, stepsFor, logicalDay, tagDone, tagsInFlows, monthOf, addDays } from './core/plan.js';
import { totalSec } from './core/flatten.js';
import { iso } from './core/log.js';
import { makeDocSync } from './ports/doc_sync.js';

const IDX = 'routines/index';

/**
 * @param {any} app
 * @param {{ getJSON: (u: string) => Promise<any>, pub: any, rec: any, timer: any }} io
 */
export async function loadModel(app, io) {
  const pre = app.beta ? 'beta/' : '';
  const onChange = () => app.bus.emit('sync');
  const pubSync = makeDocSync({
    store: app.store, key: 'pubdocs', remote: io.pub, timer: io.timer, onChange,
    pathOf: (id) => `${pre}data/${id}.json`,
    merge: (id, a, b) => (id === IDX ? mergeIndex(a, b) : mergeRoutine(a, b)),
    msg: (id) => `${app.settings.device} ${id}`,
  });
  const planSync = makeDocSync({
    store: app.store, key: 'plandocs', remote: io.rec, timer: io.timer, onChange,
    pathOf: (m) => `plan/${m}.json`, merge: (_, a, b) => mergeDays(a, b), msg: (m) => `${app.settings.device} plan ${m}`,
  });

  const [fIndex, schedule, media] = await Promise.all([
    io.getJSON('data/routines/index.json').catch(() => ({ schema: 1, routines: [] })),
    io.getJSON('data/schedule.json').catch(() => ({ schema: 1, bedtime: '23:30', tags: {} })),
    io.getJSON('data/media/index.json').catch(() => ({ files: [] })),
  ]);
  const index = pubSync.overlay(IDX, fIndex);
  const raw = {};
  await Promise.all(index.routines.map(async (id) => {
    let f = null;
    try { f = await io.getJSON(`data/routines/${id}.json`); } catch { f = null; }
    const o = pubSync.overlay(`routines/${id}`, f);
    raw[id] = o === undefined ? null : o;
  }));

  /** @type {Map<string, any>} */
  const parts = new Map();
  try {
    const reg = await io.getJSON('parts/registry.json');
    const on = app.settings.parts || {};
    await Promise.all(reg.filter((p) => (p.id in on ? on[p.id] : p.default)).map(async (p) => {
      try { parts.set(p.id, (await import(`./parts/${p.id}/${p.id}.js`)).default); } catch { /* 部品が落ちても本体は進む */ }
    }));
    app.registry = reg;
  } catch { app.registry = []; }

  let remotePlan = app.store.get('plan:remote') || {};

  function rebuild() {
    const { ok, bad } = validateAll(raw);
    app.routines = ok;
    app.bad = bad;
    app.runnable = tagsInFlows(ok);
  }

  function stamp() {
    app.settings.seq = (app.settings.seq || 0) + 1;
    app.saveSettings();
    return { at: iso(app.clock.now()), by: app.settings.device, seq: app.settings.seq };
  }

  function shifts() {
    const out = {};
    const local = planSync.all();
    for (const m of new Set([...Object.keys(remotePlan), ...Object.keys(local)])) {
      Object.assign(out, mergeDays(remotePlan[m], local[m]));
    }
    return out;
  }

  const today = () => logicalDay(app.clock.now());

  function planOf(key) {
    const runs = app.history.runs();
    return dayPlan(key, { schedule, shifts: shifts(), today: today(), runnable: app.runnable, done: (k, t) => tagDone(runs, k, t) });
  }

  /** 部品の1歩を、部品の中身に置き換える。切・落ちた部品の1歩は外す */
  function resolveParts(steps) {
    const ctx = { today, planOf };
    return steps.flatMap((s) => {
      if (!s.part) return [s];
      const p = parts.get(s.part);
      try { return p && p.resolve ? [p.resolve(s, ctx)] : []; } catch { return []; }
    });
  }

  /** 今日の流れの列（その日の予定・部品を当てた物） */
  function stepsOf(flowId, opt = {}) {
    try { return resolveParts(stepsFor(app.routines, flowId, planOf(today()), opt)); } catch { return []; }
  }

  rebuild();
  Object.assign(app, {
    raw, index, schedule, media, parts, pubSync, planSync,
    stamp, rebuild, today, planOf, stepsOf, shifts,
    /** 短い版がある（通常と列が違う）か */
    hasShort(flowId) {
      const a = stepsOf(flowId);
      const b = stepsOf(flowId, { short: true });
      return b.length > 0 && (a.length !== b.length || totalSec(a) !== totalSec(b));
    },
    /** ルーティン1つを直して保存（端末ですぐ効く・置き場へ送る） */
    saveRoutine(r) {
      raw[r.id] = r;
      if (!index.routines.includes(r.id)) {
        index.routines.push(r.id);
        pubSync.put(IDX, { ...index });
      }
      pubSync.put(`routines/${r.id}`, r);
      rebuild();
      app.bus.emit('data');
    },
    /** その日のずらしを直す（patch＝{ add, remove, off, move } の全部） */
    setShift(key, patch) {
      const m = monthOf(key);
      const doc = { ...(planSync.get(m) || remotePlan[m] || {}) };
      doc[key] = { ...patch, ...stamp() };
      planSync.put(m, doc);
      app.bus.emit('data');
    },
    /** 非公開の置き場からずらしを取る（今月と来月） */
    async pullPlan() {
      if (!io.rec.ready()) return;
      const t = today();
      for (const m of [monthOf(t), monthOf(addDays(t, 31))]) {
        try {
          const r = await io.rec.read(`plan/${m}.json`);
          if (r.status === 200) remotePlan = { ...remotePlan, [m]: r.json };
        } catch { /* 電波なし */ }
      }
      app.store.set('plan:remote', remotePlan);
      app.bus.emit('data');
    },
  });
}
