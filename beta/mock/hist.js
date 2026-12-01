// @ts-check
// 見本の「戻す／やり直す」：直す前の木を丸ごと写して積む（id はそのまま＝戻した時も行が滑って戻れる）。
// key が同じ間（同じ行の名前を打ち続ける・同じダイヤルを回し続ける）は1手にまとめる。

const clone = (n) => ({ id: n.id, name: n.name, lv: n.lv, sec: n.sec, open: n.open, color: n.color, kids: n.kids.map(clone) });
const MAX = 200;

export function makeHist() {
  /** @type {any[]} */ const past = [];
  /** @type {any[]} */ const fut = [];
  let key = '';
  return {
    /** 直す前に呼ぶ。新しく直したら、やり直しの列は消える */
    save(root, k = '') {
      if (k && k === key) return;
      key = k;
      past.push(clone(root));
      if (past.length > MAX) past.shift();
      fut.length = 0;
    },
    /** 写しだけ取る（直した後で、本当に変わった時だけ put する＝同じ所へ置いただけでは積まない） */
    take: (root) => clone(root),
    put(snap) { key = ''; past.push(snap); if (past.length > MAX) past.shift(); fut.length = 0; },
    /** 次の save(key) を今の手にまとめる（足した行の名前は「足す」と1手） */
    keep(k) { key = k; },
    /** まとめを切る（欄を閉じた時など） */
    cut() { key = ''; },
    undo(root) {
      if (!past.length) return null;
      key = '';
      fut.push(clone(root));
      return past.pop();
    },
    redo(root) {
      if (!fut.length) return null;
      key = '';
      past.push(clone(root));
      return fut.pop();
    },
    canUndo: () => past.length > 0,
    canRedo: () => fut.length > 0,
  };
}
