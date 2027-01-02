// Service Worker（SPEC §6-8）。殻は「まず写し」、version.json と data/ の JSON は「まず通信、だめなら写し」。
// 絵と字（KEEP）は中身の印（hash）つきで版をまたいで残す＝変わった物だけ取り直す（2027-01-01）。
// 下の3行は tools/stamp.py が書く。
const VER = 'h2027-01-02.1';
const FILES = ["./", "core/kind.js", "first/first.css", "first/first.js", "first/koma.js", "first/light.js", "first/mark/icon-180.png", "first/mark/icon-192.png", "first/mark/icon-512.png", "first/mark/logo.png", "first/put.js", "first/where.js", "index.html", "manifest.webmanifest", "ports/store.js", "theme/base.css", "version.json"];
const KEEP = {"img/friend/fumi/common_ok.webp": "6cfa6e83", "img/ryuz/common_ok.webp": "94f00559", "fonts/Murecho.woff2": "5e970124"};

// 本番（/regime/）・試し版（beta/）・初めての人用（hajime/）は同じ住所なので写しの置き場を共有する。名前で分け、相手の写しは消さない。
const TAG = (new URL(self.registration.scope).pathname.match(/\/(beta|hajime)\/$/) || [])[1] || 'prod'; // 決まりは core/kind.js と同じ
const CACHE = `regime-${TAG}-${VER}`;
const STORE = `regime-${TAG}-keep`;
const mine = (k) => k !== STORE && k.startsWith(`regime-${TAG}-`) || TAG !== 'hajime' && /^regime-\d/.test(k); // 後ろは前の名前の付け方の写し

// no-cache＝置き場に変わったか聞いてから取る。続けて配信した時に、ブラウザの手元の古い物が新しい控えに混ざらない（2027-01-01）
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(fill));
});

const LATER = 'img/memory/'; // 思い出の絵（約7MB）：初めには取らず、見た時に取って残す（keepFirst）
const keyOf = (path) => new URL(`${path}?v=${KEEP[path]}`, self.registration.scope).href;
/** まだ無い絵と字だけ取る。取れない物があっても入れ替えは止めない（使う時に取る） */
async function fill() {
  const c = await caches.open(STORE);
  const have = new Set((await c.keys()).map((r) => r.url));
  const list = Object.keys(KEEP).filter((p) => !p.startsWith(LATER) && !have.has(keyOf(p)));
  const one = async () => {
    for (let p = list.shift(); p; p = list.shift()) {
      try {
        const res = await fetch(p, { cache: 'no-cache' });
        if (res.ok) await c.put(keyOf(p), res);
      } catch { /* 使う時に取る */ }
    }
  };
  await Promise.all([one(), one(), one(), one(), one(), one()]);
}
/** 今の版で使わない絵と字を外す */
async function prune() {
  const c = await caches.open(STORE);
  const use = new Set(Object.keys(KEEP).map(keyOf));
  await Promise.all((await c.keys()).filter((r) => !use.has(r.url)).map((r) => c.delete(r)));
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => mine(k) && k !== CACHE).map((k) => caches.delete(k)));
    await prune().catch(() => {});
    await self.clients.claim();
  })());
});

// 入れ替えは実行中にはしない：ホームを開いた時に本体から 'skip' が届く
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const netFirst = /\/version\.json$/.test(url.pathname) || (/\/data\//.test(url.pathname) && /\.json$/.test(url.pathname));
  const path = decodeURI(url.pathname).slice(new URL(self.registration.scope).pathname.length);
  if (/^(hajime|mihon)\//.test(path)) return; // 本番の範囲の中にある別の物。写しに入れず、そのまま通す
  if (Object.hasOwn(KEEP, path)) { e.respondWith(keepFirst(e.request, path)); return; }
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

async function keepFirst(req, path) {
  const c = await caches.open(STORE);
  const hit = await c.match(keyOf(path));
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(keyOf(path), res.clone());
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
