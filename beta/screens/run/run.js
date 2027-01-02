// @ts-check
// 実行（SPEC §4-1 の2）。項目の色の全面・残り時間・項目名・次の項目。
// 操作は指の動き（2026-12-01 10:32 本人）：押す＝止める・再開／左右へはじく＝次・前／下へはらう＝この行を消す（左下のボタンと同じ・drop_btn.js）／数字をなぞる＝秒。2027-01-01 新しい見た目：ふだんは数字・名前・リュズ・次の行だけ。終わる時刻・遅れ・何番目・部品の残り・音・終了は、止めた時に下から出る板（.run-stop）。
import { icon } from '../../icons/icons.js';
import { attachGestures } from './gesture.js';
import { makeGoLink } from './golink.js';
import { openAdd } from './add_sheet.js';
import { runHtml } from './shell.js';
import { dropBtn } from './drop_btn.js';
import { nextBar } from './flow_bar.js';
import { makeChange, fitName, slideStop, fitPals, shortHold } from './change.js';
import { matRow } from '../room/mats.js';
import { leftText, minText, hhmm, signed, mmss, esc } from '../fmt.js';
import { crossesBedtime } from '../../core/plan.js';
import { deafen } from '../../ui/move.js';

let raf = 0;
let offVis = () => {};
let offPart = () => {};
let offGest = () => {};
let offGo = () => {};
let offRyuz = () => {};
let offLive = () => {};
let offAdd = () => {};
let offChange = () => {};
const HOLD_MS = 800;

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const ses = app.session;
  if (!ses.state) { app.go('home'); return; }
  el.innerHTML = runHtml(!!ses.state.solo);
  const root = /** @type {HTMLElement} */ (el.querySelector('.run'));
  const v = (k) => /** @type {HTMLElement} */ (root.querySelector(`[data-v="${k}"]`));
  const last = {};
  const set = (k, text) => { if (last[k] !== text) { last[k] = text; v(k).textContent = text; } };
  const img = /** @type {HTMLImageElement} */ (root.querySelector('.run-media'));
  const linkEl = /** @type {HTMLAnchorElement} */ (root.querySelector('.run-link'));
  const shortBtn = /** @type {HTMLElement} */ (root.querySelector('.run-short'));
  const doneBtn = /** @type {HTMLElement} */ (root.querySelector('.run-done')); // ストップウォッチの行（watch）だけ出す
  const roomBtn = /** @type {HTMLElement} */ (root.querySelector('.run-room'));
  const canShort = app.hasShort ? app.hasShort(ses.state.flow) : false;
  const media = (m) => `data/media/${encodeURIComponent(m)}`;
  const pre = new Image();
  const drawNext = nextBar(/** @type {HTMLElement} */ (root.querySelector('.run-next')), app);
  const change = makeChange(root);
  offChange = change.stop;
  const stopEl = /** @type {HTMLElement} */ (root.querySelector('.run-stop'));
  const menuBtn = /** @type {HTMLElement} */ (root.querySelector('.run-menu')); // 押しても止まらない行（選ぶ行・計測）だけ：板を出す
  const tomeEl = /** @type {HTMLElement} */ (root.querySelector('.run-tome'));
  const tugiEl = /** @type {HTMLElement} */ (root.querySelector('.run-tugi')); // 止める印の左の「次へ」＝数字の横の「›」と同じ
  let askAt = 0; // 「もう1つ／ここまで」の板が出た時刻。出た直後の押しは、前の画面のつもりの押し
  let menu = ''; // 板を出したままの行
  const prevBtn = /** @type {HTMLElement} */ (root.querySelector('.run-step.is-prev')); // 数字の左右の「‹」「›」＝右・左へはじくのと同じ
  const nextBtn = /** @type {HTMLElement} */ (root.querySelector('.run-step.is-next'));
  let movedAt = -1e9; // 指が動いた時刻。なぞった後に出る押しは、「‹」「›」を押した事にしない
  const drawMats = matRow(/** @type {HTMLElement} */ (root.querySelector('.run-mats')), app, () => root.querySelector('.has-rz .rz-body') || v('name')); // 素材の袋
  const go = makeGoLink(linkEl, ses);
  const sute = dropBtn(root, ses, () => { go.swiped(); last.left = ''; });
  offGo = go.stop;

  // リュズ（外せる部品・screens/ryuz/）。切の時は何も読まない。読めない・落ちた時は絵が出ないだけで、本体は続ける
  /** @type {any} */
  let rz = null;
  let closed = false;
  const ryuz = (fn) => { try { fn(); } catch (e) { console.warn('ryuz', e); const r = rz; rz = null; try { r?.stop(); } catch { /* 外すだけ */ } } };
  offRyuz = () => { closed = true; ryuz(() => rz?.stop()); rz = null; };
  if (app.flags.ryuz !== false && app.settings.ryuz !== false) {
    import('../ryuz/ryuz.js').then((m) => m.place(root, app.osewa?.friend()?.id)).then((r) => { if (closed) r.stop(); else rz = r; }).catch((e) => console.warn('ryuz', e));
  }

  function draw() {
    ses.frame();
    const w = ses.view();
    if (!w) return;
    if (w.done) { app.go(w.solo ? 'home' : 'result'); return; } // 終わった後の休憩だけの回は、ホームの「次の1つ」へ
    // 行が替わった：色の面・数字・名前・下の板が入れ替わる
    const moved = last.addr !== w.step.addr;
    const dir = !moved || last.at == null ? 0 : ses.state.idx < last.at ? -1 : 1;
    const rest = !!w.step.rest;
    // 計測の行は数え上げ（かかった秒）・選ぶ行は数え下げ（0で止まる）
    set('left', w.measure ? mmss(Math.floor(w.elapsed / 1000)) : dialSec != null ? leftText(dialSec * 1000) : leftText(w.left));
    drawChoice(w.choice);
    if (last.name !== w.step.name) { set('name', w.step.name); fitName(v('name')); }
    drawNext(ses.state.steps, ses.state.idx, dir);
    set('end', hhmm(w.end));
    set('grp', w.grp ? w.grp.name : '');
    set('gleft', w.grp ? leftText(w.grp.ms) : '');
    set('all', w.all > 60_000 ? minText(Math.ceil(w.all / 60_000)) : leftText(w.all)); // 分だけ。最後の1分は秒
    set('delay', w.delay === 0 ? '±0' : signed(w.delay));
    if (moved || last.color !== w.step.color) { change.turn(w.step.color || 'c1', dir, rest || !!last.rest); last.color = w.step.color; }
    last.addr = w.step.addr; last.at = ses.state.idx; last.rest = rest;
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
    drawMats();
    if (roomBtn.hidden === (!!w.step.rest && !!app.room)) roomBtn.hidden = !roomBtn.hidden;
    drawPart(w);
    root.classList.toggle('is-paused', w.paused);
    root.classList.toggle('is-up', w.measure);
    const noTap = !!w.choice || (w.measure && !w.watch);
    if (menuBtn.hidden === noTap) { menuBtn.hidden = !noTap; tomeEl.hidden = noTap; } // 押すと止まる行だけ、止める印を出す
    const back = canBack(ses.state);
    if (prevBtn.hidden === back) prevBtn.hidden = !back;
    if (nextBtn.hidden !== !!w.choice) nextBtn.hidden = !!w.choice; // 選ぶ行は、選ぶまで次へ行かない
    if (menu && menu !== w.step.addr) menu = '';
    const stop = w.paused || !!menu;
    if (stop && root.classList.contains('is-ask') !== w.ask) { root.classList.toggle('is-ask', w.ask); if (w.ask) askAt = performance.now(); }
    if (!stop && !stopEl.dataset.on && stopEl.hidden) root.classList.remove('is-ask'); // 板がしまわれてから戻す
    if (tugiEl.hidden !== (stop || !!w.choice)) tugiEl.hidden = stop || !!w.choice;
    sute.draw(w, stop);
    if (stop !== !!stopEl.dataset.on) { if (stop) stopEl.dataset.on = '1'; else delete stopEl.dataset.on; slideStop(stopEl, stop); }
    fitPals(root, stopEl, stop);
    if (doneBtn.hidden === w.watch) doneBtn.hidden = !w.watch;
    root.classList.toggle('is-long', last.left.length > 5);
    if (rz) ryuz(() => rz.tell(w));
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
    if (t && t.dataset.a === 'room') app.go('room'); // 休憩の間だけ出る
    if (t && t.dataset.a === 'done' && ses.view()?.watch) ses.done();
    if (t && (t.dataset.a === 'prev' || t.dataset.a === 'next') && performance.now() - movedAt > 200) step(t.dataset.a === 'next' ? 'left' : 'right');
    if (t && performance.now() - movedAt > 200) sute.press(t.dataset.a || '');
    if (t && performance.now() - askAt > 400) { if (t.dataset.a === 'more') ses.more(); if (t.dataset.a === 'enough') ses.enough(); }
    if (t && t.dataset.pick) ses.choose(t.dataset.pick);
    if (t && t.dataset.a === 'want') { offAdd(); offAdd = openAdd(app); }
    if (t && t.dataset.a === 'menu') menu = menu ? '' : ses.view()?.step.addr || '';
    if (t && t.dataset.a === 'sound') app.openSound?.();
    if (t && t.dataset.a === 'resume') { menu = ''; if (ses.view()?.paused) ses.resume(); }
  });

  // 指の動き：なぞっている間は数字だけ先に見せ、離したら確定。はじきは中身を少し横へ動かして返す
  const mainEl = /** @type {HTMLElement} */ (root.querySelector('.run-main'));
  const leftEl = v('left');
  let dialSec = /** @type {number|null} */ (null);
  const step = (dir) => { if (dir === 'left') ses.done(); else ses.prev(); }; // 次（済み）・1つ戻る
  offGest = attachGestures(root, {
    off: () => !!ses.view()?.ask,
    shown: () => Math.ceil((ses.view()?.left || 0) / 1000),
    // 計測の行は押す＝次へ（済み）。止めていた時（落ちた後の再開）は再開
    tap: () => {
      app.audio.unlock();
      const w = ses.view();
      if (!w || w.choice) return;
      if (w.paused) ses.resume(); else if (w.measure && !w.watch) ses.done(); else ses.pause(); // ストップウォッチは押す＝止める（済みはボタン）
    },
    up: () => { const w = ses.view(); if (!w || w.measure || w.choice || w.step.rest) return; ses.extend(); last.left = ''; flash(leftEl, 'is-bump', 260); },
    swipe: (dir) => { go.swiped(); step(dir); },
    // 上から下へ＝消す：中身が沈んで薄くなり、次の項目が上から落ちてくる（左への済みは横へ動く）
    down: () => sute.drop(),
    fall: (dy) => {
      movedAt = performance.now();
      const on = dy != null && !ses.view()?.choice;
      mainEl.classList.toggle('is-drag', on);
      mainEl.style.transform = on ? `translateY(${dy * 0.6}px)` : '';
      mainEl.style.opacity = on ? String(Math.max(0.25, 1 - dy / 160)) : '';
    },
    dial: (sec) => { if (sec != null && (ses.view()?.measure || ses.view()?.choice || ses.view()?.step.rest)) return; dialSec = sec; leftEl.classList.toggle('is-dial', sec != null); },
    commit: (sec) => { ses.setLeft(sec); last.left = ''; },
    drag: (dx, dir) => {
      movedAt = performance.now();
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
    hold = window.setTimeout(() => { quitBtn.classList.remove('is-holding'); deafen(); if (ses.state.solo) { ses.done(); return; } app.afterQuit = true; ses.quit(); }, HOLD_MS);
  };
  const up = (e) => { clearTimeout(hold); if (e.type === 'pointerup' && quitBtn.classList.contains('is-holding')) shortHold(quitBtn); quitBtn.classList.remove('is-holding'); };
  quitBtn.addEventListener('pointerdown', down);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => quitBtn.addEventListener(n, up));

  const onVis = () => {
    if (document.visibilityState === 'hidden') ses.hidden();
    else { ses.shown(); app.audio.onVisible(); }
  };
  document.addEventListener('visibilitychange', onVis);
  offVis = () => document.removeEventListener('visibilitychange', onVis);
  // 速足し：チャットで言われた行が入ったら、名前を少しの間だけ出す
  const liveEl = /** @type {HTMLElement} */ (root.querySelector('.run-live'));
  const MARK = { add: 'plus', drop: 'close', set: 'check', move: 'check' };
  offLive = app.live ? app.live.watch((all) => {
    const evs = all.filter((e) => e.rows.length);
    if (!evs.length) return;
    /** @type {HTMLElement} */ (liveEl.querySelector('i')).innerHTML = icon(/** @type {any} */ (MARK[evs[0].act] || 'plus'));
    /** @type {HTMLElement} */ (liveEl.querySelector('span')).textContent = evs.flatMap((e) => e.rows.map((r) => r.name)).join('・');
    flash(liveEl, 'is-on', 3000);
  }) : () => {};
  root.style.setProperty('--hold-ms', `${HOLD_MS}ms`);
  draw();
}

/** 右へはじくと戻れる行があるか（最初の行・休憩だけの回は無い。選んだ直後は、選ぶ行へ戻れる） */
function canBack(st) {
  return !st.solo && (st.steps.slice(0, st.idx).some((s) => !s.rest && !s.prep) || st.undo?.at(-1)?.at === st.idx);
}

/** 押した事が分かる程度に、少しだけ見た目を変える */
function flash(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }

export function unmount() { cancelAnimationFrame(raf); offVis(); offPart(); offGest(); offGo(); offRyuz(); offLive(); offAdd(); offChange(); }

