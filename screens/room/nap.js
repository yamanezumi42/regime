// @ts-check
// 部屋のリュズが家具に乗っている姿（ベッドで寝る・ソファに座る・2027-01-01）。家具の箱の中に重ねるので、家具を動かせば付いて行き、前後も家具と同じ。
// 絵＝img/room/<シリーズ>/<rest.img>_<a|b>.webp（家具の絵から変わった所だけ）。場所＝data/room.json の rest（家具の枠に対する割合：box＝左・上・幅、head＝頭の上、nose＝鼻）。

/** @param {(p: any) => HTMLElement} boxOf 家具の箱 @param {(p: any, f: string) => string} src 絵の場所 */
export function makeNap(boxOf, src) {
  /** @type {Map<string, HTMLElement>} 読み終わった絵 */
  const done = new Map();
  /** @type {HTMLElement|null} */
  let on = null;
  return {
    /** 先に読んでおく（読めなければ、そばに立つだけ） */
    load(p) {
      if (!p.rest || done.has(p.id)) return;
      const e = document.createElement('div');
      e.className = `rm-nap is-${p.rest.as}`;
      const [l, t, w] = p.rest.box;
      e.style.cssText = `left:${l * 100}%;top:${t * 100}%;width:${w * 100}%`;
      const pics = ['a', 'b'].map((f) => { const im = new Image(); im.alt = ''; im.draggable = false; im.className = `rm-nap-${f}`; im.src = src(p, f); return im; });
      e.append(...pics);
      if (p.rest.nose) {
        const s = document.createElement('span');
        s.style.cssText = `right:${(1 - p.rest.nose[0]) * 100}%;top:${p.rest.nose[1] * 100}%`;
        e.append(s);
      }
      Promise.all(pics.map((im) => im.decode())).then(() => done.set(p.id, e)).catch(() => {});
    },
    ready: (p) => !!p.rest && done.has(p.id),
    show(p) { on?.remove(); on = /** @type {HTMLElement} */ (done.get(p.id)); boxOf(p).append(on); },
    hide() { on?.remove(); on = null; },
  };
}
