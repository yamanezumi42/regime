// @ts-check
// 直しモード 段1（SPEC_直しモード §1・§5 の段1）：覆い → 選ぶ（枠と番号・親・触る）→ メモ → 送る → やめる（捨てる／残す）。
// 見せるだけ。本物の見た目・データは変えない。覆いの下の本物の画面は動いたまま（タイマー・音は止めない）。
// 下書きは画面（#）ごとに store の 'tweak.draft' へ。1回の送り＝画面1つ（本人決定 2026-12-01 §6-8）。
// 段2：選んだ部品を指で引いてずらす・四隅（同じ比）と辺（その辺だけ）で大きさ（move.js）。帯は選んだ部品と重なれば反対側へ。
import { icon } from '../icons/icons.js';
import { pickAt, parentOf, describe, findAgain, viewInfo } from './pick.js';
import { moveOut, deltaText, moved, barSide } from '../core/tweak.js';
import { show, hide, frames, nudge, wireDrag, plainRect } from './move.js';

/** @type {any} */
let st = null;

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hashNow = () => location.hash.split('?')[0] || '#/home';
const B = (a, ic, label, tip) => `<button class="tw-b" data-tw="${a}" aria-label="${label}" data-tip="${tip}">${icon(ic)}</button>`;

export function isOn() { return !!st; }

/** @param {any} app */
export function enter(app) {
  if (st) return;
  if (!document.querySelector('link[data-tweak-css]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'tweak/tweak.css'; l.setAttribute('data-tweak-css', '1');
    document.head.appendChild(l);
  }
  const root = document.createElement('div');
  root.className = 'tw';
  root.setAttribute('data-tweak', '1');
  root.innerHTML = `<div class="tw-ov"></div><div class="tw-layer"></div>
    <div class="tw-bar" role="toolbar">
      <div class="tw-main">
        ${B('touch', 'hand', '触る', '覆いを外して、流す・画面を移る')}
        ${B('parent', 'up', '親', '選んだ部品の外側を選び直す')}
        ${B('memo', 'memo', 'メモ', '選んだ部品か、この画面全体への一言')}
        <button class="tw-b tw-send" data-tw="send" aria-label="送る" data-tip="印とメモと画面の写しを置き場へ送る">${icon('send')}<b class="tw-n" hidden></b></button>
        ${B('flip', 'flip', '上下', '帯を上の端か下の端へ寄せる')}
        ${B('exit', 'close', 'やめる', '直しモードを閉じる')}
      </div>
      <div class="tw-nudge" hidden>
        ${B('nl', 'back', '左へ', '選んだ部品を左へずらす')}${B('nu', 'aup', '上へ', '選んだ部品を上へずらす')}
        ${B('nd', 'adown', '下へ', '選んだ部品を下へずらす')}${B('nr', 'arrow', '右へ', '選んだ部品を右へずらす')}
        <button class="tw-b tw-step" data-tw="step" aria-label="刻み" data-tip="矢印1回でずらす量（1か4）">1</button>
        ${B('reset', 'undo', '戻す', 'ずらした量と大きさを元に戻す')}
      </div>
      <div class="tw-ask" hidden>
        ${B('drop', 'trash', '捨てる', '印とメモを捨てて閉じる')}
        ${B('keep', 'keep', '残す', '下書きとしてこの端末に残して閉じる')}
        ${B('back', 'back', '戻る', '直しモードに戻る')}
      </div>
    </div>
    <div class="tw-pop" hidden><div class="tw-pophead"><b class="tw-ptag"></b>
      ${B('unmark', 'trash', '外す', 'この印を外す')}${B('popok', 'check', '閉じる', 'メモを閉じる')}</div>
      <textarea class="tw-memo" rows="4" aria-label="メモ"></textarea></div>`;
  root.classList.toggle('is-top', app.store.get('tweak.top') === true); // 帯の位置は前の時のまま
  document.body.appendChild(root);
  st = { app, root, marks: [], cur: -1, memo: '', touch: false, hash: hashNow(), pop: null, timer: 0, busy: false, step: 1 };
  const q = (s) => /** @type {HTMLElement} */ (root.querySelector(s));
  st.q = q;
  loadDraft();
  const vi = viewInfo(app.settings);
  st.safeTop = vi.safe.top;
  st.safeBot = Math.max(0, vi.safe.bottom - vi.clipGap);
  wireDrag(st, { tap, grab, draw });
  root.addEventListener('click', onBar);
  q('.tw-layer').addEventListener('click', (e) => {
    const n = /** @type {HTMLElement} */ (e.target).closest('[data-n]');
    if (n) { e.stopPropagation(); st.cur = Number(/** @type {HTMLElement} */ (n).dataset.n); openPop(st.cur); }
  });
  q('.tw-memo').addEventListener('input', () => {
    const v = /** @type {HTMLTextAreaElement} */ (q('.tw-memo')).value;
    if (st.pop === 'all') st.memo = v; else if (st.marks[st.pop]) st.marks[st.pop].memo = v;
  });
  st.onHash = () => switchScreen();
  st.onScroll = () => draw();
  st.onBox = (n) => drawBox(n);
  window.addEventListener('hashchange', st.onHash);
  window.addEventListener('scroll', st.onScroll, true);
  window.addEventListener('resize', st.onScroll);
  st.offBox = app.bus.on('tweak.box', st.onBox);
  st.timer = window.setInterval(draw, 400);
  drawBox((app.store.get('tweak.box') || []).length);
  draw();
}

function tap(x, y) {
  const el = pickAt(x, y);
  closePop();
  if (!el) { st.cur = -1; draw(); return; }
  const i = st.marks.findIndex((m) => m.el === el);
  if (i >= 0) st.cur = i;
  else { st.marks.push({ el, memo: '', mv: null }); st.cur = st.marks.length - 1; }
  draw();
}

const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** 引き始めの点：選んでいる部品の枠の中ならそれ、違えばその点の部品を選んで動かす */
function grab(x, y) {
  const m = st.marks[st.cur];
  if (m?.el?.isConnected && inside({ x, y }, frames(m).r1)) return st.cur;
  tap(x, y);
  return st.cur;
}

function onBar(e) {
  const b = /** @type {HTMLElement} */ (e.target).closest('[data-tw]');
  if (!b) return;
  e.stopPropagation();
  const a = /** @type {HTMLElement} */ (b).dataset.tw;
  const q = st.q;
  if (a === 'touch') {
    st.touch = !st.touch;
    st.root.classList.toggle('is-touch', st.touch);
    b.setAttribute('aria-pressed', String(st.touch));
    closePop();
  } else if (a === 'parent') {
    const m = st.marks[st.cur];
    if (!m) return;
    const p = parentOf(m.el);
    if (p !== m.el && !st.marks.some((x) => x.el === p)) { hide(m); m.el = p; show(m); draw(); }
  } else if (a === 'memo') openPop(st.marks[st.cur] ? st.cur : 'all');
  else if (a === 'send') send();
  else if (nudge(st, a)) draw();
  else if (a === 'flip') { st.app.store.set('tweak.top', st.app.store.get('tweak.top') !== true); draw(); }
  else if (a === 'exit') {
    closePop();
    if (!st.marks.length && !st.memo.trim()) { close(true); return; }
    q('.tw-main').hidden = true; q('.tw-ask').hidden = false;
  } else if (a === 'back') { q('.tw-main').hidden = false; q('.tw-ask').hidden = true; }
  else if (a === 'drop') close(true);
  else if (a === 'keep') close(false);
  else if (a === 'unmark') {
    if (typeof st.pop === 'number') { hide(st.marks[st.pop] || {}); st.marks.splice(st.pop, 1); st.cur = -1; }
    else st.memo = '';
    closePop(); draw();
  } else if (a === 'popok') closePop();
}

function openPop(which) {
  const q = st.q;
  st.pop = which;
  const pop = q('.tw-pop');
  pop.hidden = false;
  q('.tw-ptag').textContent = which === 'all' ? '' : String(which + 1);
  q('.tw-ptag').hidden = which === 'all';
  const ta = /** @type {HTMLTextAreaElement} */ (q('.tw-memo'));
  ta.value = which === 'all' ? st.memo : (st.marks[which]?.memo || '');
  ta.focus();
  draw();
}

function closePop() {
  if (!st) return;
  st.pop = null;
  st.q('.tw-pop').hidden = true;
}

const HANDLES = ['-1,-1', '0,-1', '1,-1', '1,0', '1,1', '0,1', '-1,1', '-1,0'];
const box = (r) => `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;

/** 枠と番号の札を描き直す（流す・中身が変わる・指で引くのに合わせて）。動かした印は元の枠（点線）と差の数字 */
function draw() {
  if (!st) return;
  const layer = st.q('.tw-layer');
  let html = '';
  let curF = null;
  st.marks.forEach((m, i) => {
    if (!m.el || !m.el.isConnected) { m.el = findAgain(m.d || {}) || m.el; m.prev = null; if (m.el?.isConnected && m.mv) show(m); }
    if (!m.el || !m.el.isConnected) return;
    const { r0, r1 } = frames(m);
    const cur = i === st.cur ? ' is-cur' : '';
    if (cur) curF = [r0, r1];
    const mv = moved(m.mv);
    if (mv) html += `<div class="tw-from" style="${box(r0)}"></div>`;
    html += `<div class="tw-frame${cur}" style="${box(r1)}"></div>`;
    const lx = Math.max(0, r1.x + 20);
    const ly = r1.y < 24 ? r1.y + r1.h + 2 : r1.y - 22;
    html += `<button class="tw-lab${cur}${m.memo.trim() ? ' has-memo' : ''}" data-n="${i}" aria-label="${i + 1}" data-notip="1"
        style="left:${lx}px;top:${ly}px">${i + 1}</button>`;
    if (mv) html += `<b class="tw-num" style="left:${lx + 32}px;top:${ly}px">${esc(deltaText(m.mv))}</b>`;
    if (cur && !st.touch) {
      for (const h of HANDLES) {
        const [hx, hy] = h.split(',').map(Number);
        html += `<i class="tw-h${hx && hy ? ' is-c' : ''}" data-h="${h}"
          style="left:${r1.x + (hx + 1) * r1.w / 2}px;top:${r1.y + (hy + 1) * r1.h / 2}px"></i>`;
      }
    }
  });
  if (layer.innerHTML !== html) layer.innerHTML = html;
  st.q('[data-tw="memo"]').classList.toggle('has-memo', !!st.memo.trim());
  st.q('.tw-nudge').hidden = !curF || st.touch || !st.q('.tw-ask').hidden;
  st.q('.tw-step').textContent = String(st.step);
  placeBar(curF);
}

/** 帯の位置：好み（上下のボタン）の側。選んだ部品と重なる時だけ反対側へ。下は下のタブの上に置く（タブを隠さない） */
function placeBar(curF) {
  const bar = st.q('.tw-bar');
  const bh = bar.offsetHeight;
  const tr = plainRect(document.querySelector('nav.tabs'));
  const floor = tr && tr.height > 0 && tr.top > innerHeight / 2 ? tr.top : innerHeight - st.safeBot;
  const ys = { top: st.safeTop + 8, bottom: floor - 8 - bh };
  const R = (y) => ({ x: 0, y, w: innerWidth, h: bh });
  const pref = st.app.store.get('tweak.top') === true ? 'top' : 'bottom';
  const side = curF ? barSide(pref, curF, { top: R(ys.top), bottom: R(ys.bottom) }) : pref;
  st.root.classList.toggle('is-top', side === 'top');
  bar.style.top = `${Math.round(ys[side])}px`;
  bar.style.bottom = 'auto';
}

function drawBox(n) {
  if (!st) return;
  const b = st.q('.tw-n');
  b.hidden = !n;
  b.textContent = n ? String(n) : '';
}

/** 今の印を下書きの形へ（部品の特定だけ。DOM の参照は持たない） */
function toDraft() {
  return {
    marks: st.marks.filter((m) => m.el).map((m) => {
      const d = m.el.isConnected ? describe(m.el) : (m.d || {});
      return { ui: d.ui, key: d.key, path: d.path, memo: m.memo, mv: m.mv || null };
    }),
    memo: st.memo,
  };
}

function saveDraft(keep) {
  const all = st.app.store.get('tweak.draft') || {};
  if (keep && (st.marks.length || st.memo.trim())) all[st.hash] = toDraft(); else delete all[st.hash];
  st.app.store.set('tweak.draft', all);
}

function loadDraft() {
  const d = (st.app.store.get('tweak.draft') || {})[st.hash];
  st.marks = [];
  st.memo = d?.memo || '';
  st.cur = -1;
  for (const m of d?.marks || []) {
    const k = { el: findAgain(m), d: m, memo: m.memo || '', mv: m.mv || null };
    st.marks.push(k);
    if (k.mv) show(k);
  }
}

/** 画面を移った：前の画面の印は下書きへ、移った先の下書きを出す */
function switchScreen() {
  const h = hashNow();
  if (h === st.hash) return;
  saveDraft(true);
  st.marks.forEach(hide);
  closePop();
  st.hash = h;
  window.setTimeout(() => { if (st) { loadDraft(); draw(); } }, 60);
}

async function send() {
  if (st.busy) return;
  if (!st.marks.length && !st.memo.trim()) return;
  st.busy = true;
  closePop();
  const btn = st.q('.tw-send');
  btn.innerHTML = icon('spin', 'tw-spin');
  const app = st.app;
  st.marks.forEach(hide); // 送るのは元の位置と見た目（当てた物を外してから測る・写す）
  const marks = st.marks.filter((m) => m.el && m.el.isConnected).map((m) => {
    const d = describe(m.el);
    return { ...d, ...moveOut(d.rect, m.mv), memo: m.memo };
  });
  const screen = { hash: st.hash, name: document.getElementById('app')?.dataset.screen || '', part: 'regime' };
  const view = viewInfo(app.settings);
  const [{ makeSnap }, { sendTweak }] = await Promise.all([import('./snap.js'), import('./send.js')]);
  const r = await sendTweak(app, { screen, view, marks, memo: st.memo, snap: makeSnap() });
  if (!st) return;
  st.busy = false;
  if (r.status === -9) { btn.innerHTML = icon('alert'); st.marks.forEach(show); return; }
  btn.innerHTML = r.sent ? icon('check') : icon('upload');
  st.marks = []; st.memo = '';
  saveDraft(false);
  window.setTimeout(() => close(true), r.sent ? 600 : 900);
}

/** 閉じる。drop＝印とメモを捨てる（下書きも消す）／それ以外＝下書きに残す */
export function close(drop = true) {
  if (!st) return;
  saveDraft(!drop);
  st.marks.forEach(hide);
  window.removeEventListener('hashchange', st.onHash);
  window.removeEventListener('scroll', st.onScroll, true);
  window.removeEventListener('resize', st.onScroll);
  st.offBox?.();
  clearInterval(st.timer);
  st.root.remove();
  st = null;
}
