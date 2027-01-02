// @ts-check
// 本人の流れ・予定・声を読む係（2027-01-02 本人「佐藤さんの流れと寝る時間は非公開のところに移して」）。読む場所を決めるのはこのファイルだけ。
// 置き場＝非公開 regime-records の app_data/（試し版は app_data_beta/）：main.json（流れ・予定・絵の名前・デイリー・お知らせ・声の一覧）と voice_<0〜f>.json（声）。
// 書くのは PC の tools/data_push.mjs だけ（正本は PC の app/data。ここは配った写し）。スマホの直しは今までどおり edits/（edits_sync.js）。
// 読む順＝非公開 → 端末の控え（store 'home:data'）→ 公開の data/（flags.js の openData が false なら見ない）。
// 変わっていない時の返事（304）は GitHub の回数に数えない。声は中身の印（h）つきで端末に残し、変わった束だけ取り直す。
import { iso } from '../core/log.js';

export const dataDir = (beta) => (beta ? 'app_data_beta' : 'app_data');
const MINE = /^data\/(?:routines\/([\w-]+)|(schedule|icons|quest|news|place)|(voice)\/index)\.json$/;
const WAIT_MS = 2500; // 起動時に非公開の返事を待つ長さ（控えがある時）
const FIRST_MS = 8000; // 控えがまだ無い時
const SOUND_MS = 4000; // 声を待つ長さ。START を止めない
const BAD_MS = 60_000; // 読めなかった束を、次に読みに行くまで

/** 使ってよい形か（一覧が空・一覧の流れが欠けた物は使わず、控えのまま） */
export function goodData(d) {
  const ids = d?.schema === 1 && typeof d.ver === 'string' && d.routines?.index?.routines;
  return Array.isArray(ids) && ids.length > 0 && ids.every((id) => Array.isArray(d.routines[id]?.items));
}

/** 声を置く棚（端末の Cache Storage。無い端末はその場限り） @param {string} name */
export function makeShelf(name) {
  if (typeof caches === 'undefined') {
    const m = new Map();
    return { get: async (k) => m.get(k) || null, put: async (k, b) => { m.set(k, b); }, keep: async () => {} };
  }
  const url = (k) => new URL(`voice-box/${k}`, location.origin).href;
  return {
    async get(k) { const r = await (await caches.open(name)).match(url(k)); return r ? r.arrayBuffer() : null; },
    async put(k, b) { await (await caches.open(name)).put(url(k), new Response(b)); },
    /** この印の束だけ残す */
    async keep(hs) {
      const c = await caches.open(name);
      await Promise.all((await c.keys()).filter((r) => !hs.some((h) => r.url.includes(`/voice-box/${h}/`))).map((r) => c.delete(r)));
    },
  };
}

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

/**
 * @param {{ store: any, remote: any, clock: any, open: boolean, beta?: boolean, fetchJSON: (u: string) => Promise<any>,
 *   fetchBytes?: (u: string) => Promise<ArrayBuffer|null>, shelf?: any, meta?: () => { device: string, app: string },
 *   timer?: (fn: () => void, ms: number) => any }} o
 */
export function makeHomeData(o) {
  const dir = dataDir(o.beta);
  const timer = o.timer || ((fn, ms) => setTimeout(fn, ms));
  const within = (p, ms) => Promise.race([p, new Promise((r) => { timer(() => r(null), ms); })]);
  const shelf = o.shelf || makeShelf(`voice-${o.beta ? 'beta' : 'prod'}`);
  const fetchBytes = o.fetchBytes || ((u) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  const kept = o.store.get('home:data');
  /** @type {{ etag: string, at: string, doc: any } | null} */
  let box = goodData(kept?.doc) ? kept : null;
  let busy = null;
  const packs = new Map(); // 読んでいる途中の束
  const bad = new Map(); // 読めなかった束 → 時刻

  /** 非公開を読み直す。中身が変わった時だけ true。読めない時は前のまま */
  function pull() {
    busy = busy || (async () => {
      if (!o.remote.ready()) return false;
      let r;
      try { r = await o.remote.peek(`${dir}/main.json`, box?.etag || ''); } catch { return false; }
      if (r.status !== 200 || !goodData(r.json)) return false;
      const was = box?.doc.ver;
      box = { etag: r.etag || '', at: iso(o.clock.now()), doc: r.json };
      o.store.set('home:data', box);
      return was !== r.json.ver;
    })().finally(() => { busy = null; });
    return busy;
  }

  /** data/ の JSON を読む。本人の物は上の順、ほかは公開のまま */
  async function getJSON(u) {
    const m = u.match(MINE);
    if (!m) return o.fetchJSON(u);
    if (box) {
      const v = m[1] ? box.doc.routines[m[1]] : box.doc[m[2] || m[3]];
      if (v == null) throw new Error(u);
      return structuredClone(v);
    }
    if (m[2] !== 'place' && (o.open || m[3])) return o.fetchJSON(u); // 声の一覧の、決まった文（数字・曜日など）は公開にも残る
    throw new Error(u); // 天気の場所（place）は、どの版でも公開に無い
  }

  /** 束を1つ読んで棚へ */
  function load(c) {
    const p = box?.doc.packs?.[c];
    if (!p || !o.remote.ready() || o.clock.now() - (bad.get(p.h) ?? -BAD_MS) < BAD_MS) return Promise.resolve(false);
    if (!packs.has(p.h)) {
      packs.set(p.h, (async () => {
        try {
          const r = await o.remote.read(`${dir}/voice_${c}.json`);
          if (r.status !== 200 || !r.json?.files) throw new Error(String(r.status));
          await Promise.all(Object.entries(r.json.files).map(([f, s]) => shelf.put(`${p.h}/${f}`, bytes(s))));
          return true;
        } catch { bad.set(p.h, o.clock.now()); return false; } finally { packs.delete(p.h); }
      })());
    }
    return packs.get(p.h);
  }

  /** 声1つの中身（棚 → 非公開 → 公開）。無ければ null＝その文だけ鳴らない */
  async function sound(file) {
    const c = file[0];
    const p = box?.doc.packs?.[c];
    const mine = !!p?.files.includes(file);
    if (mine) {
      const at = () => shelf.get(`${p.h}/${file}`).catch(() => null);
      const b = await at() || (await within(load(c), SOUND_MS) ? await at() : null);
      if (b) return b;
    }
    return o.open || !mine ? fetchBytes(`data/voice/${file}`) : null;
  }

  /** 声を全部そろえてから、読めた事を置き場へ小さく書く（live/data.json・端末ごと。PC は tools/live.py data で見る） */
  async function report() {
    if (!box || !o.remote.ready() || !o.meta) return;
    const all = Object.entries(box.doc.packs || {});
    let have = 0;
    for (const [c, p] of all) { // 1束ずつ（始める前の読み込みの邪魔をしない）
      if (await shelf.get(`${p.h}/${p.files[0]}`).catch(() => null) || await load(c)) have += 1;
    }
    if (have === all.length) await shelf.keep(all.map(([, p]) => p.h)).catch(() => {});
    const me = o.meta();
    const sig = [me.app, box.doc.ver, have].join('|');
    if (sig === o.store.get('home:said')) return;
    const path = `live/data${o.beta ? '_beta' : ''}.json`;
    const note = { at: iso(o.clock.now()), app: me.app, ver: box.doc.ver, made: box.doc.at, read: box.at, flows: box.doc.routines.index.routines.length, voice: `${have}/${all.length}` };
    try {
      const r = await o.remote.read(path);
      if (r.status !== 200 && r.status !== 404) return;
      const w = await o.remote.write(path, { schema: 1, devices: { ...(r.json?.devices || {}), [me.device]: note } }, r.sha, 'phone data');
      if (w.ok) o.store.set('home:said', sig);
    } catch { /* 次の機会に */ }
  }

  return {
    pull, getJSON, sound, report, open: o.open,
    /** 起動時：非公開の返事を少しだけ待つ（来なければ控えで始め、届いた分は次にホームへ戻った時に入る） */
    ready: () => within(pull(), box ? WAIT_MS : FIRST_MS),
    /** 非公開の物も控えもまだ無い */
    empty: () => !box,
    ver: () => box?.doc.ver || '',
  };
}
