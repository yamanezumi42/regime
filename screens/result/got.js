// @ts-check
// 流れの終わりの「今回出た素材」（2027-01-01）：絵と増えた数。何も無い時は出さない。
import { esc } from '../fmt.js';

/** @param {HTMLElement} before この後ろに置く @param {any} app @param {string} run @returns {boolean} 作れるようになった家具があるか */
export function mountGot(before, app, run) {
  const { room } = app;
  if (!room) return false;
  const got = room.got(run);
  const list = room.mats.filter((m) => got[m]);
  if (!list.length) return false;
  const el = document.createElement('div');
  el.className = 'got';
  el.innerHTML = list.map((m) => `<span class="k-disc got-mat" style="--z:56px;--b:var(--c-surface)"><img src="${room.icon(m)}" alt="${esc(room.name(m))}"><b>+${got[m]}</b></span>`).join('');
  before.after(el);
  return room.fresh(run).length > 0;
}
