// @ts-check
// 本体：データの読み込み・係の組み立て・画面の切り替え（SPEC §6-9）。短く保つ。
import { makeBus } from './core/bus.js';
import { systemClock } from './core/clock.js';
import { validateAll } from './core/schema.js';
import { flatten } from './core/flatten.js';
import { NEXT_WORD } from './core/cues.js';
import { makeOutbox } from './core/log.js';
import { openStore, storePrefix } from './ports/store.js';
import { makeRemote } from './ports/remote_github.js';
import * as audio from './ports/audio.js';
import { makeSession } from './screens/run/session.js';
import { runId } from './screens/fmt.js';
import * as home from './screens/home/home.js';
import * as run from './screens/run/run.js';
import * as result from './screens/result/result.js';
import * as settings from './screens/settings/settings.js';
import * as start from './screens/start/start.js';

const SCREENS = { home, run, result, settings, start };
const RECORDS_REPO = 'yamanezumi42/regime-records'; // 記録の置き場（非公開）
const getJSON = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u))));

/** @type {any} */
const app = {};
let current = null;

function go(name) {
  const h = `#/${name}`;
  if (location.hash !== h) location.hash = h; else show();
}

function show() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1] || 'home';
  const scr = SCREENS[name] || home;
  if (scr === run && !app.session.state) { go('home'); return; }
  if (scr === start && app.session.state && !app.session.state.done) { go('run'); return; }
  if (current) current.unmount();
  current = scr;
  const el = /** @type {HTMLElement} */ (document.getElementById('app'));
  el.dataset.screen = name;
  document.querySelectorAll('.tab').forEach((t) => {
    if (t.getAttribute('href') === `#/${name}`) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  });
  scr.mount(el, app);
  if (scr === home) swSkipWaiting();
}

function voiceUrls(steps) {
  const map = {};
  const add = (t) => { if (t && app.voice[t]) map[`say:${t}`] = `data/voice/${app.voice[t]}`; };
  add(NEXT_WORD);
  for (const s of steps) add(s.say);
  return map;
}

async function startFlow(id) {
  audio.unlock();
  const steps = flatten(app.routines, id);
  await audio.prefetch(voiceUrls(steps));
  await audio.decodeAll();
  app.session.begin(steps, id, runId(app.clock.now()));
  go('run');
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
  const [version, index, voice] = await Promise.all([
    getJSON('version.json').catch(() => ({})),
    getJSON('data/routines/index.json'),
    getJSON('data/voice/index.json').catch(() => ({})),
  ]);
  const all = {};
  await Promise.all(index.routines.map(async (id) => {
    try { all[id] = await getJSON(`data/routines/${id}.json`); } catch { all[id] = null; }
  }));
  const { ok, bad } = validateAll(all);
  const conf = store.get('settings') || {};
  if (!conf.device) { conf.device = `w${Math.random().toString(36).slice(2, 7)}`; store.set('settings', conf); }
  audio.setVolume(conf.volume ?? 0.9);
  Object.assign(app, {
    beta, store, clock, bus: makeBus(), audio, routines: ok, bad, voice, settings: conf,
    version: { ...version, label: verLabel(version) }, go, startFlow,
    saveSettings: () => store.set('settings', conf),
  });
  wireRecords(store, clock);
  app.session = makeSession({ clock, store, play: audio.play, bus: app.bus, settings: conf });
  // ホームの流れの読み上げは先に取っておく（AudioContext はまだ作らない）
  const homeSteps = [...ok.values()].filter((r) => r.home).flatMap((r) => { try { return flatten(ok, r.id); } catch { return []; } });
  audio.prefetch(voiceUrls(homeSteps));
  window.addEventListener('hashchange', show);
  app.sendNow();
  if (app.session.restoreSaved()) go('run'); else show();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** 記録の溜めと送り（§6-6）。鍵は store の 'key' にだけ置き、画面・記録には出さない。 */
function wireRecords(store, clock) {
  app.secret = {
    has: () => !!store.get('key'),
    set: (v) => store.set('key', String(v)),
    clear: () => store.del('key'),
  };
  const remote = makeRemote({ repo: RECORDS_REPO, token: () => store.get('key') });
  app.outbox = makeOutbox({
    store, remote, meta: () => ({ device: app.settings.device, app: app.version.ver || '' }),
    onChange: () => app.bus.emit('outbox'),
  });
  app.sendNow = () => app.outbox.flush(clock.now()).then((r) => { app.bus.emit('outbox'); return r; });
  app.bus.on('run.event', (ev) => {
    const st = app.session?.state;
    if (!st || !ev || ev.k === 'cue') return;
    app.outbox.add(ev, st.run, st.flow, st.events.indexOf(ev));
    if (ev.k === 'run_end') app.sendNow();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') app.sendNow(); });
  window.addEventListener('online', () => app.sendNow());
}

boot().catch((e) => { console.error(e); });
