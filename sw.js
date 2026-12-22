// Service Worker（SPEC §6-8）。殻は「まず写し」、version.json と data/ の JSON は「まず通信、だめなら写し」。
// 下の2行は tools/stamp.py が書く。
const VER = '2026-12-22.6';
const FILES = ["./", "core/bus.js", "core/cal.js", "core/clock.js", "core/cond.js", "core/cues.js", "core/day.js", "core/denken.js", "core/edit.js", "core/fix.js", "core/flatten.js", "core/health.js", "core/link.js", "core/log.js", "core/merge.js", "core/news.js", "core/plan.js", "core/prep.js", "core/records.js", "core/run_more.js", "core/runner.js", "core/schema.js", "core/select.js", "core/stats.js", "core/tasks.js", "core/tree.js", "core/tree_write.js", "data/himari/3024d34122d1.m4a", "data/himari/38815ef37174.m4a", "data/himari/46065bf11ff7.m4a", "data/himari/d6b4b914330d.m4a", "data/himari/index.json", "data/media/index.json", "data/news.json", "data/routines/after_bath.json", "data/routines/am_bath.json", "data/routines/am_prep.json", "data/routines/am_protein.json", "data/routines/am_room.json", "data/routines/am_shave.json", "data/routines/am_wake.json", "data/routines/bath.json", "data/routines/bath1222.json", "data/routines/body.json", "data/routines/brush.json", "data/routines/check.json", "data/routines/commute.json", "data/routines/dressing_in.json", "data/routines/face.json", "data/routines/go_out.json", "data/routines/index.json", "data/routines/morning.json", "data/routines/morning_hair.json", "data/routines/night.json", "data/routines/rinse.json", "data/routines/salon1219.json", "data/routines/sauna.json", "data/routines/shampoo.json", "data/routines/study.json", "data/routines/study_free.json", "data/routines/tidy1217.json", "data/schedule.json", "data/voice/00afb3d185e9.m4a", "data/voice/016c6a8797d8.m4a", "data/voice/017d1075b2ad.m4a", "data/voice/0195586aa4cd.m4a", "data/voice/0286dd552c9b.m4a", "data/voice/034cbb65aff8.m4a", "data/voice/04ec2d591ad2.m4a", "data/voice/0578242ba466.m4a", "data/voice/0716d9708d32.m4a", "data/voice/0739e576f412.m4a", "data/voice/074206a1c9fc.m4a", "data/voice/082b5da4cd5b.m4a", "data/voice/08aed06cf496.m4a", "data/voice/091e6a7652ce.m4a", "data/voice/09ab9163c677.m4a", "data/voice/0a57cb53ba59.m4a", "data/voice/0ade7c2cf97f.m4a", "data/voice/0d0103544bee.m4a", "data/voice/0fa1166ce801.m4a", "data/voice/12c6fc06c99a.m4a", "data/voice/1574bddb75c7.m4a", "data/voice/16fdcc7e7746.m4a", "data/voice/1722bde3ab8d.m4a", "data/voice/1732b990b88c.m4a", "data/voice/17ba0791499d.m4a", "data/voice/19df98783f78.m4a", "data/voice/1b6453892473.m4a", "data/voice/1c8992464b49.m4a", "data/voice/1cca6ba28858.m4a", "data/voice/1d2550a33bce.m4a", "data/voice/1f03dcf5af04.m4a", "data/voice/2107650a41c7.m4a", "data/voice/22d200f8670d.m4a", "data/voice/244fb23d87ae.m4a", "data/voice/26df52e3947b.m4a", "data/voice/276c03d8d859.m4a", "data/voice/2b27492ada37.m4a", "data/voice/2c71b9fc7c27.m4a", "data/voice/2c91995bc867.m4a", "data/voice/2d0c8af807ef.m4a", "data/voice/2d3c1643a3b0.m4a", "data/voice/2e195644621a.m4a", "data/voice/2e5d8674bffd.m4a", "data/voice/2ec955ff02b7.m4a", "data/voice/2f7d823759c8.m4a", "data/voice/304fce687a69.m4a", "data/voice/30c9cb036b0d.m4a", "data/voice/310b86e0b62b.m4a", "data/voice/34b604afb81a.m4a", "data/voice/353edbb78af0.m4a", "data/voice/356a192b7913.m4a", "data/voice/35de9e2857d0.m4a", "data/voice/37cd13cccffc.m4a", "data/voice/39e25eb52b60.m4a", "data/voice/3b5ca976302a.m4a", "data/voice/3c468e131bd3.m4a", "data/voice/3c51ecae77f3.m4a", "data/voice/3cc8150c041b.m4a", "data/voice/463204e6e018.m4a", "data/voice/472b07b9fcf2.m4a", "data/voice/47ac838b3a7a.m4a", "data/voice/4a03724500f7.m4a", "data/voice/4a0a7b92da42.m4a", "data/voice/4bc6a7246c6b.m4a", "data/voice/4c4679796d18.m4a", "data/voice/4d134bc07221.m4a", "data/voice/4ebe553e4f0e.m4a", "data/voice/4fe0db935883.m4a", "data/voice/50cf8fc76f62.m4a", "data/voice/52e1d4112444.m4a", "data/voice/562112cd3152.m4a", "data/voice/56cee4a6f396.m4a", "data/voice/589e8194a751.m4a", "data/voice/59eef6525f40.m4a", "data/voice/5b384ce32d8c.m4a", "data/voice/5be5cb5c4743.m4a", "data/voice/5d35f269c654.m4a", "data/voice/5d4e6f554ae5.m4a", "data/voice/5dc37f37bd06.m4a", "data/voice/5df6fdc79ecc.m4a", "data/voice/604f0d6ad2b3.m4a", "data/voice/632667547e7c.m4a", "data/voice/6545e00ca9cd.m4a", "data/voice/67140328b2ab.m4a", "data/voice/676fd36f18f0.m4a", "data/voice/6ba19dd71915.m4a", "data/voice/6cce5085be33.m4a", "data/voice/6d28a84b0311.m4a", "data/voice/71f6310074b3.m4a", "data/voice/73311b7fec25.m4a", "data/voice/7417622d4b23.m4a", "data/voice/761f22b2c159.m4a", "data/voice/765f92377795.m4a", "data/voice/76c5d9145145.m4a", "data/voice/7719a1c782a1.m4a", "data/voice/77de68daecd8.m4a", "data/voice/7994961948c6.m4a", "data/voice/79c49a501607.m4a", "data/voice/7b52009b64fd.m4a", "data/voice/7d4ffdcd5231.m4a", "data/voice/7e70946441cc.m4a", "data/voice/7f4e97314c8b.m4a", "data/voice/80123ad09777.m4a", "data/voice/816912821508.m4a", "data/voice/83e205e17433.m4a", "data/voice/849bb725b856.m4a", "data/voice/85a7d5359602.m4a", "data/voice/8758ee88c358.m4a", "data/voice/87815b87c8ba.m4a", "data/voice/887309d048be.m4a", "data/voice/88f6893cdadc.m4a", "data/voice/8a0c89f68d9c.m4a", "data/voice/8b21d903c09f.m4a", "data/voice/8dd7ad896644.m4a", "data/voice/902ba3cda188.m4a", "data/voice/9039694ed51d.m4a", "data/voice/91032ad7bbcb.m4a", "data/voice/92362882c4f3.m4a", "data/voice/92cfceb39d57.m4a", "data/voice/94738d1e340f.m4a", "data/voice/959af1294db7.m4a", "data/voice/95e581de36cc.m4a", "data/voice/971db8916edc.m4a", "data/voice/972a67c48192.m4a", "data/voice/9832b0190026.m4a", "data/voice/98fbc42faedc.m4a", "data/voice/991fb166c7a3.m4a", "data/voice/9a97fc3ae6bd.m4a", "data/voice/9b141b1b58bc.m4a", "data/voice/9be72b9e3b74.m4a", "data/voice/9c7874bb1a48.m4a", "data/voice/9dc60319773f.m4a", "data/voice/9e087bbaa748.m4a", "data/voice/9e6a55b6b456.m4a", "data/voice/a128579869e4.m4a", "data/voice/a1f80c46beed.m4a", "data/voice/a216050dd0db.m4a", "data/voice/a27d2b5c9fec.m4a", "data/voice/a37c5685a038.m4a", "data/voice/a534d628b654.m4a", "data/voice/a5e928afc84c.m4a", "data/voice/a64a4b3f14e3.m4a", "data/voice/a6cfa7740343.m4a", "data/voice/a786644a793d.m4a", "data/voice/a7e40f39653f.m4a", "data/voice/a8c5d0c91200.m4a", "data/voice/a903a8bd2a18.m4a", "data/voice/a9908d289ad8.m4a", "data/voice/aa771f959571.m4a", "data/voice/ac1a0695fcf5.m4a", "data/voice/ac3478d69a3c.m4a", "data/voice/ae0c04f2720f.m4a", "data/voice/af3e133428b9.m4a", "data/voice/b1d5781111d8.m4a", "data/voice/b23b4cf20e13.m4a", "data/voice/b30e0c469dab.m4a", "data/voice/b3f0c7f6bb76.m4a", "data/voice/b465c47367f8.m4a", "data/voice/b6589fc6ab0d.m4a", "data/voice/b6692ea5df92.m4a", "data/voice/b7103ca278a7.m4a", "data/voice/b888b29826bb.m4a", "data/voice/bb43a60e9ea7.m4a", "data/voice/bbbffdcad6ef.m4a", "data/voice/bc33ea4e26e5.m4a", "data/voice/bce951adbc0e.m4a", "data/voice/bd307a3ec329.m4a", "data/voice/bd67019a0079.m4a", "data/voice/be068b3a61ca.m4a", "data/voice/c1dfd96eea8c.m4a", "data/voice/c404a20d7066.m4a", "data/voice/c60a5a71364f.m4a", "data/voice/c88b4b38d2e4.m4a", "data/voice/c8d6e6feee2f.m4a", "data/voice/ca3512f4dfa9.m4a", "data/voice/ca9f121d6b00.m4a", "data/voice/cb4e5208b4cd.m4a", "data/voice/cb7a1d775e80.m4a", "data/voice/ce1f1bd3f9c6.m4a", "data/voice/cea3413a1d49.m4a", "data/voice/cf646ec34de4.m4a", "data/voice/cff744ea885c.m4a", "data/voice/d059a9b03374.m4a", "data/voice/d121c0d15300.m4a", "data/voice/d36d9493be19.m4a", "data/voice/d374cb1134d6.m4a", "data/voice/d435a6cdd786.m4a", "data/voice/d5651d5c615c.m4a", "data/voice/d604efa82500.m4a", "data/voice/d65ce3b240d1.m4a", "data/voice/d8590c888432.m4a", "data/voice/d86b004f1f4e.m4a", "data/voice/d885a6a3e5bd.m4a", "data/voice/da4b9237bacc.m4a", "data/voice/dacecf059452.m4a", "data/voice/dd8d4087323a.m4a", "data/voice/e02f4fb1f721.m4a", "data/voice/e093532759ea.m4a", "data/voice/e1822db470e6.m4a", "data/voice/e625bcbe4162.m4a", "data/voice/e69174200953.m4a", "data/voice/e69cfb6914bd.m4a", "data/voice/e6b421aa440b.m4a", "data/voice/e6bb2a887550.m4a", "data/voice/e6c3dd630428.m4a", "data/voice/ec8a384b40be.m4a", "data/voice/ee227ec3fac4.m4a", "data/voice/ee6a91862ba7.m4a", "data/voice/ef2da25fc8cf.m4a", "data/voice/ef6a81941c5f.m4a", "data/voice/f14a04ac5257.m4a", "data/voice/f1abd670358e.m4a", "data/voice/f1f836cb4ea6.m4a", "data/voice/f2cf9c6ee4c7.m4a", "data/voice/f3ab4624d73c.m4a", "data/voice/f6e1126cedeb.m4a", "data/voice/f84f23159e46.m4a", "data/voice/f9a9fe65176b.m4a", "data/voice/fa35e192121e.m4a", "data/voice/fb4b49b89226.m4a", "data/voice/fb644351560d.m4a", "data/voice/fc074d501302.m4a", "data/voice/fcbdb2980c04.m4a", "data/voice/fd0779de2923.m4a", "data/voice/fe5dbbcea5ce.m4a", "data/voice/fe7df3634ec6.m4a", "data/voice/fef7d7b477de.m4a", "data/voice/ff82ebf63a67.m4a", "data/voice/index.json", "flags.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon.svg", "icons/icons.js", "icons/logo.svg", "index.html", "main.js", "manifest.webmanifest", "mock/drag.js", "mock/edit.css", "mock/edit.html", "mock/edit.js", "mock/flip.js", "mock/hist.js", "mock/tree.js", "mock/view.js", "mock/wheel.js", "model.js", "parts/alarm/alarm.css", "parts/alarm/alarm.js", "parts/gcal/gcal.js", "parts/health/health.css", "parts/health/health.js", "parts/pomodoro/denken.js", "parts/pomodoro/pomodoro.css", "parts/pomodoro/pomodoro.js", "parts/reason/reason.css", "parts/reason/reason.js", "parts/registry.json", "parts/tomorrow/tomorrow.js", "parts/train/overlay.js", "parts/train/train.css", "parts/train/train.js", "parts/weather/weather.css", "parts/weather/weather.js", "ports/audio.js", "ports/day_sync.js", "ports/doc_sync.js", "ports/gcal.js", "ports/history.js", "ports/mic.js", "ports/push.js", "ports/records_sync.js", "ports/reload.js", "ports/remote_github.js", "ports/store.js", "ports/tasks_sync.js", "privacy.html", "screens/corner/corner.css", "screens/corner/corner.js", "screens/corner/help.js", "screens/corner/news.js", "screens/corner/safe.js", "screens/corner/tip.js", "screens/edit/dom.js", "screens/edit/drag.js", "screens/edit/edit.css", "screens/edit/edit.js", "screens/edit/flip.js", "screens/edit/hist.js", "screens/edit/more.js", "screens/edit/slide.js", "screens/edit/tree.css", "screens/edit/view.js", "screens/edit/wheel.js", "screens/fmt.js", "screens/history/history.js", "screens/home/home.css", "screens/home/home.js", "screens/plan/plan.css", "screens/plan/plan.js", "screens/plan/plan_day.js", "screens/records/records.css", "screens/records/records.js", "screens/result/meas.js", "screens/result/result.css", "screens/result/result.js", "screens/run/gesture.js", "screens/run/golink.js", "screens/run/run.css", "screens/run/run.js", "screens/run/session.js", "screens/settings/notify.js", "screens/settings/settings.css", "screens/settings/settings.js", "screens/start/start.css", "screens/start/start.js", "screens/stats/list.js", "screens/stats/stats.css", "screens/stats/stats.js", "screens/swipe.css", "screens/swipe_del.js", "screens/tabs.css", "screens/tasks/tasks.css", "screens/tasks/tasks.js", "screens/voice/voice.css", "screens/voice/voice.js", "theme/base.css", "version.json"];

// 本番（/regime/）と試し版（/regime/beta/）は同じ元なので写しの置き場を共有する。名前で分け、相手の写しは消さない。
const TAG = /\/beta\/$/.test(new URL(self.registration.scope).pathname) ? 'beta' : 'prod';
const CACHE = `regime-${TAG}-${VER}`;
const mine = (k) => k.startsWith(`regime-${TAG}-`) || /^regime-\d/.test(k); // 後ろは前の名前の付け方の写し

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => mine(k) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// 入れ替えは実行中にはしない：ホームを開いた時に本体から 'skip' が届く
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const netFirst = /\/version\.json$/.test(url.pathname) || (/\/data\//.test(url.pathname) && /\.json$/.test(url.pathname));
  e.respondWith(netFirst ? networkFirst(e.request) : cacheFirst(e.request));
});

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw new Error('offline');
  }
}

async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

// 通知（SPEC §3-17・連動_通知.md）。push は必ず通知を出す（出さないと購読を切られる）。
const SCOPE = self.registration.scope;
/** 押した時に開く住所。この場所（同じ源）の物だけ。ほかはホーム */
function openUrl(u) {
  if (typeof u !== 'string' || !u) return `${SCOPE}#/home`;
  try {
    const x = new URL(u, SCOPE);
    if (x.origin === self.location.origin) return x.href;
  } catch { /* 読めない */ }
  return `${SCOPE}#/home`;
}

self.addEventListener('push', (e) => {
  let d = {};
  try { d = (e.data && e.data.json()) || {}; } catch { d = {}; }
  const title = typeof d.title === 'string' && d.title ? d.title : 'リジーム';
  const opt = { body: typeof d.body === 'string' ? d.body : '', tag: typeof d.tag === 'string' && d.tag ? d.tag : 'regime', data: { url: openUrl(d.url) } };
  e.waitUntil(self.registration.showNotification(title, opt));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = openUrl(e.notification.data && e.notification.data.url);
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = list.find((x) => x.url.startsWith(SCOPE)) || null;
    if (!c) return self.clients.openWindow(url);
    try { await c.focus(); } catch { /* 前に出せない */ }
    try {
      const r = await c.navigate(url);
      if (r) return r;
    } catch { /* 動かせない窓 */ }
    c.postMessage({ type: 'open', url }); // 本体が住所の # を切り替える
    return c;
  })());
});
