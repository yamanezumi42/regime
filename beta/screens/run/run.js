// @ts-check
// 実行（SPEC §4-1 の2）。項目の色の全面・残り時間・項目名・次の項目。
// 操作は指の動き（2026-12-01 10:32 本人）：押す＝止める・再開／はじく＝次・前／数字をなぞる＝秒。ボタンは終了だけ。
import { icon } from '../../icons/icons.js';
import { attachGestures } from './gesture.js';
import { makeAutoLink } from './autolink.js';
import { leftText, hhmm, signed } from '../fmt.js';
import { crossesBedtime } from '../../core/plan.js';

let raf = 0;
let offVis = () => {};
let offPart = () => {};
let offGest = () => {};
const HOLD_MS = 800;
const page = document.documentElement.style;

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const ses = app.session;
  if (!ses.state) { app.go('home'); return; }
  el.innerHTML = `
  <div class="run">
    <div class="run-top">
      <span class="run-end">${icon('flag')}<b data-v="end"></b></span>
      <span class="run-delay" data-v="delay"></span>
      <button class="run-short" data-a="short" aria-label="短い版へ" data-tip="寝る時刻を越えそうな時に出る。押すと残りを短い版にする" hidden>${icon('moon')}</button>
      <span class="run-count" data-v="count"></span>
    </div>
    <i class="run-pad"></i>
    <div class="run-main">
      <img class="run-media" alt="" hidden>
      <div class="run-left" data-v="left"></div>
      <div class="run-name" data-v="name"></div>
      <a class="run-link" target="_blank" rel="noopener noreferrer" aria-label="開く" hidden>${icon('play')}</a>
      <div class="run-part"></div>
      <div class="run-paused">${icon('pause')}</div>
    </div>
    <a class="run-golink" target="_blank" rel="noopener noreferrer" aria-label="開く" data-gesture="1" hidden>${icon('play')}</a>
    <div class="run-next">${icon('arrow')}<span data-v="next"></span></div>
    <div class="run-ctl">
      <button data-a="quit" class="run-quit" data-hold="1" aria-label="終了（長押し）"><i class="run-hold"></i>${icon('stop')}</button>
    </div>
  </div>`;
  const root = /** @type {HTMLElement} */ (el.querySelector('.run'));
  const v = (k) => /** @type {HTMLElement} */ (root.querySelector(`[data-v="${k}"]`));
  const last = {};
  const set = (k, text) => { if (last[k] !== text) { last[k] = text; v(k).textContent = text; } };
  const img = /** @type {HTMLImageElement} */ (root.querySelector('.run-media'));
  const linkEl = /** @type {HTMLAnchorElement} */ (root.querySelector('.run-link'));
  const shortBtn = /** @type {HTMLElement} */ (root.querySelector('.run-short'));
  const canShort = app.hasShort ? app.hasShort(ses.state.flow) : false;
  const media = (m) => `data/media/${encodeURIComponent(m)}`;
  const pre = new Image();
  linkEl.addEventListener('click', () => { const w = ses.view(); if (w && !w.done) ses.linkOpened(w.step.addr); });
  const auto = makeAutoLink(/** @type {HTMLAnchorElement} */ (root.querySelector('.run-golink')), ses);

  function draw() {
    ses.frame();
    const w = ses.view();
    if (!w) return;
    if (w.done) { app.go('result'); return; }
    auto.step();
    if (last.color !== w.step.color) {
      last.color = w.step.color;
      root.style.setProperty('--run-bg', `var(--c-${w.step.color})`);
      page.setProperty('--page-bg', `var(--c-${w.step.color})`);
    }
    set('left', dialSec != null ? leftText(dialSec * 1000) : leftText(w.left));
    set('name', w.step.name);
    set('next', w.nextStep ? w.nextStep.name : '');
    set('end', hhmm(w.end));
    set('delay', w.delay === 0 ? '' : signed(w.delay));
    set('count', `${w.idx + 1}/${w.count}`);
    // 項目の絵（項目に来たら出す・次の項目の分だけ先に読む）
    if (last.media !== (w.step.media || '')) {
      last.media = w.step.media || '';
      if (last.media) img.src = media(last.media); else img.removeAttribute('src');
      img.hidden = !last.media;
      const nm = w.nextStep && w.nextStep.media;
      if (nm) pre.src = media(nm);
    }
    // 行のリンク（動画など）：名前の下の小さな再生の印。押すと新しいタブ／アプリで開く（指の動きは a を避ける）
    if (last.link !== (w.step.link || '')) {
      last.link = w.step.link || '';
      if (last.link) linkEl.href = last.link; else linkEl.removeAttribute('href');
      linkEl.hidden = !last.link;
    }
    // 寝る時刻を越える時だけ短い版の印（押した時だけ切り替える）
    const cross = canShort && !w.short && crossesBedtime(w.end, app.clock.now(), app.schedule?.bedtime);
    if (shortBtn.hidden === cross) shortBtn.hidden = !cross;
    drawPart(w);
    root.classList.toggle('is-paused', w.paused);
    root.classList.toggle('is-late', w.delay > 0);
    raf = requestAnimationFrame(draw);
  }

  // 差し込み口 run.item:<kind>（§6-3）：その項目の間だけ部品が中身を足す。落ちたら空のまま時間で進む
  const partEl = /** @type {HTMLElement} */ (root.querySelector('.run-part'));
  let cur = null;
  function drawPart(w) {
    const key = w.step.kind ? `${w.step.kind}|${w.step.addr}` : '';
    if (key !== (cur ? cur.key : '')) {
      if (cur) { try { cur.mod.unmount?.(cur.slot, partEl); } catch { /* 外すだけ */ } partEl.innerHTML = ''; }
      cur = null;
      const slot = `run.item:${w.step.kind}`;
      const p = w.step.kind ? app.slotParts(slot)[0] : null;
      if (p) {
        try { p.mod.mount(slot, partEl, w.step); cur = { key, slot, mod: p.mod, id: p.id }; } catch { failed(p.id); }
      }
    }
    if (cur && cur.mod.draw) { try { cur.mod.draw(cur.slot, partEl, w); } catch { failed(cur.id); cur = null; } }
  }
  const failed = (id) => { partEl.innerHTML = ''; ses.record({ part: id, ev: 'part_error' }); };
  offPart = () => { if (cur) { try { cur.mod.unmount?.(cur.slot, partEl); } catch { /* 外すだけ */ } } cur = null; };

  root.addEventListener('click', (e) => {
    app.audio.unlock();
    const t = /** @type {HTMLElement} */ (e.target).closest('button');
    if (t && t.dataset.a === 'short') app.toShort();
  });

  // 指の動き：なぞっている間は数字だけ先に見せ、離したら確定。はじきは中身を少し横へ動かして返す
  const mainEl = /** @type {HTMLElement} */ (root.querySelector('.run-main'));
  const leftEl = v('left');
  let dialSec = /** @type {number|null} */ (null);
  offGest = attachGestures(root, {
    shown: () => Math.ceil((ses.view()?.left || 0) / 1000),
    tap: () => { app.audio.unlock(); (ses.view()?.paused ? ses.resume() : ses.pause()); },
    swipe: (dir) => { auto.swiped(); if (dir === 'left') ses.done(); else ses.prev(); auto.step(); },
    dial: (sec) => { dialSec = sec; leftEl.classList.toggle('is-dial', sec != null); },
    commit: (sec) => { ses.setLeft(sec); last.left = ''; },
    drag: (dx, dir) => {
      if (dx != null) { mainEl.classList.add('is-drag'); mainEl.style.transform = `translateX(${dx * 0.35}px)`; return; }
      if (!dir) { mainEl.classList.remove('is-drag'); mainEl.style.transform = ''; return; }
      // 新しい項目を反対側から少しだけ入れる
      mainEl.classList.add('is-drag');
      mainEl.style.transform = `translateX(${dir === 'left' ? 28 : -28}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { mainEl.classList.remove('is-drag'); mainEl.style.transform = ''; }));
    },
  });

  // 長押しで終了
  const quitBtn = /** @type {HTMLElement} */ (root.querySelector('[data-a="quit"]'));
  let hold = 0;
  const down = (e) => {
    e.preventDefault();
    quitBtn.classList.add('is-holding');
    hold = window.setTimeout(() => { quitBtn.classList.remove('is-holding'); app.afterQuit = true; ses.quit(); }, HOLD_MS);
  };
  const up = () => { clearTimeout(hold); quitBtn.classList.remove('is-holding'); };
  quitBtn.addEventListener('pointerdown', down);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => quitBtn.addEventListener(n, up));

  const onVis = () => {
    if (document.visibilityState === 'hidden') ses.hidden();
    else { ses.shown(); app.audio.onVisible(); }
  };
  document.addEventListener('visibilitychange', onVis);
  offVis = () => document.removeEventListener('visibilitychange', onVis);
  root.style.setProperty('--hold-ms', `${HOLD_MS}ms`);
  draw();
}

export function unmount() { cancelAnimationFrame(raf); offVis(); offPart(); offGest(); page.removeProperty('--page-bg'); }

