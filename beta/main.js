// @ts-check
// 本体：データの読み込み・係の組み立て・画面の切り替え（SPEC §6-9）。短く保つ。
import { makeBus } from './core/bus.js';
import { kindOf } from './core/kind.js';
import { systemClock } from './core/clock.js';
import { PREP_SEC, PREP_SAY } from './core/prep.js';
import { REST_NAME } from './core/rest.js';
import { makeOutbox } from './core/log.js';
import { lastPicks } from './core/select.js';
import { liveRuns } from './core/fix.js';
import { openStore, storePrefix } from './ports/store.js';
import { makeRemote } from './ports/remote_github.js';
import { makeHistory } from './ports/history.js';
import { makePush } from './ports/push.js';
import { makeTasks } from './ports/tasks_sync.js';
import { makeDays } from './ports/day_sync.js';
import { makeHomeData } from './ports/home_data.js';
import { makeRecords } from './ports/records_sync.js';
import { reloadApp } from './ports/reload.js';
import { copySecret } from './ports/clip.js';
import { loadModel } from './model.js';
import { makeLearner } from './learn.js';
import { makeRester } from './rest.js';
import { makeLive } from './live.js';
import { makeRoom } from './room.js';
import { makeOsewa } from './osewa.js';
import { makeAgain } from './again.js';
import { makeFresh } from './fresh.js';
import * as audio from './ports/audio.js';
import { makeSession } from './screens/run/session.js';
import { runId } from './screens/fmt.js';
import * as home from './screens/home/home.js';
import * as run from './screens/run/run.js';
import * as result from './screens/result/result.js';
import * as settings from './screens/settings/settings.js';
import * as start from './screens/start/start.js';
import { makeSound, closeAll } from './screens/corner/corner.js';
import { mountHeader, refreshHead, headOf } from './screens/header/header.js';
import { inRun, canOpen } from './screens/room/rest_bar.js';
import { applyLook } from './look.js';
import { paintEdge, fitScreen } from './edge.js';
import { makeTabs } from './ui/tabs.js';
import { closeSheets } from './ui/sheet.js';
import { uncover } from './ui/move.js';
import { makeIcons } from './core/icon_of.js';
import { FLAGS } from './flags.js';

const LAZY = {
  edit: () => import('./screens/edit/edit.js'),
  history: () => import('./screens/history/history.js'),
  plan: () => import('./screens/plan/plan.js'),
  stats: () => import('./screens/stats/stats.js'),
  tasks: () => import('./screens/tasks/tasks.js'),
  records: () => import('./screens/records/records.js'), // 記録のタブ（2026-12-22）
  room: () => import('./screens/room/room.js'), // リュズの部屋（2027-01-01）
  voice: () => import('./screens/voice/voice.js'), // 声の確かめ（URL で開くだけ）
};
const SCREENS = { home, run, result, settings, start };
const TABS = ['home', 'tasks', 'room', 'records'].filter((t) => FLAGS[t] !== false); // 切った画面はタブに出さない（flags.js）。設定は右上の歯車
const RECORDS_REPO = 'yamanezumi42/regime-records'; // 記録・ずらしの置き場（非公開）
const PUBLIC_REPO = 'yamanezumi42/regime'; // ルーティンの置き場（公開）
const fetchJSON = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u))));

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
  const open = name === 'room' && inRun(app); // 休憩の間だけ部屋を開ける（0秒で自動で戻る）
  if (open && !canOpen(app)) { go('run'); return; }
  if (scr === run && !app.session.state) { go('home'); return; }
  if (scr === start && app.session.state && !app.session.state.done) { go('run'); return; }
  app.tabs.leave(name);
  if (current) current.unmount();
  const el = /** @type {HTMLElement} */ (document.getElementById('app'));
  const view = /** @type {HTMLElement} */ (document.getElementById('view'));
  if (current !== scr) { el.scrollTop = 0; window.scrollTo(0, 0); }
  current = scr;
  closeAll();
  closeSheets();
  el.dataset.screen = name;
  el.dataset.edit = FLAGS.edit ? '1' : '0';
  el.dataset.tabs = TABS.includes(name) && !open ? '1' : '0';
  document.body.dataset.head = headOf(name); // 共通の右上（screens/header/）
  scr.mount(view, app);
  refreshHead();
  paintEdge();
  app.tabs.enter(name);
  uncover();
  if (scr === home) { swSkipWaiting(); app.pullDays?.(); app.backHome?.(); app.osewa?.wake(); }
}

function voiceUrls(steps) {
  const map = {};
  const add = (t) => { if (t && app.voice[t]) map[`say:${t}`] = () => app.data.sound(app.voice[t]); };
  add(PREP_SAY);
  add(REST_NAME);
  for (const s of steps) { add(s.say); (s.sayParts || []).forEach(add); }
  return map;
}

/** 始める前に、その列の音を用意する */
async function ready(steps) {
  await audio.prefetch(voiceUrls(steps));
  await audio.decodeAll();
}

/** pin＝休憩を動かした先（始める前の画面）・one＝ホームの「1つだけやる」から（切れ目で聞く・core/ask.js） */
async function startFlow(id, short = false, pin = null, one = false) {
  const cover = app.cover; // 覆いの動き（ui/move.js の paw）。覆い終わってから数え始める
  app.cover = null;
  audio.unlock();
  await app.prepareParts();
  const steps = app.stepsOf(id, { short });
  if (!steps.length) return;
  await ready(steps);
  await cover;
  const picks = lastPicks(liveRuns(app.history.runs())); // 選ぶ行の数え下げが0の時は前回選んだ方
  // 開いて確かめ（tests/smoke）だけ Prepare を外せる（window.__regimeNoPrep）。本人の端末では常に入る
  app.session.begin(steps, id, runId(app.clock.now()), { short, picks, one, rest: app.rest.opts(pin), ...(/** @type {any} */ (window).__regimeNoPrep ? { prep: 0 } : {}) });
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
  const kind = kindOf(location.pathname);
  if (kind === 'hajime') return; // 初めての人用の入口は first/first.js。本人の置き場へつなぐこの本体は動かさない
  const beta = kind === 'beta';
  const store = await openStore(storePrefix(location.pathname));
  const clock = systemClock(() => Date.now());
  navigator.storage?.persist?.().catch(() => {});
  const conf = store.get('settings') || {};
  app.recRemote = makeRemote({ repo: RECORDS_REPO, token: () => store.get('key') });
  app.data = makeHomeData({ store, clock, beta, remote: app.recRemote, fetchJSON, open: FLAGS.openData !== false, // 本人の流れ・予定・声（非公開・2027-01-02）
    meta: () => ({ device: conf.device, app: app.version.ver || '' }) });
  const { getJSON } = app.data;
  const [version, roomTable] = await Promise.all([
    fetchJSON('version.json').catch(() => ({})),
    FLAGS.room !== false ? getJSON('data/room.json').catch(() => null) : null,
    app.data.ready(),
  ]);
  const [voice, icons] = await Promise.all([getJSON('data/voice/index.json').catch(() => ({})), getJSON('data/icons.json').catch(() => null)]);
  if (!conf.device) { conf.device = `w${Math.random().toString(36).slice(2, 7)}`; store.set('settings', conf); }
  audio.setVolume(conf.volume ?? audio.DEFAULT_VOLUME);
  audio.setMute(conf.mute === true);
  audio.setTts(conf.tts !== false);
  Object.assign(app, {
    beta, flags: FLAGS, icons: makeIcons(icons), store, clock, bus: makeBus(), audio, voice, settings: conf, history: makeHistory(store),
    version: { ...version, label: verLabel(version) }, go, startFlow, ready, toShort, applyLook,
    saveSettings: () => store.set('settings', conf),
  });
  applyLook(conf);
  fitScreen();
  app.sound = makeSound(app);
  mountHeader(/** @type {HTMLElement} */ (document.getElementById('hd')), app);
  app.tabs = makeTabs(/** @type {HTMLElement} */ (document.querySelector('.tabs')), go, (n) => TABS.includes(n));
  wireNav();
  wireRecords(store, clock);
  app.reload = () => reloadApp({
    sw: navigator.serviceWorker, flushed: () => store.flushed(), reload: () => location.reload(),
    send: () => Promise.all([app.sendNow(), app.pubSync?.flush(), app.planSync?.flush(), app.tasks?.flush(), app.days?.flush(), app.room?.sync.flush()]),
  });
  app.push = makePush({ store, beta, device: () => conf.device });
  app.pubRemote = makeRemote({ repo: PUBLIC_REPO, token: () => store.get('key') });
  app.days = makeDays({ store, remote: app.recRemote }); // その日だけのルーティン（非公開の置き場・2026-12-22）
  await loadModel(app, { getJSON, rec: app.recRemote, timer: (fn, ms) => setTimeout(fn, ms), days: app.days });
  app.records = makeRecords({ store, remote: app.recRemote, onChange: () => app.bus.emit('records'), local: () => app.history.runs(), today: () => app.today() }); // 記録のタブ（summary/daily.json・読むだけ＋端末の記録の薬）
  app.tasks = makeTasks({ store, remote: app.recRemote, stamp: () => app.stamp(), onChange: () => app.bus.emit('tasks') });
  const ok = app.routines;
  app.session = makeSession({ clock, store, play: audio.play, bus: app.bus, settings: conf, prep: PREP_SEC });
  app.learner = makeLearner(app); // 実測で秒を直す（2027-01-01）
  app.rest = makeRester(app); // 25分くらいの切れ目の休憩（2027-01-01）
  app.live = makeLive(app, { remote: app.recRemote }); // 速足し（2027-01-01）
  app.again = makeAgain(app); // 途中でやめた流れの続き（2027-01-01）
  app.backHome = makeFresh(app, { data: app.data, atHome: () => current === home, reload: () => location.reload() }); // 新しい部品も読み直す（2027-01-01）
  if (roomTable) app.room = makeRoom(app, roomTable); // 素材と家具（2027-01-01）
  if (app.room && FLAGS.osewa) app.osewa = await makeOsewa(app, getJSON); // クエスト・フミ・手紙（2027-01-01・初めは切）
  app.startParts();
  // ホームの流れの読み上げは先に取っておく（AudioContext はまだ作らない）
  const homeSteps = [...ok.values()].filter((r) => r.home).flatMap((r) => app.stepsOf(r.id));
  audio.prefetch(voiceUrls(homeSteps)).then(() => app.data.report());
  window.addEventListener('hashchange', show);
  app.sendNow();
  app.pubSync.flush();
  app.planSync.flush();
  app.pullPlan();
  app.pullDays();
  app.tasks.pull().then(() => app.tasks.flush());
  app.records.pull();
  app.days.flush();
  const back = app.session.restoreSaved();
  app.room?.start();
  if (back) go('run'); else show();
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
  app.outbox = makeOutbox({
    store, remote: app.recRemote, meta: () => ({ device: app.settings.device, app: app.version.ver || '' }),
    onChange: () => app.bus.emit('outbox'),
  });
  app.sendNow = () => app.outbox.flush(clock.now()).then((r) => { app.bus.emit('outbox'); return r; });
  app.bus.on('run.event', (ev) => {
    const st = app.session?.state;
    if (!st || !ev || ev.k === 'cue') return;
    if (ev.k === 'item_end' || ev.k === 'run_end') { try { app.room?.tick(true); } catch (e) { console.error(e); } } // 素材
    app.outbox.add(ev, st.run, st.flow, st.events.indexOf(ev));
    app.history.add(ev, st.run, st.flow);
    if (ev.k === 'stop') { try { app.learner?.answered(st.run); } catch (e) { console.error(e); } } // 止めた時間の答えで秒を計算し直す
    if (ev.k === 'rest_end' && st.solo) app.sendNow();
    if (ev.k !== 'run_end') return;
    try { app.learner?.ended(st.run); } catch (e) { console.error(e); } // 直せなくても流れは終わる
    app.sendNow().then(() => app.room?.sync.flush());
  });
  const all = () => { app.sendNow().then(() => app.room?.sync.flush()); app.pubSync?.flush(); app.planSync?.flush(); app.tasks?.flush(); app.days?.flush(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') all(); else { app.pullDays?.(); app.backHome?.(); app.osewa?.wake(); } });
  window.addEventListener('online', all);
}

boot().catch((e) => { console.error(e); });
