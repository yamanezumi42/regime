// Service Worker（SPEC §6-8）。殻は「まず写し」、version.json と data/ の JSON は「まず通信、だめなら写し」。
// 下の2行は tools/stamp.py が書く。
const VER = '2026-11-30.4';
const FILES = ["./", "core/bus.js", "core/clock.js", "core/cues.js", "core/edit.js", "core/flatten.js", "core/log.js", "core/merge.js", "core/plan.js", "core/runner.js", "core/schema.js", "core/stats.js", "data/media/index.json", "data/routines/after_bath.json", "data/routines/bath.json", "data/routines/body.json", "data/routines/brush.json", "data/routines/check.json", "data/routines/dressing_in.json", "data/routines/face.json", "data/routines/index.json", "data/routines/night.json", "data/routines/rinse.json", "data/routines/shampoo.json", "data/schedule.json", "data/voice/016c6a8797d8.m4a", "data/voice/034cbb65aff8.m4a", "data/voice/04ec2d591ad2.m4a", "data/voice/0739e576f412.m4a", "data/voice/08aed06cf496.m4a", "data/voice/16fdcc7e7746.m4a", "data/voice/1cca6ba28858.m4a", "data/voice/244fb23d87ae.m4a", "data/voice/35de9e2857d0.m4a", "data/voice/3c468e131bd3.m4a", "data/voice/5be5cb5c4743.m4a", "data/voice/5d35f269c654.m4a", "data/voice/76c5d9145145.m4a", "data/voice/7e70946441cc.m4a", "data/voice/80123ad09777.m4a", "data/voice/88f6893cdadc.m4a", "data/voice/8a0c89f68d9c.m4a", "data/voice/9039694ed51d.m4a", "data/voice/92362882c4f3.m4a", "data/voice/95e581de36cc.m4a", "data/voice/9a97fc3ae6bd.m4a", "data/voice/9b141b1b58bc.m4a", "data/voice/9c7874bb1a48.m4a", "data/voice/a64a4b3f14e3.m4a", "data/voice/a7e40f39653f.m4a", "data/voice/ae0c04f2720f.m4a", "data/voice/b30e0c469dab.m4a", "data/voice/d059a9b03374.m4a", "data/voice/d374cb1134d6.m4a", "data/voice/d65ce3b240d1.m4a", "data/voice/e093532759ea.m4a", "data/voice/e625bcbe4162.m4a", "data/voice/e6b421aa440b.m4a", "data/voice/f3ab4624d73c.m4a", "data/voice/fcbdb2980c04.m4a", "data/voice/fd0779de2923.m4a", "data/voice/ff82ebf63a67.m4a", "data/voice/index.json", "icons/app-180.png", "icons/app-512.png", "icons/icons.js", "index.html", "main.js", "manifest.webmanifest", "model.js", "parts/registry.json", "parts/tomorrow/tomorrow.js", "ports/audio.js", "ports/doc_sync.js", "ports/history.js", "ports/remote_github.js", "ports/store.js", "screens/edit/drag.js", "screens/edit/edit.css", "screens/edit/edit.js", "screens/edit/rows.js", "screens/fmt.js", "screens/history/history.js", "screens/home/home.css", "screens/home/home.js", "screens/plan/plan.css", "screens/plan/plan.js", "screens/result/result.css", "screens/result/result.js", "screens/run/run.css", "screens/run/run.js", "screens/run/session.js", "screens/settings/settings.css", "screens/settings/settings.js", "screens/start/start.css", "screens/start/start.js", "screens/stats/stats.css", "screens/stats/stats.js", "screens/tabs.css", "theme/base.css", "version.json"];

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
