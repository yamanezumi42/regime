// @ts-check
// 行のリンク（動画など）を、その行に来た時に自動で開く（2026-12-01 11:37 本人）。
// はじいて来た時はその場で開く。時間で来た時も開いてみて、開けなければ大きな再生の印を出し、どこを押しても開く。
// 1回の実行で同じ行は二度自動で開かない（印は実行の記録に残すので、落ちて戻っても数える）。タイマーは止めない。

/**
 * @param {HTMLAnchorElement} big 大きな再生の印（a）
 * @param {any} ses 実行のまとめ役
 */
export function makeAutoLink(big, ses) {
  let idx = -1;
  let swipedAt = 0;

  const open = (url) => {
    try {
      const w = window.open(url, '_blank');
      if (!w) return false;
      try { w.opener = null; } catch { /* 外せなくてもよい */ }
      return true;
    } catch { return false; }
  };
  const hide = () => { big.hidden = true; big.removeAttribute('href'); };

  /** 行が変わったかを見る（はじいた直後に呼べば、その操作のうちに開ける） */
  function step() {
    const w = ses.view();
    if (!w || w.done || w.idx === idx) return;
    idx = w.idx;
    hide();
    const url = w.step.link;
    if (!url || ses.linkSeen(w.step.addr)) return;
    if (open(url)) { ses.linkOpened(w.step.addr); return; }
    big.href = url;
    big.hidden = false;
  }

  // 大きな印を押した＝a のまま開く（はじいた直後に出る押しは取り違えなので開かない）
  big.addEventListener('click', (e) => {
    if (Date.now() - swipedAt < 200) { e.preventDefault(); return; }
    const w = ses.view();
    if (w && !w.done) ses.linkOpened(w.step.addr);
    setTimeout(hide, 0);  // href は開き終わってから外す（先に外すと開かない）
  });

  return { step, swiped() { swipedAt = Date.now(); } };
}
