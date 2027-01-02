// @ts-check
// 部屋の下の板（2027-01-01・見本の 9_部屋）：丸いボタン4つ＝家具・プレゼント・アルバム・手紙。中身は1つずつ。
// 家具の頁はここ、仲間に関わる3つは care.js。app.osewa が無い時（flags.js の osewa が false・表が読めない）は、丸いボタンを出さずに家具だけ。
import { esc, seal, mb, dots, sew, pic } from '../../ui/kit.js';
import { go, hop, wave } from '../../ui/move.js';
import { openPiece, openMat, openSwap, barHtml } from './sheet.js';
import { makeCare, giftUses } from './care.js';

const TABS = [['piece', 'img/room/study/sofa.webp', '家具'], ['gift', 'okurimono', 'プレゼント'], ['album', 'album', 'アルバム'], ['mail', 'tegami', '手紙']];
/** 開いている頁（タブを替えても残す） */
let tab = 'piece';

/** @param {HTMLElement} el 板 @param {any} app @param {(p: any) => void} made 家具を作った後 */
export function mountBoard(el, app, made) {
  const { room, osewa } = app;
  const care = osewa ? makeCare(el, app, () => draw(), (id) => show(id)) : null;
  if (!care) tab = 'piece';
  el.innerHTML = `${sew}<div class="rb-top"><div class="rb-tabs" data-ui="regime/room/tabs" ${care ? '' : 'hidden'}>${TABS.map(([id, img, name]) => `<button class="k-push" data-rb="${id}" aria-label="${name}">${pic(img)}</button>`).join('')}</div>${mb('ugoku', 'data-ui="regime/room/move" aria-label="模様替え" aria-pressed="false"', 'rm-move')}</div><div class="rb-page"></div>`;
  const page = /** @type {HTMLElement} */ (el.querySelector('.rb-page'));
  let was = '';

  function pieces() {
    const { stock, made: own } = room.doc();
    const left = room.pieces.filter((p) => !own[p.id]);
    const list = [...left.filter(room.ready), ...left.filter((p) => !room.ready(p))];
    return `<div class="rm-mats" data-ui="regime/room/mats">${room.mats.map((m) => `<button class="rm-mat k-push" data-mat="${m}" aria-label="${esc(room.name(m))} ${stock[m] || 0}">${pic(room.icon(m))}<b>${stock[m] || 0}</b></button>`).join('')}${mb('kaeru', 'data-a="swap" aria-label="交換"', 'rm-swap')}</div>
      ${list.length ? dots : ''}
      <div class="k-tiles rm-list" data-ui="regime/room/list">${list.map((p) => {
        const y = room.ready(p);
        return `<button class="k-tile k-push${y ? ' is-ready' : ' is-dim'}" data-piece="${p.id}"><span class="k-tile-t" ${y ? 'style="--b:var(--c-r4)"' : ''}>${pic(room.img(p))}</span>${y ? seal('tasu') : ''}${esc(p.name)}${y ? '' : barHtml(room, room.cost(p))}</button>`;
      }).join('')}</div>`;
  }

  function draw() {
    const marks = care?.marks() || {};
    for (const b of /** @type {NodeListOf<HTMLElement>} */ (el.querySelectorAll('.rb-tabs [data-rb]'))) {
      const id = b.dataset.rb || '';
      b.setAttribute('aria-pressed', String(id === tab));
      b.querySelector('.k-seal')?.remove();
      if (marks[id]) b.insertAdjacentHTML('beforeend', seal('niku', 's'));
    }
    const html = tab === 'piece' || !care ? pieces() : care.html(tab);
    if (html === was) return;
    was = html;
    page.innerHTML = html;
  }

  /** 頁を替える */
  function show(id) {
    const at = (x) => TABS.findIndex((t) => t[0] === x);
    const v = Math.sign(at(id) - at(tab));
    if (!v) return;
    tab = id;
    draw();
    hop(el.querySelector(`[data-rb="${id}"] img`), 0, 1.2);
    go(page, [{ translate: `${v * 60}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { d: 0.2 });
    care?.opened(tab);
  }

  el.onclick = (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    const b = /** @type {HTMLElement|null} */ (t.closest('[data-rb]'));
    if (b) { show(b.dataset.rb || 'piece'); return; }
    const card = /** @type {HTMLElement|null} */ (t.closest('[data-piece]'));
    if (card) { openPiece(room, room.pieces.find((x) => x.id === card.dataset.piece), made); return; }
    const mat = /** @type {HTMLElement|null} */ (t.closest('[data-mat]'));
    if (mat?.dataset.mat) { openMat(room, mat.dataset.mat, { gifts: giftUses(osewa, mat.dataset.mat) }); return; }
    if (t.closest('[data-a="swap"]')) { openSwap(room); return; }
    care?.press(t);
  };

  const offs = [app.bus.on('room', draw), app.bus.on('osewa', draw)];
  draw();
  care?.opened(tab);
  wave(page.querySelectorAll('.k-tile, .rm-mat'), 10, 0.04);
  return { stop() { offs.forEach((f) => f()); el.onclick = null; } };
}
