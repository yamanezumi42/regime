// @ts-check
// 住所からアプリの種類を見分ける（2027-01-02）。見分けはここだけ。app/sw.js の TAG は読み込めないので同じ決まりを写してある（tests/unit/kind.test.js が食い違いを落とす）。
//   /regime/ ＝ prod ・ /regime/beta/ ＝ beta ・ /regime/hajime/ ＝ hajime（初めての人用。中身は空）

/** @param {string} pathname @returns {'prod'|'beta'|'hajime'} */
export function kindOf(pathname) {
  if (/\/hajime\//.test(pathname)) return 'hajime';
  return /\/beta\//.test(pathname) ? 'beta' : 'prod';
}

/** 端末の保存の名前の頭（IndexedDB は これ＋db） */
export const PREFIX = { prod: 'regime_', beta: 'regime_beta_', hajime: 'regime_hajime_' };
