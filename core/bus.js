// @ts-check
// 出来事の受け渡し。部品と本体をつなぐ。
export function makeBus() {
  /** @type {Map<string, Set<Function>>} */
  const subs = new Map();
  return {
    on(name, fn) {
      if (!subs.has(name)) subs.set(name, new Set());
      subs.get(name).add(fn);
      return () => subs.get(name)?.delete(fn);
    },
    emit(name, payload) {
      for (const fn of subs.get(name) || []) {
        try { fn(payload); } catch (e) { /* 聞き手の失敗で本体を止めない */ }
      }
    },
  };
}
