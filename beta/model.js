// @ts-check
// データの係：ルーティン・予定の決まり・ずらし・部品を読み、端末の直しを重ね、今日の列を出す。
// 直した物は doc_sync で置き場へ（ルーティン＝公開リポジトリ・ずらし＝非公開リポジトリ）。
import { liveRuns } from './core/fix.js';
import { validateAll } from './core/schema.js';
import { mergeRoutine, mergeIndex, mergeDays } from './core/merge.js';
import { dayPlan, stepsFor, logicalDay, tagDone, tagsInFlows, monthOf, addDays } from './core/plan.js';
import { totalSec } from './core/flatten.js';
import { ifMatch } from './core/cond.js';
import { dayRoutines } from './core/day.js';
import { iso } from './core/log.js';
import { makeDocSync } from './ports/doc_sync.js';
import { makeGcal } from './ports/gcal.js';

const IDX = 'routines/index';

/**
 * @param {any} app
 * @param {{ getJSON: (u: string) => Promise<any>, pub: any, rec: any, timer: any, days?: any }} io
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
  // 並行に読むが、入れる順は index.json の順（届いた順に入れるとホームの並びが開くたびに変わった・2026-12-22 本人「更新ボタンを押すたびに順番が変わる」）
  const got = await Promise.all(index.routines.map(async (id) => {
    let f = null;
    try { f = await io.getJSON(`data/routines/${id}.json`); } catch { f = null; }
    const o = pubSync.overlay(`routines/${id}`, f);
    return o === undefined ? null : o;
  }));
  const raw = {};
  index.routines.forEach((id, i) => { raw[id] = got[i]; });

  /** @type {Map<string, any>} */
  const parts = new Map();
  try {
    const reg = await io.getJSON('parts/registry.json');
    const on = app.settings.parts || {};
    await Promise.all(reg.filter((p) => (p.id in on ? on[p.id] : p.default)).map(async (p) => {
      try {
        parts.set(p.id, (await import(`./parts/${p.id}/${p.id}.js`)).default);
        if (p.css && typeof document !== 'undefined') {
          const l = document.createElement('link');
          l.rel = 'stylesheet'; l.href = `parts/${p.id}/${p.id}.css`;
          document.head.appendChild(l);
        }
      } catch { /* 部品が落ちても本体は進む */ }
    }));
    app.registry = reg;
  } catch { app.registry = []; }

  let remotePlan = app.store.get('plan:remote') || {};

  /** その日だけのルーティン（非公開の置き場・core/day.js）。公開と同じ id は公開が勝つ。今日でない物はホームに出さない */
  let dayIds = new Set();
  let builtOn = '';
  function rebuild() {
    builtOn = today();
    const extra = io.days ? dayRoutines(io.days.docs(), today(), new Set(Object.keys(raw))) : {};
    dayIds = new Set(Object.keys(extra));
    const { ok, bad } = validateAll({ ...raw, ...extra });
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
    const runs = liveRuns(app.history.runs()); // 削除した記録は「やった」に数えない
    return dayPlan(key, { schedule, shifts: shifts(), today: today(), runnable: app.runnable, done: (k, t) => tagDone(runs, k, t) });
  }

  /** 部品へ渡す物（§6-3）。部品は本体の中身を直接触らず、これだけを使う */
  const partCtx = () => ({
    today, planOf, bus: app.bus, clock: app.clock, store: app.store, settings: app.settings,
    getJSON: io.getJSON, remote: io.rec, schedule, stamp,
    /** Google カレンダーの写し（予定表の画面と同じ物を1つだけ） */
    gcal: () => app.gcal || (app.gcal = makeGcal({ remote: app.recRemote || io.rec, store: app.store, onChange: () => app.bus.emit('data') })),
    record: (ev) => app.session?.record(ev), send: () => app.sendNow?.(),
    steps: () => app.session?.state?.steps || [],
    current: () => app.session?.view()?.step || null, next: () => app.session?.next(), beta: !!app.beta,
    state: () => app.session?.state || null, pause: () => app.session?.pause(), resume: () => app.session?.resume(),
    /** 部品の行（住所 prefix の下の歩）を途中で終えて、その後ろへ（ポモドーロの「終わる」・2026-12-22） */
    leave: (prefix) => app.session?.leave(prefix),
    push: app.push || null,
    flows: () => [...(app.routines || new Map()).values()].filter((r) => r.home).map((r) => ({ id: r.id, name: r.name })),
  });

  /** 部品の1歩を、部品の中身（1歩・何歩か・無し）に置き換える。切・落ちた部品の1歩は外す */
  function resolveParts(steps) {
    const ctx = partCtx();
    return steps.flatMap((s) => {
      if (!s.part) return [s];
      const p = parts.get(s.part);
      try {
        const r = p && p.resolve ? p.resolve(s, ctx) : null;
        return (Array.isArray(r) ? r : [r]).filter(Boolean);
      } catch { return []; }
    });
  }

  /** 差し込み口に出る部品：[{ id, mod }]（入で読み込めた物だけ） */
  function slotParts(slot) {
    return (app.registry || []).filter((p) => parts.has(p.id) && (p.slots || []).includes(slot))
      .map((p) => ({ id: p.id, mod: parts.get(p.id) }));
  }

  /** 読み込んだ部品の start を1回ずつ（session ができた後に main から） */
  function startParts() {
    for (const [id, m] of parts) { try { m.start?.(partCtx()); } catch (e) { console.error(id, e); } }
  }

  /** 流れを始める前の用意（天気を取る等）。待つのは ms まで */
  function prepareParts(ms = 3000) {
    const jobs = [...parts.values()].filter((m) => m.prepare).map((m) => Promise.resolve().then(() => m.prepare(partCtx())).catch(() => {}));
    return Promise.race([Promise.all(jobs), new Promise((r) => io.timer(r, ms))]);
  }

  /** その日の事実（行の条件 "if" が見る）：部品の facts を重ねた物。切・落ちた部品の分は無い＝取れなかった扱い */
  function factsOf() {
    const ctx = partCtx();
    const out = {};
    for (const m of parts.values()) { try { Object.assign(out, m.facts?.(ctx) || {}); } catch { /* 無い扱い */ } }
    return out;
  }

  /** 今日の流れの列（その日の予定・部品を当てた物） */
  function stepsOf(flowId, opt = {}) {
    const cond = (c) => ifMatch(c, factsOf());
    try { return resolveParts(stepsFor(app.routines, flowId, planOf(today()), { cond, ...opt })); } catch { return []; }
  }

  rebuild();
  Object.assign(app, {
    raw, index, schedule, media, parts, pubSync, planSync,
    stamp, rebuild, today, planOf, stepsOf, factsOf, shifts, slotParts, startParts, prepareParts,
    /** 短い版がある（通常と列が違う）か */
    hasShort(flowId) {
      const a = stepsOf(flowId);
      const b = stepsOf(flowId, { short: true });
      return b.length > 0 && (a.length !== b.length || totalSec(a) !== totalSec(b));
    },
    /** ルーティン1つを直して保存（端末ですぐ効く・置き場へ送る） */
    saveRoutine(r) {
      if (dayIds.has(r.id)) return; // その日だけのルーティンは読むだけ（直すのは Claude の tools/day.py）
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
    /** その日だけのルーティンか（読むだけ） */
    isDay: (id) => dayIds.has(id),
    /** 非公開の置き場からその日だけのルーティンを読み直す（起動時・ホームに戻った時）。日付が変わった時のためにいつも組み直す */
    async pullDays() {
      let r = { changed: false };
      if (io.days) { try { r = await io.days.pull(); } catch { /* 前の物のまま */ } }
      if (!r.changed && builtOn === today()) return; // 変わっていなければ画面を描き直さない
      rebuild();
      app.bus.emit('data');
    },
    /** その日だけのルーティンを左へスライドして削除（hidden: true・ファイルは消さない） */
    hideDay(id) {
      if (!io.days || !dayIds.has(id)) return;
      const p = io.days.hide(id);
      rebuild();
      app.bus.emit('data');
      return p;
    },
    /** ホームのカードを左へスライドして「隠す」＝今日だけ出さない（明日また出る・この端末だけ・2026-12-22 本人） */
    hideToday(id) {
      const h = app.store.get('home:hide');
      const ids = h && h.day === today() ? h.ids : [];
      if (!ids.includes(id)) app.store.set('home:hide', { day: today(), ids: [...ids, id] });
      app.bus.emit('data');
    },
    hiddenToday(id) { const h = app.store.get('home:hide'); return !!h && h.day === today() && h.ids.includes(id); },
    /** ホームのカードを左へスライドして「削除」＝ずっとホームから外す。データは消さない（ふだんの流れ＝home を外す・直す入口の「ホームに出す」で戻せる／その日だけ＝hidden: true） */
    removeHome(id) {
      if (dayIds.has(id)) return app.hideDay(id);
      const r = raw[id];
      if (!r || !r.home) return;
      app.saveRoutine({ ...r, home: false, stamp: { ...(r.stamp || {}), head: stamp() } });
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
