// @ts-check
// 見本の動きの係（FLIP）：前の位置を測る → 書き直す → 前の位置から今の位置へ transform で滑らせる。
// 新しく出た行は高さが広がりつつ薄く現れ、消える行は縮みながら抜ける。動きの途中でも次の操作を受ける。

export const EASE = 'cubic-bezier(.22, 1, .36, 1)';   // spring 風（行き過ぎない）
export const DUR = 240;
const LIFT = 'scale(1.03)';

/** 見えている行の、カードの真ん中（画面の座標） */
export function snap(app) {
  /** @type {Map<string, {x:number, y:number}>} */
  const m = new Map();
  for (const li of app.querySelectorAll('#list .mk-row')) {
    const line = li.querySelector('.mk-line');
    if (!line) continue;
    const b = line.getBoundingClientRect();
    if (!b.height) continue;
    m.set(/** @type {HTMLElement} */ (li).dataset.id || '', { x: b.left + b.width / 2, y: b.top + b.height / 2 });
  }
  return m;
}

/** 高さを 0 から広げつつ薄く出す（行・欄） */
export function grow(el, dur = DUR) {
  const h = el.getBoundingClientRect().height;
  el.style.overflow = 'hidden';
  const an = el.animate([{ height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' }, { height: `${h}px`, opacity: 1 }],
    { duration: dur, easing: EASE });
  an.onfinish = an.oncancel = () => { el.style.overflow = ''; };
  return an;
}

/**
 * 書き直した後に呼ぶ。before＝書き直す前の snap。lift＝指から離したカード（浮きと影が戻りながら着地）。
 * 先に新しい行の広がりを 0 から始めてから測る（広がりと滑りを二重に数えない）。
 */
export function play(app, before, lift = '') {
  const lis = /** @type {HTMLElement[]} */ ([...app.querySelectorAll('#list .mk-row')]);
  const fresh = lis.filter((li) => !before.has(li.dataset.id || ''));
  if (before.size) for (const li of fresh) grow(li);
  for (const li of lis) {
    const o = before.get(li.dataset.id || '');
    if (!o) continue;
    const line = /** @type {HTMLElement} */ (li.querySelector('.mk-line'));
    const b = line.getBoundingClientRect();
    const dx = o.x - (b.left + b.width / 2), dy = o.y - (b.top + b.height / 2);
    const opt = { duration: DUR, easing: EASE };
    if (li.dataset.id === lift) {
      li.classList.add('is-land');
      li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], opt);
      const an = line.animate([{ transform: `translateX(${dx}px) ${LIFT}` }, { transform: 'none' }], opt);
      requestAnimationFrame(() => li.classList.add('is-landed'));
      an.onfinish = an.oncancel = () => li.classList.remove('is-land', 'is-landed');
      continue;
    }
    if (Math.abs(dy) >= 0.5) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], opt);
    if (Math.abs(dx) >= 0.5) line.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], opt);
  }
}

/**
 * 行を抜く動き。side＝横へ抜けてから間が詰まる（削除）／それ以外＝その場で縮む（閉じる）。
 * @param {HTMLElement[]} els @returns {Promise<void>}
 */
export function leave(els, side = false) {
  const all = els.map((el) => {
    const h = el.getBoundingClientRect().height;
    el.style.overflow = 'hidden';
    el.style.pointerEvents = 'none';
    const k = side
      ? [{ height: `${h}px`, opacity: 1, transform: 'none' }, { height: `${h}px`, opacity: 0, transform: 'translateX(-70%)', offset: 0.55 },
        { height: '0px', opacity: 0, transform: 'translateX(-70%)', paddingTop: '0px', paddingBottom: '0px' }]
      : [{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' }];
    return el.animate(k, { duration: side ? 300 : 200, easing: EASE, fill: 'forwards' }).finished.catch(() => {});
  });
  return Promise.all(all).then(() => {});
}

/** 動いている物を全部終わらせる（並べ替えを始める前に、位置を正しく測るため） */
export function finishAll(el) {
  try { for (const a of el.getAnimations({ subtree: true })) if (a.effect && a.effect.getTiming().fill !== 'forwards') a.finish(); } catch { /* 古い端末 */ }
}
