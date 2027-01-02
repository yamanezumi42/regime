// @ts-check
// 端末の保存（SPEC §5-1・§5-8）。IndexedDB に書き、読むのは手元の写し（同期で読める）から。
// 約束（get / set / del）は前の localStorage 版と同じ。起動時に openStore を1回 await する。
// 溜め（outbox）だけは localStorage にも書く（2か所。片方だけ消えた時に残す）。
// 鍵（key）は IndexedDB にだけ置く。localStorage・記録・画面には出さない。

import { kindOf, PREFIX } from '../core/kind.js';

const TWO_PLACES = ['outbox'];
const OLD_KEYS = ['run', 'last', 'settings'];

/** 本番・試し版・初めての人用で、保存の名前を分ける */
export function storePrefix(pathname) {
  return PREFIX[kindOf(pathname)];
}

function idbOpen(name) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function idbAll(db) {
  return new Promise((res, rej) => {
    const out = new Map();
    const r = db.transaction('kv').objectStore('kv').openCursor();
    r.onsuccess = () => {
      const c = r.result;
      if (!c) { res(out); return; }
      out.set(String(c.key), c.value);
      c.continue();
    };
    r.onerror = () => rej(r.error);
  });
}

/** 溜めの2つの写しを id で合わせる（片方だけにある物も残す） */
function unionOutbox(a, b) {
  const seen = new Set();
  const out = [];
  for (const e of [...(a || []), ...(b || [])]) {
    if (!e || seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  return out.sort((x, y) => (x.at - y.at) || (x.id < y.id ? -1 : 1));
}

const lsGet = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* いっぱい・使えない */ } };
const lsDel = (k) => { try { localStorage.removeItem(k); } catch { /* なし */ } };

/** @param {string} prefix */
export async function openStore(prefix) {
  /** @type {Map<string, string>} 名前 → JSON の文字列（書き換えの共有を防ぐ） */
  const mem = new Map();
  /** @type {IDBDatabase | null} */
  let db = null;
  try {
    db = await idbOpen(`${prefix}db`);
    for (const [k, v] of await idbAll(db)) mem.set(k, v);
  } catch { db = null; }

  let chain = Promise.resolve();
  const write = (k, v) => {
    if (!db) return;
    const d = db;
    chain = chain.then(() => new Promise((res) => {
      try {
        const tx = d.transaction('kv', 'readwrite');
        const os = tx.objectStore('kv');
        if (v === undefined) os.delete(k); else os.put(v, k);
        tx.oncomplete = () => res(null);
        tx.onerror = () => res(null);
        tx.onabort = () => res(null);
      } catch { res(null); }
    }));
  };

  // 前の版（localStorage）からの引っ越し
  for (const k of OLD_KEYS) {
    const old = lsGet(prefix + k);
    if (old != null && !mem.has(k)) { mem.set(k, JSON.stringify(old)); write(k, mem.get(k)); }
    if (old != null) lsDel(prefix + k);
  }
  // 溜めは2か所を合わせる
  for (const k of TWO_PLACES) {
    const a = mem.has(k) ? JSON.parse(/** @type {string} */ (mem.get(k))) : null;
    const merged = unionOutbox(a, lsGet(prefix + k));
    if (merged.length || a) {
      mem.set(k, JSON.stringify(merged));
      write(k, mem.get(k));
      lsSet(prefix + k, merged);
    }
  }

  const store = {
    get(name) {
      const v = mem.get(name);
      if (v == null) return null;
      try { return JSON.parse(v); } catch { return null; }
    },
    set(name, value) {
      const s = JSON.stringify(value);
      mem.set(name, s);
      write(name, s);
      if (TWO_PLACES.includes(name)) lsSet(prefix + name, value);
      return true;
    },
    del(name) {
      mem.delete(name);
      write(name, undefined);
      if (TWO_PLACES.includes(name)) lsDel(prefix + name);
    },
    /** 書き終わるまで待つ（テスト・裏に回る前） */
    flushed() { return chain; },
    persistent: !!db,
  };
  return store;
}
