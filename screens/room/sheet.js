// @ts-check
// 部屋の下から出る板：家具を作る・素材の中身（数と、使う家具）・交換。作ると交換は、どちらも「選ぶ → 確かめる → 押す」の2段（押し間違えても何も減らない）。板そのもの＝ui/sheet.js。
import { tally } from '../../core/room.js';
import { H, esc, btn, mark, pic } from '../../ui/kit.js';
import { grow, hop, go, fly, ring, mid, after, E_BACK } from '../../ui/move.js';
import { openSheet } from '../../ui/sheet.js';

/** 素材の絵（包み紙だけ img/icon にある） */
export const matPic = (room, m) => pic(m === 'wrap' ? 'tsutsumigami' : room.icon(m));
/** 「持っている数/要る数」。一覧・窓・プレゼントで同じ読み方 */
export const ratio = (have, n) => `${have}<small>/${n}</small>`;
/** 一覧の帯：全部の素材を合わせて、そろうまでの進み（素材ごとの数は、押した窓で見せる） */
export function barHtml(room, cost) {
  const { stock } = room.doc();
  const sum = (/** @type {number[]} */ list) => list.reduce((a, b) => a + b, 0);
  const all = sum(Object.values(cost));
  const have = sum(Object.entries(cost).map(([m, n]) => Math.min(n, stock[m] || 0)));
  return `<span class="rb-bar" style="--v:${have / all}"><b>${ratio(have, all)}</b></span>`;
}

/** 素材の丸と「持っている数/要る数」。足りない物は押すと、それを作る交換の板が開く（data-swap） */
export function costHtml(room, cost) {
  const { stock } = room.doc();
  return Object.entries(cost).map(([m, n]) => {
    const have = stock[m] || 0;
    const inner = `${matPic(room, m)}<b>${ratio(have, n)}</b>`;
    const label = `aria-label="${esc(room.name(m))} ${have}/${n}"`;
    return have >= n ? `<span class="is-ok" ${label}>${inner}</span>` : `<button class="k-push" data-swap="${m}" ${label}>${inner}<i>${mark('kaeru')}</i></button>`;
  }).join('');
}

/** 家具の板 @param {any} room @param {any} p @param {(p: any) => void} done 作れた後 */
export function openPiece(room, p, done) {
  const html = () => { const ok = room.ready(p); return `<div class="rs-pic${ok ? '' : ' is-dim'}">${pic(room.img(p))}</div><h2>${esc(p.name)}</h2>
    <div class="rs-cost">${costHtml(room, room.cost(p))}</div>
    ${btn('tasu', '作る', `data-rs="make" ${ok ? '' : 'disabled'}`, 'wide')}`; };
  const s = openSheet('<div class="rs-piece"></div>', { cls: 'rs', label: p.name, ui: 'regime/room/make' });
  const body = /** @type {HTMLElement} */ (s.el.querySelector('.rs-piece'));
  body.innerHTML = html();
  grow(s.el.querySelector('.rs-pic'), 0.04);
  body.onclick = (e) => {
    const b = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
    if (b?.dataset.swap) { // 交換の板の間は隠す（×が2つ重ならないように）。閉じると、増えた数で戻る
      s.el.style.visibility = 'hidden';
      openSwap(room, '', { goal: b.dataset.swap, done: () => { body.innerHTML = html(); s.el.style.visibility = ''; } });
    }
    if (b?.dataset.rs === 'make' && room.make(p)) { s.close(); done(p); }
  };
}

/**
 * 素材の中身：絵・名前・数・使う物（まだ作っていない家具と、gifts＝プレゼント）。foot＝下に置く物（無ければ「交換」）
 * @param {any} room @param {string} m @param {{ name?: string, gifts?: { img: string, name: string, n: number }[], foot?: string, press?: (b: HTMLElement) => void }} [o]
 */
export function openMat(room, m, { name = room.name(m), gifts = [], foot = btn('kaeru', '交換', 'data-rs="to-swap"', 'wide'), press } = {}) {
  const { stock, made } = room.doc();
  const have = stock[m] || 0;
  const uses = [...room.pieces.filter((p) => !made[p.id] && room.cost(p)[m]).map((p) => ({ img: room.img(p), name: p.name, n: room.cost(p)[m] })), ...gifts];
  const s = openSheet(`<div class="rs-item"><div class="rs-head"><div class="rs-pic">${matPic(room, m)}</div><div><h2>${esc(name)}</h2><p>×${have}</p></div></div>
    ${uses.length ? `<div class="rs-uses">${uses.map((u) => `<div aria-label="${esc(u.name)} ${have}/${u.n}"><span>${pic(u.img)}</span><b>${ratio(have, u.n)}</b></div>`).join('')}</div>` : ''}${foot}</div>`, { cls: 'rs', label: name, ui: 'regime/room/mat' });
  hop(s.el.querySelector('.rs-pic'), 0.06, 1.12);
  s.el.addEventListener('click', (e) => {
    const b = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-rs]'));
    if (!b) return;
    if (b.dataset.rs === 'to-swap') { s.close(true); openSwap(room, m); } else press?.(b);
  });
}

/**
 * 素材を交換する板：渡す2つを選ぶ → もらう1つを選ぶ → 交換。goal＝欲しい物を先に選んでおく・done＝閉じた時
 * @param {any} room @param {string} [first] @param {{ goal?: string, done?: () => void }} [o]
 */
export function openSwap(room, first = '', { goal = '', done } = {}) {
  const stockOf = (m) => room.doc().stock[m] || 0;
  let from = first && stockOf(first) ? [first] : [];
  const want = goal || (first && !from.length ? first : ''); // 1つも無い素材を押した時は、それが欲しい物
  let to = want;
  const s = openSheet('<div class="rs-swap"></div>', { cls: 'rs', label: '交換', ui: 'regime/room/swap', onClose: done });
  const body = /** @type {HTMLElement} */ (s.el.querySelector('.rs-swap'));
  /** 飛んでいる途中の素材（着いた時に、見える数が増える。使うのは待たなくてよい） @type {Record<string, number>} */
  const late = {};
  const left = (m) => stockOf(m) - from.filter((x) => x === m).length;
  const shown = (m) => Math.max(0, left(m) - (late[m] || 0));
  const mat = (m, n, a, on, no = n === 0) => `<button class="rm-mat k-push${on ? ' is-on' : ''}" data-${a}="${m}" aria-label="${esc(room.name(m))}" ${no ? 'disabled' : ''}>${pic(room.icon(m))}${n === undefined ? '' : `<b>${n}</b>`}</button>`;
  const slot = (m, i) => `<button class="rs-slot${m ? '' : ' is-empty'}" data-slot="${i}" ${m ? `aria-label="${esc(room.name(m))}を外す"` : 'disabled'}>${m ? pic(room.icon(m)) : ''}</button>`;
  const draw = () => {
    const used = tally(from);
    body.innerHTML = `<div class="rs-eq"><div>${slot(from[0], 0)}${slot(from[1], 1)}<b>2個</b></div><i>${mark('ato')}</i><div><span class="rs-slot is-to${to ? '' : ' is-empty'}">${to ? pic(room.icon(to)) : ''}</span><b>1個</b></div></div>
      <div class="rs-row">${room.mats.map((m) => mat(m, shown(m), 'from', used[m], !left(m))).join('')}</div>
      <i class="rs-down">${mark('ato')}</i>
      <div class="rs-row">${room.mats.map((m) => mat(m, used[m] ? 0 : undefined, 'to', to === m).replace('<b>0</b>', '')).join('')}</div>
      ${btn('kaeru', '交換', `data-rs="swap" ${from.length === 2 && to ? '' : 'disabled'}`, 'wide')}`;
  };
  /** できた：使う2つが右の丸に集まる → もらった素材が大きく弾む → 持ち物へ飛んで、数が増える（全部で約0.9秒・待たずに次を選べる） */
  function change() {
    const got = to;
    const used = from.map((m, i) => ({ m, at: mid(body.querySelector(`[data-slot="${i}"]`)) }));
    const at = mid(body.querySelector('.is-to'));
    if (!room.swap(from, got)) return;
    from = [];
    to = want;
    late[got] = (late[got] || 0) + 1;
    draw();
    const cell = () => /** @type {HTMLElement} */ (body.querySelector(`[data-from="${got}"]`));
    const land = () => {
      late[got] -= 1;
      if (!body.isConnected) return;
      /** @type {HTMLElement} */ (cell().querySelector('b')).textContent = String(shown(got)); // 描き直さない（押している途中のボタンを替えない）
      hop(cell(), 0, 1.35);
      ring(mid(cell()), 48);
    };
    used.forEach((u) => fly(pic(room.icon(u.m)), u.at, at, () => {}, 0.18));
    const big = H(`<div class="k-fly">${pic(room.icon(got))}</div>`);
    const T = (s) => `translate(${at[0]}px,${at[1]}px) scale(${s})`;
    document.body.append(big);
    ring(at, 70, 0.14);
    after(go(big, [{ transform: T(0.2), opacity: 0, easing: E_BACK }, { transform: T(2.1), opacity: 1, offset: 0.55, easing: 'ease-in-out' }, { transform: T(1), opacity: 1 }], { d: 0.38, o: 0.12, e: 'linear', fill: 'both' }), () => {
      big.remove();
      if (body.isConnected) fly(pic(room.icon(got)), at, mid(cell()), land, 0.36); else land();
    });
  }
  body.onclick = (e) => {
    const b = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
    if (!b) return;
    if (b.dataset.rs === 'swap') { change(); return; }
    let hit = '';
    if (b.dataset.from && from.length < 2) { from = [...from, b.dataset.from]; if (to === b.dataset.from) to = ''; hit = `[data-slot="${from.length - 1}"]`; }
    if (b.dataset.slot) from = from.filter((_, i) => i !== Number(b.dataset.slot));
    if (b.dataset.to) { to = to === b.dataset.to ? '' : b.dataset.to; hit = '.is-to'; }
    draw();
    if (hit) hop(body.querySelector(hit), 0, 1.18);
  };
  draw();
}
