// @ts-check
// 実行（SPEC §4-1 の2）。項目の色の全面・残り時間・項目名・次の項目。
// 操作は指の動き（2026-12-01 10:32 本人）：押す＝止める・再開／はじく＝次・前／数字をなぞる＝秒。ボタンは終了だけ。
import { icon } from '../../icons/icons.js';
import { attachGestures } from './gesture.js';
import { makeGoLink } from './golink.js';
import { leftText, hhmm, signed, mmss, esc } from '../fmt.js';
import { crossesBedtime } from '../../core/plan.js';

let raf = 0;
let offVis = () => {};
let offPart = () => {};
let offGest = () => {};
let offGo = () => {};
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
      <button class="run-want" data-a="want" aria-label="ここに足したい" data-tip="ここに何か足したい時に押す。今の行と前の行を記録に残す（止まらない）">${icon('plus')}</button>
    </div>
    <div class="run-sub">
      <span class="run-grp"><span data-v="grp"></span><b data-v="gleft"></b></span>
      <span class="run-all">${icon('watch')}<b data-v="all"></b></span>
    </div>
    <i class="run-pad"></i>
    <div class="run-main">
      <img class="run-media" alt="" hidden>
      <div class="run-left" data-v="left"></div>
      <div class="run-name" data-v="name"></div>
      <a class="run-link" rel="noopener noreferrer" aria-label="開く" data-gesture="1" hidden>${icon('play')}</a>
      <div class="run-part"></div>
      <div class="run-choice" hidden></div>
      <div class="run-paused">${icon('pause')}</div>
      <button class="run-done" data-a="done" data-gesture="1" aria-label="済み" hidden>${icon('check')}<span>済み</span></button>
    </div>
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
  const doneBtn = /** @type {HTMLElement} */ (root.querySelector('.run-done')); // ストップウォッチの行（watch）だけ出す
  const canShort = app.hasShort ? app.hasShort(ses.state.flow) : false;
  const media = (m) => `data/media/${encodeURIComponent(m)}`;
  const pre = new Image();
  const go = makeGoLink(linkEl, ses);
  offGo = go.stop;

  function draw() {
    ses.frame();
    const w = ses.view();
    if (!w) return;
    if (w.done) { app.go('result'); return; }
    if (last.color !== w.step.color) {
      last.color = w.step.color;
      root.style.setProperty('--run-bg', `var(--c-${w.step.color})`);
      page.setProperty('--page-bg', `var(--c-${w.step.color})`);
    }
    // 計測の行は数え上げ（かかった秒）・選ぶ行は数え下げ（0で止まる）
    set('left', w.measure ? mmss(Math.floor(w.elapsed / 1000)) : dialSec != null ? leftText(dialSec * 1000) : leftText(w.left));
    drawChoice(w.choice);
    set('name', w.step.name);
    set('next', w.nextStep ? w.nextStep.name : '');
    set('end', hhmm(w.end));
    set('grp', w.grp ? w.grp.name : '');
    set('gleft', w.grp ? leftText(w.grp.ms) : '');
    set('all', leftText(w.all));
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
    // 行のリンク（動画など）：名前の下の大きな再生の印。自動では開かず、押すと開く（YouTube はアプリで）
    go.step(w.step.link);
    // 寝る時刻を越える時だけ短い版の印（押した時だけ切り替える）
    const cross = canShort && !w.short && crossesBedtime(w.end, app.clock.now(), app.schedule?.bedtime);
    if (shortBtn.hidden === cross) shortBtn.hidden = !cross;
    drawPart(w);
    root.classList.toggle('is-paused', w.paused);
    root.classList.toggle('is-up', w.measure);
    if (doneBtn.hidden === w.watch) doneBtn.hidden = !w.watch;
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

  // 選ぶ行（2026-12-01 本人）：やる／やらない、または中の名前を大きく並べる。押したら次へ
  const choiceEl = /** @type {HTMLElement} */ (root.querySelector('.run-choice'));
  function drawChoice(c) {
    const key = c ? c.addr : '';
    if (last.choice === key) return;
    last.choice = key;
    choiceEl.hidden = !c;
    root.classList.toggle('is-choice', !!c);
    if (!c) { choiceEl.innerHTML = ''; return; }
    const opts = c.choice === 'skip' ? [['yes', 'やる'], ['no', 'やらない']] : c.options.map((o) => [o.addr, o.name]);
    choiceEl.innerHTML = opts.map(([v, n]) => `<button class="run-pick" data-pick="${esc(v)}">${esc(n)}</button>`).join('');
  }

  root.addEventListener('click', (e) => {
    app.audio.unlock();
    const t = /** @type {HTMLElement} */ (e.target).closest('button');
    if (t && t.dataset.a === 'short') app.toShort();
    if (t && t.dataset.a === 'done' && ses.view()?.watch) ses.done();
    if (t && t.dataset.pick) ses.choose(t.dataset.pick);
    if (t && t.dataset.a === 'want') { ses.want(); flash(t, 'is-on', 700); }
  });

  // 指の動き：なぞっている間は数字だけ先に見せ、離したら確定。はじきは中身を少し横へ動かして返す
  const mainEl = /** @type {HTMLElement} */ (root.querySelector('.run-main'));
  const leftEl = v('left');
  let dialSec = /** @type {number|null} */ (null);
  offGest = attachGestures(root, {
    shown: () => Math.ceil((ses.view()?.left || 0) / 1000),
    // 計測の行は押す＝次へ（済み）。止めていた時（落ちた後の再開）は再開
    tap: () => {
      app.audio.unlock();
      const w = ses.view();
      if (!w || w.choice) return;
      if (w.paused) ses.resume(); else if (w.measure && !w.watch) ses.done(); else ses.pause(); // ストップウォッチは押す＝止める（済みはボタン）
    },
    up: () => { const w = ses.view(); if (!w || w.measure || w.choice) return; ses.extend(); last.left = ''; flash(leftEl, 'is-bump', 260); },
    swipe: (dir) => { go.swiped(); if (dir === 'left') ses.done(); else ses.prev(); },
    dial: (sec) => { if (sec != null && (ses.view()?.measure || ses.view()?.choice)) return; dialSec = sec; leftEl.classList.toggle('is-dial', sec != null); },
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

/** 押した事が分かる程度に、少しだけ見た目を変える */
function flash(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }

export function unmount() { cancelAnimationFrame(raf); offVis(); offPart(); offGest(); offGo(); page.removeProperty('--page-bg'); }

