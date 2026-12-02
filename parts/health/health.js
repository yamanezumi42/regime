// @ts-check
// 部品：健康データ（SPEC §3-20・§6-3 の stats.card）。集計に睡眠時間と歩数の7日分を並べる。
// 置き場（非公開 health/YYYY/MM/DD.json）は iPhone のショートカットが書く（手順_ショートカット.md）。形は core/health.js。
// 読んだファイルは端末に写して持つ（電波なしでも出す・2回目からは新しいファイルだけ読む）。
import { lastDays, avg, healthDirs } from '../../core/health.js';

const KEY = 'health:files';
const h = (min) => (min == null ? '' : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`);
const n = (v) => (v == null ? '' : v.toLocaleString('ja-JP'));

/** @type {any} */
let ctx = null;
let alive = false;

function draw(el) {
  const files = Object.values(ctx.store.get(KEY) || {});
  const rows = lastDays(files, ctx.today(), 7);
  if (rows.every((r) => r.sleepMin == null && r.steps == null)) { el.innerHTML = ''; return; }
  el.innerHTML = `<section class="set-group hl">
    <table class="stt-t">
      <thead><tr><th></th><th>${moon}</th><th>${walk}</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>${Number(r.day.slice(5, 7))}/${Number(r.day.slice(8))}</td><td>${h(r.sleepMin)}</td><td>${n(r.steps)}</td></tr>`).join('')}
      <tr class="hl-avg"><td></td><td>${h(avg(rows, 'sleepMin'))}</td><td>${n(avg(rows, 'steps'))}</td></tr></tbody>
    </table></section>`;
}

/** 置き場から今月と前の月のファイルを読む（写しに無い物だけ） */
async function pull(el) {
  if (!ctx.remote || !ctx.remote.ready()) return;
  const have = ctx.store.get(KEY) || {};
  let got = 0;
  for (const dir of healthDirs(ctx.today())) {
    const list = await ctx.remote.list(dir);
    for (const f of list) {
      if (f.type !== 'file' || !/\.json$/.test(f.name) || have[f.path]) continue;
      const j = await ctx.remote.get(f.path);
      if (j) { have[f.path] = j; got += 1; }
    }
  }
  if (got) { ctx.store.set(KEY, have); if (alive) draw(el); }
}

const moon = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-label="睡眠"><path d="M14.5 3.2A8.8 8.8 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2z"/></svg>';
const walk = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-label="歩数"><circle cx="13" cy="4" r="2"/><path d="M10.5 7.5 14 7l3 4.2 2.6.8-.5 1.9-3.4-1-1.3-1.8-.8 3.6 2.4 2.6V22h-2v-4l-2.4-2.4L10.3 22H8.2l2.2-9-1.6.8V17h-2v-4.4z"/></svg>';

export default {
  id: 'health',
  start(c) { ctx = c; },
  mount(slot, el) {
    alive = true;
    draw(el);
    pull(el).catch(() => {});
  },
  unmount() { alive = false; },
};
