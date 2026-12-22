// @ts-check
// 鍵・合言葉をクリップボードへ写す（2026-12-22 本人「コピーとかできないと困る」・新しいホーム画面にアプリを足した時に入れ直すため）。
// 値は IndexedDB から読んで、そのまま clipboard へ書くだけ。画面・ログ・記録・localStorage・返り値には出さない（返すのは true/false だけ）。
// 本人のタップの中で呼ぶ（iOS はタップの外のクリップボードを断る）。

/**
 * @param {() => any} get 値を読む（store.get など）
 * @param {{ writeText: (t: string) => Promise<void> } | undefined} [clip] 既定は navigator.clipboard
 * @returns {Promise<boolean>} 写せたか
 */
export function copySecret(get, clip = globalThis.navigator?.clipboard) {
  const v = get();
  if (!v || !clip || typeof clip.writeText !== 'function') return Promise.resolve(false);
  try {
    return clip.writeText(String(v)).then(() => true, () => false);
  } catch { return Promise.resolve(false); }
}
