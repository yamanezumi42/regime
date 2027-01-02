// @ts-check
// 右上の＋の窓（2027-01-01 本人）：止めて、前か後ろに行を1つ足す。計算は core/add_row.js・止める／再開は session.js。
// 画面（.run）の外に置く＝指の動き（行を送る・戻す）に届かない。キーボードが出たら、残った高さに収める（visualViewport）。
import { mb, mark, face, btn, disc, sew } from '../../ui/kit.js';
import { go, hop, NA, E_BACK } from '../../ui/move.js';
import { SCALE, FIRST_SEC, MAGNET, snapAt } from '../../core/add_row.js';
import { mmss, esc } from '../fmt.js';

/** 窓を開く。返す物＝外す関数（開いたままなら、何も足さずに閉じる） @param {any} app */
export function openAdd(app) {
  const ses = app.session;
  const near = ses.addOpen();
  if (near == null) return () => {};
  const step = ses.view()?.step || {};
  let pos = 'before'; // 2027-01-02 本人「前に追加してほしい」
  let at = SCALE.indexOf(FIRST_SEC);
  const ov = document.createElement('div');
  ov.className = 'ad-ov';
  ov.innerHTML = `
  <div class="ad-box" role="dialog" aria-modal="true" aria-label="追加">
    ${sew}${mb('x', 'data-ad="close" aria-label="キャンセル"', 'ad-x k-x')}
    <div class="ad-pos" role="group">
      <button data-pos="before" aria-label="前に入れる"><i></i><b></b></button>${mark('migi')}
      <div class="ad-head">${disc(app.icons.row(step), { z: 72, color: step.color || 'c1' })}<b>${esc(near)}</b></div>
      ${mark('migi')}<button data-pos="after" aria-label="後ろに入れる"><i></i><b></b></button>
    </div>
    <input class="ad-name" type="text" maxlength="40" placeholder="名前" aria-label="名前" autocomplete="off" enterkeyhint="done">
    <div class="ad-time">
      <output class="ad-sec"></output>
      <div class="ad-bar" role="slider" tabindex="0" aria-label="時間" aria-valuemin="${SCALE[0]}" aria-valuemax="${SCALE[SCALE.length - 1]}">${MAGNET.map((s) => `<i class="ad-tick" style="--t:${SCALE.indexOf(s) / (SCALE.length - 1)}"></i>`).join('')}<i class="ad-fill"></i><i class="ad-knob">${mark('niku')}</i></div>
    </div>
    ${btn('tasu', '追加', 'data-ad="ok"', 'wide ad-ok')}
  </div>`;
  const q = (s) => /** @type {HTMLElement} */ (ov.querySelector(s));
  const name = /** @type {HTMLInputElement} */ (ov.querySelector('.ad-name'));
  const bar = q('.ad-bar');

  /** 選んだ側に、新しい行の札（名前から引いた絵と、打った名前）を入れる。もう片方は空の枠 */
  function slots() {
    const t = name.value.trim();
    const pic = t ? app.icons.row({ name: t }) : '';
    ov.querySelectorAll('[data-pos]').forEach((b) => {
      const on = b.getAttribute('data-pos') === pos;
      b.setAttribute('aria-pressed', String(on));
      /** @type {HTMLElement} */ (b.firstElementChild).innerHTML = on ? disc(pic && pic !== app.icons.none ? pic : 'tasu', { z: 72, color: 'accent' }) : face('tasu');
      /** @type {HTMLElement} */ (b.lastElementChild).textContent = on ? t : '';
    });
  }
  function paint() {
    q('.ad-sec').textContent = mmss(SCALE[at]);
    bar.style.setProperty('--ad-at', String(at / (SCALE.length - 1)));
    bar.setAttribute('aria-valuenow', String(SCALE[at]));
    bar.setAttribute('aria-valuetext', mmss(SCALE[at]));
  }
  const setAt = (i) => { at = Math.max(0, Math.min(SCALE.length - 1, i)); paint(); };

  // つまみ：帯のどこに触れてもそこへ動き、そのまま左右へ動かせる
  const KNOB = 44;
  let drag = -1;
  const slide = (e) => {
    const r = bar.getBoundingClientRect();
    const was = at;
    setAt(snapAt((e.clientX - r.left - KNOB / 2) / (r.width - KNOB) * (SCALE.length - 1)));
    if (at !== was && MAGNET.includes(SCALE[at])) hop(q('.ad-knob'), 0, 1.14); // 吸い付いた
  };
  bar.addEventListener('pointerdown', (e) => {
    if (drag >= 0 || !e.isPrimary) return;
    e.preventDefault(); // 名前の欄の字を打っている途中でもキーボードを閉じない
    drag = e.pointerId;
    try { bar.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ }
    slide(e);
  });
  bar.addEventListener('pointermove', (e) => { if (e.pointerId === drag) slide(e); });
  ['pointerup', 'pointercancel'].forEach((n) => bar.addEventListener(n, () => { drag = -1; }));
  bar.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d) { e.preventDefault(); setAt(at + d); }
  });

  // 見えている高さに合わせる（キーボードの分を除く）
  const vv = window.visualViewport;
  const fit = () => {
    const h = vv ? vv.height : window.innerHeight;
    ov.style.top = `${vv ? vv.offsetTop : 0}px`;
    ov.style.height = `${h}px`;
    ov.classList.toggle('is-tight', h < 460 || window.innerHeight - h > 120);
  };
  const noMove = (e) => e.preventDefault(); // 後ろの画面を動かさない
  vv?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', fit);
  window.addEventListener('resize', fit);
  ov.addEventListener('touchmove', noMove, { passive: false });

  let open = true;
  /** @param {any} [o] 足す行。無ければ足さずに閉じる */
  function shut(o) {
    if (!open) return;
    open = false;
    vv?.removeEventListener('resize', fit);
    vv?.removeEventListener('scroll', fit);
    window.removeEventListener('resize', fit);
    name.blur();
    ov.remove();
    if (o) ses.addRow(o); else ses.addClose();
  }

  ov.addEventListener('mousedown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('button')) e.preventDefault(); }); // 押す間にキーボードが閉じて、ボタンがずれるのを防ぐ
  ov.addEventListener('click', (e) => {
    app.audio.unlock();
    if (e.target === ov) { shut(); return; }
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    if (b.dataset.pos) {
      const moved = pos !== b.dataset.pos;
      pos = b.dataset.pos; slots();
      if (moved) go(b.firstElementChild, [{ translate: `${pos === 'after' ? -70 : 70}px 0`, scale: 0.6, opacity: 0 }, { translate: '0 0', scale: 1, opacity: 1 }], { d: NA, e: E_BACK }); else hop(b.firstElementChild, 0, 1.12);
    }
    if (b.dataset.ad === 'close') shut();
    if (b.dataset.ad === 'ok') shut({ pos, name: name.value, sec: SCALE[at], say: app.live?.kit.say || (() => '') });
  });
  name.addEventListener('input', slots);
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) name.blur(); });
  slots();
  paint();
  fit();
  document.body.appendChild(ov);
  go(ov, [{ opacity: 0 }, { opacity: 1 }], { d: 0.2 });
  go(q('.ad-box'), [{ transform: 'translateY(100%)' }, { transform: 'none' }], { d: NA });
  return () => shut();
}
