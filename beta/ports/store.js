// @ts-check
// 端末の保存。版1の試し版は localStorage（小さな値だけ）。本番と試し版で名前を分ける（SPEC §7-2）。
// 将来 IndexedDB へ替える時もこの約束（get / set / del）は変えない。
export function makeStore(prefix) {
  const k = (name) => `${prefix}${name}`;
  return {
    get(name) {
      try { const v = localStorage.getItem(k(name)); return v == null ? null : JSON.parse(v); } catch { return null; }
    },
    set(name, value) {
      try { localStorage.setItem(k(name), JSON.stringify(value)); return true; } catch { return false; }
    },
    del(name) { try { localStorage.removeItem(k(name)); } catch { /* なし */ } },
  };
}

/** 住所に /beta/ があれば試し版 */
export function storePrefix(pathname) {
  return /\/beta\//.test(pathname) ? 'regime_beta_' : 'regime_';
}
