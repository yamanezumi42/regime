// @ts-check
// 速足し：実行の画面が見えている間だけ置き場を読み、届いた操作を動いている流れに入れる（計算は core/live.js・書くのは tools/live.py・2027-01-01）。
// 変わっていない時の返事（304）は GitHub の回数に数えない。全部数えられても 2秒おき＝1時間1,800回で、上限5,000回の4割未満。
import { applyLive, fresh } from './core/live.js';
import { withChoices } from './core/select.js';
import { TTS } from './core/cues.js';
import { endTime, remainingMs } from './core/runner.js';
import { iso } from './core/log.js';

export const EVERY_MS = 2000;
const SLOW_MS = 15_000; // 残りの回数が少ない時
const BAD_MS = 60_000; // 断られた時（鍵・回数）
const LOW_LEFT = 1500;

/** @param {any} app @param {{ remote: any, timer?: (fn: () => void, ms: number) => any, clear?: (id: any) => void, visible?: () => boolean }} io */
export function makeLive(app, io) {
  const path = `live/${app.beta ? 'beta' : 'now'}.json`;
  const timer = io.timer || ((fn, ms) => setTimeout(fn, ms));
  const clear = io.clear || ((id) => clearTimeout(id));
  const visible = io.visible || (() => document.visibilityState === 'visible');
  const phone = `live/phone${app.beta ? '_beta' : ''}.json`;
  let etag = '';
  let ops = [];
  /** @type {any} */
  let onAdd = null;
  let id = 0;
  let busy = false;

  const kit = {
    part: (x) => (app.routines.has(x) ? withChoices(app.stepsOf(x)) : []),
    nameOf: (x) => app.routines.get(x)?.name || '',
    say: (name) => (app.voice[name] ? name : TTS + name), // 音声の無い文は端末の声で読む
  };

  /** 読んだ操作を今の回へ。入った行の名前を返す */
  function apply() {
    const st = app.session.state;
    if (!fresh(st, ops).length) return [];
    const out = app.session.live(ops, kit);
    if (out.length) app.ready(st.steps.filter((s) => s.live)).catch(() => {}); // 部品の声は後から用意（待たない）
    return out;
  }

  // show：聞かれた時だけ、残りの行を置き場へ返す（live/phone.json）。ふだんは何も書かない
  const answered = new Set();
  async function answer() {
    const st = app.session.state;
    const ask = ops.filter((x) => x.act === 'show' && !answered.has(x.id) && Math.abs(app.clock.now() - Date.parse(x.at)) < 60_000);
    if (!ask.length || !st || st.done) return;
    const now = app.clock.now();
    const s = st.steps[st.idx];
    const doc = { schema: 1, ask: ask.map((x) => x.id), at: iso(now), app: app.version?.ver || '', flow: st.flow, name: app.routines.get(st.flow)?.name || st.flow,
      paused: st.pausedAt != null, end: iso(endTime(st, now)), now: { name: s.name, left: Math.ceil(remainingMs(st, now) / 1000) },
      rows: st.steps.slice(st.idx + 1).map((x) => ({ name: x.name, sec: x.sec, ...(x.topName ? { part: x.topName } : {}), ...(x.rest ? { rest: true } : {}) })),
      done: st.events.filter((e) => e.k === 'live').slice(-10).map((e) => ({ id: e.item, act: e.act, ...(e.miss ? { miss: true } : {}) })) };
    const r = await io.remote.read(phone);
    const w = await io.remote.write(phone, doc, r.sha, 'phone live');
    if (w.ok) ask.forEach((x) => answered.add(x.id));
  }

  /** 1回読む。返す物＝次までの間 */
  async function pull() {
    let r;
    try { r = await io.remote.peek(path, etag); } catch { return EVERY_MS * 2; }
    if (r.status === 200 && r.json) { etag = r.etag; ops = r.json.ops || []; }
    if (r.status === 401 || r.status === 403 || r.status === 429) return BAD_MS;
    return r.left != null && r.left < LOW_LEFT ? SLOW_MS : EVERY_MS;
  }

  async function loop() {
    clear(id);
    if (busy || !onAdd || !visible() || !io.remote.ready()) return;
    busy = true;
    let ms = EVERY_MS;
    try {
      ms = await pull();
      const out = onAdd ? apply() : [];
      if (out.length) onAdd?.(out);
      if (onAdd) await answer();
    } catch (e) { console.warn('live', e); } finally { busy = false; }
    if (onAdd) id = timer(loop, ms);
  }

  return {
    path, loop, kit,
    /** 実行の画面が出ている間だけ読む。fn＝入った時の知らせ。返す物＝やめる関数 */
    watch(fn) {
      if (app.flags.live === false) return () => {};
      onAdd = fn;
      const vis = () => { if (visible()) loop(); else clear(id); };
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', vis);
      loop();
      return () => { onAdd = null; clear(id); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', vis); };
    },
  };
}
