// @ts-check
// 直しモード 段1（SPEC_直しモード §1・§5 の段1）：覆い → 選ぶ（枠と番号・親・触る）→ メモ → 送る → やめる（捨てる／残す）。
// 見せるだけ。本物の見た目・データは変えない。覆いの下の本物の画面は動いたまま（タイマー・音は止めない）。
// 下書きは画面（#）ごとに store の 'tweak.draft' へ。1回の送り＝画面1つ（本人決定 2026-12-01 §6-8）。
import { icon } from '../icons/icons.js';
import { pickAt, parentOf, describe, findAgain, viewInfo } from './pick.js';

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
  st = { app, root, marks: [], cur: -1, memo: '', touch: false, hash: hashNow(), pop: null, timer: 0, busy: false };
  const q = (s) => /** @type {HTMLElement} */ (root.querySelector(s));
  st.q = q;
  loadDraft();
  q('.tw-ov').addEventListener('click', (e) => { e.stopPropagation(); tap(e.clientX, e.clientY); });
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
  else { st.marks.push({ el, memo: '' }); st.cur = st.marks.length - 1; }
  draw();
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
    if (p !== m.el && !st.marks.some((x) => x.el === p)) { m.el = p; draw(); }
  } else if (a === 'memo') openPop(st.marks[st.cur] ? st.cur : 'all');
  else if (a === 'send') send();
  else if (a === 'flip') st.app.store.set('tweak.top', st.root.classList.toggle('is-top'));
  else if (a === 'exit') {
    closePop();
    if (!st.marks.length && !st.memo.trim()) { close(true); return; }
    q('.tw-main').hidden = true; q('.tw-ask').hidden = false;
  } else if (a === 'back') { q('.tw-main').hidden = false; q('.tw-ask').hidden = true; }
  else if (a === 'drop') close(true);
  else if (a === 'keep') close(false);
  else if (a === 'unmark') {
    if (typeof st.pop === 'number') { st.marks.splice(st.pop, 1); st.cur = -1; }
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

/** 枠と番号の札を描き直す（流す・画面の中身が変わるのに合わせて） */
function draw() {
  if (!st) return;
  const layer = st.q('.tw-layer');
  let html = '';
  st.marks.forEach((m, i) => {
    if (!m.el || !m.el.isConnected) m.el = findAgain(m.d || {}) || m.el;
    if (!m.el || !m.el.isConnected) return;
    const r = m.el.getBoundingClientRect();
    const cur = i === st.cur ? ' is-cur' : '';
    html += `<div class="tw-frame${cur}" style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px"></div>
      <button class="tw-lab${cur}${m.memo.trim() ? ' has-memo' : ''}" data-n="${i}" aria-label="${i + 1}" data-notip="1"
        style="left:${Math.max(0, r.left)}px;top:${Math.max(0, r.top - 22)}px">${i + 1}</button>`;
  });
  if (layer.innerHTML !== html) layer.innerHTML = html;
  st.q('[data-tw="memo"]').classList.toggle('has-memo', !!st.memo.trim());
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
      return { ui: d.ui, key: d.key, path: d.path, memo: m.memo };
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
  for (const m of d?.marks || []) st.marks.push({ el: findAgain(m), d: m, memo: m.memo || '' });
}

/** 画面を移った：前の画面の印は下書きへ、移った先の下書きを出す */
function switchScreen() {
  const h = hashNow();
  if (h === st.hash) return;
  saveDraft(true);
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
  const marks = st.marks.filter((m) => m.el && m.el.isConnected).map((m) => ({ ...describe(m.el), memo: m.memo }));
  const screen = { hash: st.hash, name: document.getElementById('app')?.dataset.screen || '', part: 'regime' };
  const view = viewInfo(app.settings);
  const [{ makeSnap }, { sendTweak }] = await Promise.all([import('./snap.js'), import('./send.js')]);
  const r = await sendTweak(app, { screen, view, marks, memo: st.memo, snap: makeSnap() });
  if (!st) return;
  st.busy = false;
  if (r.status === -9) { btn.innerHTML = icon('alert'); return; }
  btn.innerHTML = r.sent ? icon('check') : icon('upload');
  st.marks = []; st.memo = '';
  saveDraft(false);
  window.setTimeout(() => close(true), r.sent ? 600 : 900);
}

/** 閉じる。drop＝印とメモを捨てる（下書きも消す）／それ以外＝下書きに残す */
export function close(drop = true) {
  if (!st) return;
  saveDraft(!drop);
  window.removeEventListener('hashchange', st.onHash);
  window.removeEventListener('scroll', st.onScroll, true);
  window.removeEventListener('resize', st.onScroll);
  st.offBox?.();
  clearInterval(st.timer);
  st.root.remove();
  st = null;
}
