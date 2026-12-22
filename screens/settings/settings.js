// @ts-check
// 設定（SPEC §4-1 の7）：記録の置き場の鍵・送信・通知・見た目・部品。説明文は出さない（欄の長押しで1行の説明＝data-tip）。
// 2026-12-01b：音の欄は右上の音の窓が正（ここから外した）・版と新しくなった所は右上のお知らせへ移した。
// 鍵は入れた後は伏せ字だけ出す。値そのものは画面に戻さない（コピーのボタンはクリップボードへ写すだけ・2026-12-22 本人）。
import { icon } from '../../icons/icons.js';
import { esc, partName, partTip } from '../fmt.js';
import { mountNotify, copied } from './notify.js';

let off = () => {};

const FONTS = [['a', 'ゴシック'], ['b', '明朝'], ['c', '丸ゴシック']];
const SIZES = [0.9, 1, 1.1, 1.25];
const ACCENTS = Array.from({ length: 16 }, (_, i) => `c${i + 1}`);

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const s = app.settings;
  el.innerHTML = `
  <div class="set">
    <h1 class="set-title">設定</h1>
    <section class="set-group">
      <div class="set-row" data-tip="記録と直しを GitHub の置き場へ送るための鍵。入れると、ほかの端末と中身がそろう">
        <span class="set-name">${icon('key')}記録の置き場の鍵</span>
      </div>
      <div class="set-row set-key-in">
        <input class="set-token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="鍵">
        <button class="set-btn" data-a="save" aria-label="保存" data-tip="打った鍵を、この端末にだけしまう">${icon('check')}</button>
      </div>
      <div class="set-row set-key-set">
        <span class="set-mask">••••••••••••</span>
        <button class="set-btn" data-a="copy" data-ui="regime/settings/key-copy" aria-label="コピー" data-tip="しまった鍵をクリップボードへ写す">${icon('copy')}</button>
        <button class="set-btn" data-a="clear" aria-label="削除" data-tip="しまった鍵をこの端末から消す">${icon('trash')}</button>
      </div>
      <div class="set-row" data-tip="まだ置き場へ送っていない記録の数。右のボタンで今すぐ送る">
        <span class="set-name">${icon('upload')}未送信</span>
        <b class="set-num" data-v="out"></b>
        <span class="set-st" data-v="st"></span>
        <button class="set-btn" data-a="send" aria-label="送る" data-tip="未送信の記録と直しを今すぐ置き場へ送る">${icon('upload')}</button>
      </div>
    </section>
    <div data-notify></div>
    <section class="set-group">
      <div class="set-row" data-tip="画面の文字の形"><span class="set-name">${icon('text')}文字</span>
        <div class="set-opts">${FONTS.map(([k, n]) => `<button class="set-opt" style="font-family: var(--font-${k})" data-look="font" data-v="${k}" aria-pressed="${(s.font || 'a') === k}">${n}</button>`).join('')}</div></div>
      <div class="set-row" data-tip="画面の文字と部品の大きさ（%）。実行中の画面は変わらない"><span class="set-name">大きさ</span>
        <div class="set-opts">${SIZES.map((z) => `<button class="set-opt" data-look="size" data-v="${z}" aria-pressed="${(s.size || 1) === z}">${Math.round(z * 100)}</button>`).join('')}</div></div>
      <div class="set-row set-col" data-tip="選んだ所・ボタンの目立たせる色。もう一度押すと元の色"><span class="set-name">色</span>
        <div class="set-sw8">${ACCENTS.map((c) => `<button class="set-swc" style="--sw: var(--c-${c})" data-look="accent" data-v="${c}" aria-pressed="${s.accent === c}"></button>`).join('')}</div></div>
      <div class="set-row" data-tip="画面の地の色"><span class="set-name">背景</span>
        <div class="set-opts">${[1, 2, 3, 4].map((n) => `<button class="set-swc set-bg" style="--sw: var(--c-bg-${n})" data-look="bg" data-v="${n}" aria-pressed="${String(s.bg || 1) === String(n)}"></button>`).join('')}</div></div>
      <div class="set-row" data-tipname="背景の模様" data-tip="地の色に重ねる模様"><span class="set-name">${icon('image')}</span>
        <div class="set-opts">${[0, 1, 2, 3].map((n) => `<button class="set-swc set-bgi" style="--sw: ${n ? `var(--bg-${n}), ` : ''}var(--c-bg)" data-look="bgImage" data-v="${n}" aria-pressed="${String(s.bgImage || 0) === String(n)}"></button>`).join('')}</div></div>
    </section>
    <section class="set-group">
      <div class="set-row" data-tipname="予定の読み上げ" data-tip="明日の予告で、Google の予定の名前を iPhone の声で読む"><span class="set-name">${icon('voice')}予定の読み上げ</span>
        <button class="set-sw" data-tts role="switch" aria-checked="${s.tts !== false}" aria-label="予定の読み上げ"><i></i></button></div>
      ${(app.registry || []).map((p) => `
      <div class="set-row" data-tipname="${esc(partName(p.id))}" data-tip="${esc(partTip(p.id))}"><span class="set-name">${icon('link')}${esc(partName(p.id))}</span>
        <button class="set-sw" data-part="${esc(p.id)}" role="switch" aria-checked="${(s.parts || {})[p.id] ?? p.default}" aria-label="${esc(partName(p.id))}" data-tip="${esc(partTip(p.id))}"><i></i></button></div>`).join('')}
      <div class="set-row" data-tip="この端末で直して、まだ置き場へ送っていないルーティン・予定の数">
        <span class="set-name">${icon('folder')}直し</span>
        <b class="set-num" data-v="edits"></b>
        <span class="set-st" data-v="est"></span>
      </div>
    </section>
    <section class="set-group">
      <a class="set-row set-link" href="#/voice"><span class="set-name">${icon('voice')}声の確かめ</span>${icon('arrow')}</a>
    </section>
  </div>`;
  const q = (sel) => /** @type {HTMLElement} */ (el.querySelector(sel));
  const keyBox = q('.set');

  function drawKey() {
    keyBox.dataset.key = app.secret.has() ? '1' : '0';
  }
  function drawOut() {
    q('[data-v="out"]').textContent = String(app.outbox.count());
    const st = app.outbox.last.status;
    const stEl = q('[data-v="st"]');
    stEl.innerHTML = st === 201 || st === 200 ? icon('check') : (st && st !== -1 ? `${icon('alert')}<b>${st}</b>` : '');
    stEl.className = `set-st ${st >= 400 || st === 0 && app.outbox.last.at ? 'is-bad' : ''}`;
  }

  el.querySelectorAll('[data-look]').forEach((b) => b.addEventListener('click', () => {
    const d = /** @type {HTMLElement} */ (b).dataset;
    const k = d.look || '';
    const v = k === 'size' ? Number(d.v) : d.v;
    s[k] = (k === 'bgImage' && v === '0') || (k === 'accent' && s.accent === v) ? undefined : v;
    if (s[k] === undefined) delete s[k];
    app.saveSettings();
    app.applyLook(s);
    el.querySelectorAll(`[data-look="${k}"]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b && s[k] !== undefined)));
  }));
  el.querySelectorAll('[data-part]').forEach((b) => b.addEventListener('click', () => {
    const id = /** @type {HTMLElement} */ (b).dataset.part || '';
    s.parts = { ...(s.parts || {}) };
    s.parts[id] = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(s.parts[id]));
    app.saveSettings();
    app.bus.emit('parts', { id, on: s.parts[id] });
  }));
  q('[data-tts]').addEventListener('click', (ev) => {
    const b = /** @type {HTMLElement} */ (ev.currentTarget);
    s.tts = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(s.tts));
    app.saveSettings();
    app.audio.setTts(s.tts);
  });
  const tok = /** @type {HTMLInputElement} */ (q('.set-token'));
  q('[data-a="save"]').addEventListener('click', () => {
    const v = tok.value.trim();
    tok.value = '';
    if (!v) return;
    app.secret.set(v);
    drawKey();
    app.sendNow();
    app.pubSync.flush();
    app.planSync.flush();
    app.pullPlan();
  });
  q('[data-a="copy"]').addEventListener('click', (e) => copied(/** @type {HTMLElement} */ (e.currentTarget), app.secret.copy()));
  q('[data-a="clear"]').addEventListener('click', () => { app.secret.clear(); drawKey(); });
  q('[data-a="send"]').addEventListener('click', () => { app.sendNow(); app.pubSync.flush(); app.planSync.flush(); });

  function drawEdits() {
    q('[data-v="edits"]').textContent = String(app.pubSync.dirtyCount() + app.planSync.dirtyCount());
    const sts = [app.pubSync.last.status, app.planSync.last.status];
    const bad = sts.find((x) => x >= 400);
    const good = sts.some((x) => x === 200 || x === 201);
    const e = q('[data-v="est"]');
    e.innerHTML = bad ? `${icon('alert')}<b>${bad}</b>` : (good ? icon('check') : '');
    e.className = `set-st ${bad ? 'is-bad' : ''}`;
  }
  const offA = app.bus.on('outbox', drawOut);
  const offB = app.bus.on('sync', drawEdits);
  const offN = mountNotify(q('[data-notify]'), app);
  off = () => { offA(); offB(); offN(); };
  drawKey();
  drawOut();
  drawEdits();
}

export function unmount() { off(); }
