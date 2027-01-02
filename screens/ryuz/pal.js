// @ts-check
// タスク中にリュズの横にいる仲間（2027-01-01・app.osewa がある時だけ）。絵＝img/friend/<id>/<動き>_<a|ok|ng>.webp。
// リュズより小さく、止まった絵のまま。リュズの成功・失敗の時だけ絵が替わる。読めない絵は出さないだけ。
const SAME = new Set(['clean', 'common', 'dishes', 'laundry', 'move', 'study', 'teeth', 'train']);
const TEA = new Set(['rest', 'furo', 'taberu', 'kusuri']); // となりで、はちみつ茶

/** @param {HTMLElement} box .rz @param {string} id 仲間の id（空＝いない） */
export function makePal(box, id) {
  if (!id) return { turn() {}, hap() {}, stop() {} };
  const im = new Image();
  im.className = 'rz-pal';
  im.alt = '';
  im.draggable = false;
  box.append(im);
  box.classList.add('has-pal');
  let kind = '';
  let back = 0;
  const show = (f) => {
    const src = `img/friend/${id}/${f}.webp`;
    const n = new Image();
    n.src = src;
    n.decode().then(() => { if (want === src) { im.src = src; im.classList.add('is-on'); } }).catch(() => {});
    want = src;
  };
  let want = '';
  return {
    /** @param {string} k リュズの動き。仲間の絵が無い動きは、ふだんの絵（TEA の時はお茶） */
    turn(k) {
      box.dataset.kind = k; // 湯船の時だけ、重ならないように小さく（ryuz.css）
      const f = TEA.has(k) ? 'ocha' : SAME.has(k) ? k : 'common';
      if (f === kind) return;
      kind = f;
      clearTimeout(back);
      show(`${f}_a`);
    },
    /** @param {string} ev 'ok'・'ng' @param {number} ms */
    hap(ev, ms) {
      if (!SAME.has(kind)) return;
      clearTimeout(back);
      show(`${kind}_${ev}`);
      back = window.setTimeout(() => show(`${kind}_a`), ms);
    },
    stop() { clearTimeout(back); im.remove(); },
  };
}
