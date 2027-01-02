// @ts-check
// 部屋の絵だけ（2027-01-01）：ホームの上に敷く。作ってある家具だけを、置いた場所に出す。押せない・動かない。見た目＝theme/parts.css の .k-room。
import { boxOf } from '../../core/room.js';

/** @param {any} app */
export function roomScene(app) {
  const { room } = app;
  if (!room) return '';
  const { series } = room;
  const doc = room.doc();
  const at = (p) => doc.place[p.id] || { x: p.at[0], y: p.at[1] };
  return `<div class="k-room" aria-hidden="true" style="aspect-ratio:${series.ratio.join('/')}"><img src="img/room/${series.id}/bg.webp" alt="">${series.pieces.filter((p) => doc.made[p.id]).map((p) => {
    const b = boxOf(p, at(p), series.ratio);
    return `<img class="k-room-p${p.flip ? ' is-flip' : ''}" src="${room.img(p)}" alt="" style="left:${b.left}%;top:${b.top}%;width:${b.width}%;z-index:${b.z}">`;
  }).join('')}</div>`;
}
