// @ts-check
// 前の行へ戻ってやり直した時の、行ごとの秒の数え方（2027-01-01 本人：うっかり次へ進んで戻った時は、追加で加算されるように）。
// 行の秒＝済み・次へで終えた分の全部（1回目＋やり直し）＋戻る間に通った行の数秒（作業は続いていたので、戻った先の行に足す）。
// 通った行＝「戻った」で終えた行と、戻る途中で通り直した「飛ばした」行。間に本当に済ませた行の時間は、その行のまま。
// 途中で前に別の行を入れた（how: 'hold'・add_row.js）＝置いた所までの分も、同じ行に足す。
// 1つの item_end は1つの行にだけ入る（二重に数えない）。秒の直し（learn.js）・集計（stats.js）・計測（select.js）が使う。
// PC の道具は tools/redo.py が同じ決まり。直す時は両方。

/**
 * @param {any[]} ev 選び直しを外した記録（liveEvents）
 * @returns {{ item: string, start: any, end: any, parts: any[] }[]} start・end＝その行の最後の出来事・parts＝足す item_end（済ませていない行は空）
 */
export function redoOf(ev) {
  const start = new Map();
  const rows = new Map();
  let back = []; // 戻っている間に通った行の item_end
  let passed = new Set(); // その住所
  let skips = []; // 飛ばした行（まだどの行にも足していない）
  for (const e of ev) {
    if (e.k === 'item_start') start.set(e.item, e);
    if (e.k !== 'item_end') continue;
    const s = start.get(e.item);
    const r = rows.get(e.item) || { item: e.item, parts: [] };
    rows.set(e.item, Object.assign(r, { start: s, end: e }));
    const own = s?.isPart ? [] : [e]; // 部品（ポモドーロ等）の時間は部品が別に数える
    if (e.how === 'prev') { back.push(...own); passed.add(e.item); continue; }
    let add = [];
    if (passed.size) { // 戻ってきた行
      passed.add(e.item);
      add = [...skips.filter((x) => passed.has(x.item)).flatMap((x) => x.parts), ...back];
      skips = skips.filter((x) => !passed.has(x.item));
      back = [];
      passed = new Set();
    }
    if (e.how === 'skip') skips.push({ item: e.item, parts: [...add, ...own] });
    else if (e.how === 'done' || e.how === 'next' || e.how === 'hold') r.parts.push(...add, e);
  }
  return [...rows.values()];
}
