// @ts-check
// 本体：データの読み込み・係の組み立て・画面の切り替え（SPEC §6-9）。短く保つ。
import { makeBus } from './core/bus.js';
import { systemClock } from './core/clock.js';
import { PREP_SEC, PREP_SAY } from './core/prep.js';
import { makeOutbox } from './core/log.js';
import { lastPicks } from './core/select.js';
import { liveRuns } from './core/fix.js';
import { openStore, storePrefix } from './ports/store.js';
import { makeRemote } from './ports/remote_github.js';
import { makeHistory } from './ports/history.js';
import { makePush } from './ports/push.js';
import { makeTasks } from './ports/tasks_sync.js';
import { makeDays } from './ports/day_sync.js';
import { makeRecords } from './ports/records_sync.js';
import { reloadApp } from './ports/reload.js';
import { copySecret } from './ports/clip.js';
import { loadModel } from './model.js';
import * as audio from './ports/audio.js';
import { makeSession } from './screens/run/session.js';
import { runId } from './screens/fmt.js';
import * as home from './screens/home/home.js';
import * as run from './screens/run/run.js';
import * as result from './screens/result/result.js';
import * as settings from './screens/settings/settings.js';
import * as start from './screens/start/start.js';
import { makeSound, closeAll } from './screens/corner/corner.js';
import { mountHeader, refreshHead, headOn } from './screens/header/header.js';
import { wireTips } from './screens/corner/tip.js';
import { FLAGS } from './flags.js';

const LAZY = {
  edit: () => import('./screens/edit/edit.js'),
  history: () => import('./screens/history/history.js'),
  plan: () => import('./screens/plan/plan.js'),
  stats: () => import('./screens/stats/stats.js'),
  tasks: () => import('./screens/tasks/tasks.js'),
  records: () => import('./screens/records/records.js'), // 記録のタブ（2026-12-22）
  voice: () => import('./screens/voice/voice.js'), // 声の確かめ（URL で開くだけ）
};
const SCREENS = { home, run, result, settings, start };
const TABS = ['home', 'tasks', 'records', 'plan', 'stats', 'settings'].filter((t) => FLAGS[t] !== false); // 切った画面はタブに出さない（flags.js）
const RECORDS_REPO = 'yamanezumi42/regime-records'; // 記録・ずらしの置き場（非公開）
const PUBLIC_REPO = 'yamanezumi42/regime'; // ルーティンの置き場（公開）
const getJSON = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u))));

/** @type {any} */
const app = {};
let current = null;

/** 画面の移り。履歴に積まない（2026-12-01：iOS の左端から引く「戻る」で実行・編集から抜けないように） */
function go(name) {
  const h = `#/${name}`;
  if (location.hash !== h) location.replace(h); else show();
}

let showing = 0;
async function show() {
  const my = ++showing;
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1] || 'home';
  if (!FLAGS.edit && (name === 'edit' || name === 'history')) { go('home'); return; } // 直す入口は切ってある（flags.js）
  if (FLAGS[name] === false) { go('home'); return; } // 予定表・集計も切ってある（flags.js）
  let scr = SCREENS[name];
  if (!scr && LAZY[name]) { try { scr = await LAZY[name](); } catch (e) { console.error(e); } }
  if (my !== showing) return;
  scr = scr || home;
  if (scr === run && !app.session.state) { go('home'); return; }
  if (scr === start && app.session.state && !app.session.state.done) { go('run'); return; }
  if (current) current.unmount();
  const el = /** @type {HTMLElement} */ (document.getElementById('app'));
  const view = /** @type {HTMLElement} */ (document.getElementById('view'));
  if (current !== scr) { el.scrollTop = 0; window.scrollTo(0, 0); }
  current = scr;
  closeAll();
  el.dataset.screen = name;
  el.dataset.edit = FLAGS.edit ? '1' : '0';
  el.dataset.tabs = TABS.includes(name) ? '1' : '0';
  document.body.dataset.head = headOn(name) ? '1' : '0'; // 共通のヘッダー（実行・入口だけ出さない）
  document.querySelectorAll('.tab').forEach((t) => {
    if (t.getAttribute('href') === `#/${name}`) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  });
  scr.mount(view, app);
  refreshHead();
  paintEdge();
  if (scr === home) swSkipWaiting();
}

function voiceUrls(steps) {
  const map = {};
  const add = (t) => { if (t && app.voice[t]) map[`say:${t}`] = `data/voice/${app.voice[t]}`; };
  add(PREP_SAY);
  for (const s of steps) { add(s.say); (s.sayParts || []).forEach(add); }
  return map;
}

async function startFlow(id, short = false) {
  audio.unlock();
  await app.prepareParts();
  const steps = app.stepsOf(id, { short });
  if (!steps.length) return;
  await audio.prefetch(voiceUrls(steps));
  await audio.decodeAll();
  const picks = lastPicks(liveRuns(app.history.runs())); // 選ぶ行の数え下げが0の時は前回選んだ方
  // 開いて確かめ（tests/smoke）だけ Prepare を外せる（window.__regimeNoPrep）。本人の端末では常に入る
  app.session.begin(steps, id, runId(app.clock.now()), { short, picks, ...(/** @type {any} */ (window).__regimeNoPrep ? { prep: 0 } : {}) });
  go('run');
}

/** 実行中に短い版へ（§3-9）。押した時だけ */
function toShort() {
  const st = app.session.state;
  if (!st || st.short) return;
  app.session.toShort(app.stepsOf(st.flow, { short: true }));
}

function verLabel(v) {
  if (!v || !v.at) return v && v.ver ? v.ver : '';
  const m = String(v.at).match(/^\d{4}-(\d\d)-(\d\d)T(\d\d):(\d\d)/);
  return m ? `${Number(m[1])}/${Number(m[2])} ${m[3]}:${m[4]}` : v.ver;
}

function swSkipWaiting() {
  navigator.serviceWorker?.getRegistration().then((r) => r?.waiting?.postMessage('skip')).catch(() => {});
}

async function boot() {
  const beta = /\/beta\//.test(location.pathname);
  const store = await openStore(storePrefix(location.pathname));
  const clock = systemClock(() => Date.now());
  navigator.storage?.persist?.().catch(() => {});
  const [version, voice] = await Promise.all([
    getJSON('version.json').catch(() => ({})),
    getJSON('data/voice/index.json').catch(() => ({})),
  ]);
  const conf = store.get('settings') || {};
  if (!conf.device) { conf.device = `w${Math.random().toString(36).slice(2, 7)}`; store.set('settings', conf); }
  audio.setVolume(conf.volume ?? audio.DEFAULT_VOLUME);
  audio.setMute(conf.mute === true);
  audio.setTts(conf.tts !== false);
  Object.assign(app, {
    beta, flags: FLAGS, store, clock, bus: makeBus(), audio, voice, settings: conf, history: makeHistory(store),
    version: { ...version, label: verLabel(version) }, go, startFlow, toShort, applyLook,
    saveSettings: () => store.set('settings', conf),
  });
  applyLook(conf);
  fitScreen();
  app.sound = makeSound(app);
  mountHeader(/** @type {HTMLElement} */ (document.getElementById('hd')), app);
  wireTips();
  wireNav();
  document.querySelectorAll('.tab').forEach((t) => { if (!TABS.includes((t.getAttribute('href') || '').slice(2))) t.remove(); });
  wireRecords(store, clock);
  app.reload = () => reloadApp({
    sw: navigator.serviceWorker, flushed: () => store.flushed(), reload: () => location.reload(),
    send: () => Promise.all([app.sendNow(), app.pubSync?.flush(), app.planSync?.flush(), app.tasks?.flush(), app.days?.flush()]),
  });
  app.push = makePush({ store, beta, device: () => conf.device });
  app.pubRemote = makeRemote({ repo: PUBLIC_REPO, token: () => store.get('key') });
  app.days = makeDays({ store, remote: app.recRemote }); // その日だけのルーティン（非公開の置き場・2026-12-22）
  await loadModel(app, { getJSON, pub: app.pubRemote, rec: app.recRemote, timer: (fn, ms) => setTimeout(fn, ms), days: app.days });
  app.records = makeRecords({ store, remote: app.recRemote, onChange: () => app.bus.emit('records'), local: () => app.history.runs(), today: () => app.today() }); // 記録のタブ（summary/daily.json・読むだけ＋端末の記録の薬）
  app.tasks = makeTasks({ store, remote: app.recRemote, stamp: () => app.stamp(), onChange: () => app.bus.emit('tasks') });
  const ok = app.routines;
  app.session = makeSession({ clock, store, play: audio.play, bus: app.bus, settings: conf, prep: PREP_SEC });
  app.startParts();
  // ホームの流れの読み上げは先に取っておく（AudioContext はまだ作らない）
  const homeSteps = [...ok.values()].filter((r) => r.home).flatMap((r) => app.stepsOf(r.id));
  audio.prefetch(voiceUrls(homeSteps));
  window.addEventListener('hashchange', show);
  app.sendNow();
  app.pubSync.flush();
  app.planSync.flush();
  app.pullPlan();
  app.pullDays();
  app.tasks.pull().then(() => app.tasks.flush());
  app.records.pull();
  app.days.flush();
  if (app.session.restoreSaved()) go('run'); else show();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', (e) => openFromNotice(e.data));
  }
}

/** 通知を押した時（SW が窓を動かせなかった時の代わり）：入口の # へ */
function openFromNotice(d) {
  if (!d || d.type !== 'open' || typeof d.url !== 'string') return;
  try {
    const u = new URL(d.url, location.href);
    if (u.origin === location.origin && u.hash) location.replace(u.hash);
  } catch { /* 読めない */ }
}

/** 中の住所のリンクも履歴に積まない・実行と編集の間は左の端から引く身振りを止める（2026-12-01 本人） */
function wireNav() {
  document.addEventListener('click', (e) => {
    const a = /** @type {HTMLElement} */ (e.target).closest?.('a[href^="#/"]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    const h = a.getAttribute('href') || '';
    if (location.hash !== h) location.replace(h); else show();
  });
  const guard = () => /^(run|edit|start|history)$/.test(document.getElementById('app')?.dataset.screen || '');
  document.addEventListener('touchstart', (e) => {
    const x = e.touches[0]?.clientX ?? 99;
    if (guard() && x < 16) e.preventDefault();
  }, { passive: false });
}

/** 記録の溜めと送り（§6-6）。鍵は store の 'key' にだけ置き、画面・記録には出さない。 */
function wireRecords(store, clock) {
  app.secret = {
    has: () => !!store.get('key'),
    set: (v) => store.set('key', String(v)),
    clear: () => store.del('key'),
    copy: () => copySecret(() => store.get('key')), // 本人の求めでコピーだけ（2026-12-22）。値は返さない
  };
  const remote = makeRemote({ repo: RECORDS_REPO, token: () => store.get('key') });
  app.recRemote = remote;
  app.outbox = makeOutbox({
    store, remote, meta: () => ({ device: app.settings.device, app: app.version.ver || '' }),
    onChange: () => app.bus.emit('outbox'),
  });
  app.sendNow = () => app.outbox.flush(clock.now()).then((r) => { app.bus.emit('outbox'); return r; });
  app.bus.on('run.event', (ev) => {
    const st = app.session?.state;
    if (!st || !ev || ev.k === 'cue') return;
    app.outbox.add(ev, st.run, st.flow, st.events.indexOf(ev));
    app.history.add(ev, st.run, st.flow);
    if (ev.k === 'run_end') app.sendNow();
  });
  const all = () => { app.sendNow(); app.pubSync?.flush(); app.planSync?.flush(); app.tasks?.flush(); app.days?.flush(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') all(); else app.pullDays?.(); });
  window.addEventListener('online', all);
}

/**
 * iOS のホーム画面アプリで、窓が画面より短く下に描かれない帯が出る時（2026-12-01b 実機：下 47pt＝上の端の高さ分）、
 * その高さを --clip-gap に入れる。下のタブ・実行の下の余白は env(safe-area-inset-bottom) からこの分を引く
 */
/** 端の色（theme-color）を body の色に合わせる。iOS が窓の外の帯を塗る色の手がかりを1つ増やす（2026-12-01d） */
function paintEdge() {
  let m = document.querySelector('meta[name="theme-color"]');
  if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'theme-color'); document.head.appendChild(m); }
  m.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

function fitScreen() {
  const set = () => {
    const nav = /** @type {any} */ (navigator);
    const tall = window.innerHeight > window.innerWidth;
    const gap = nav.standalone && tall ? Math.round(screen.height - window.innerHeight) : 0;
    const r = document.documentElement.style;
    if (gap > 0 && gap < 80) {
      r.setProperty('--clip-gap', `${gap}px`);
      r.setProperty('--top-extra', '16px'); // 2026-12-01d：上の端のぼかしが safe-area より下まで掛かる（WebKit bug 301994）
    } else { r.removeProperty('--clip-gap'); r.removeProperty('--top-extra'); }
  };
  set();
  window.addEventListener('resize', set);
}

/** 見た目の設定（§4-2・§5-5）：親の値を、親に用意した選び肢の変数へ向け直すだけ。色の値は書かない */
export function applyLook(conf) {
  const r = document.documentElement.style;
  const set = (k, v) => (v ? r.setProperty(k, v) : r.removeProperty(k));
  set('--font', conf.font ? `var(--font-${conf.font})` : '');
  set('--ui-zoom', conf.size ? String(conf.size) : '');
  set('--c-accent', conf.accent ? `var(--c-${conf.accent})` : '');
  set('--c-bg', conf.bg ? `var(--c-bg-${conf.bg})` : '');
  set('--c-surface', conf.bg ? `var(--c-surface-${conf.bg})` : '');
  set('--bg-image', conf.bgImage ? `var(--bg-${conf.bgImage})` : '');
}

boot().catch((e) => { console.error(e); });
