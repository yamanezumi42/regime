// @ts-check
// お知らせの計算（2026-12-01 10:34 本人）：版の比べ方・起動時に真ん中へ出す分・右上の履歴。
// 版＝"YYYY-MM-DD.N"。履歴＝app/data/news.json の versions（古い順に足すだけ）。

/** @param {string} v */
export function verKey(v) {
  const m = String(v || '').match(/^(\d{4}-\d\d-\d\d)\.(\d+)$/);
  return m ? [m[1], Number(m[2])] : null;
}

/** a<b なら負・同じなら0・a>b なら正。読めない版は一番古い扱い */
export function cmpVer(a, b) {
  const x = verKey(a);
  const y = verKey(b);
  if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
  if (x[0] !== y[0]) return x[0] < y[0] ? -1 : 1;
  return x[1] - y[1];
}

/** "2026-12-01T05:26+09:00" → "12/1 05:26" */
export function atLabel(at, ver = '') {
  const m = String(at || '').match(/^\d{4}-(\d\d)-(\d\d)T(\d\d):(\d\d)/);
  return m ? `${Number(m[1])}/${Number(m[2])} ${m[3]}:${m[4]}` : String(ver || '');
}

/** news.json の中身から、新しくなった所のある版だけを新しい順に（cur より新しい物は出さない） */
export function history(doc, cur = '') {
  const list = Array.isArray(doc?.versions) ? doc.versions : [];
  const seen = new Set();
  return list
    .filter((e) => e && verKey(e.ver) && Array.isArray(e.news) && e.news.length && (!cur || cmpVer(e.ver, cur) <= 0))
    .filter((e) => (seen.has(e.ver) ? false : (seen.add(e.ver), true)))
    .sort((a, b) => cmpVer(b.ver, a.ver));
}

/** 前に見た版を決める：新しい印 verSeen、無ければ前からある newsSeen（右上で見た版） */
export function lastSeen(settings) {
  const s = settings || {};
  return s.verSeen || s.newsSeen || '';
}

/**
 * 起動時に真ん中へ出す分。初めて開いた（見た版が無い）・同じ版・戻した時は null。
 * 版が複数飛んだら、seen より新しく cur まで の分をまとめて（新しい順）。
 */
export function popFor(doc, seen, cur) {
  if (!seen || !verKey(cur) || cmpVer(seen, cur) >= 0) return null;
  const items = history(doc, cur).filter((e) => cmpVer(e.ver, seen) > 0);
  return items.length ? items : null;
}
