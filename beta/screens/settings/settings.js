// @ts-check
// 設定（SPEC §4-1 の7・版1は最小）：効果音・読み上げ・音量・記録の置き場の鍵・送信・版。説明文は出さない。
// 鍵は入れた後は伏せ字だけ出す。値そのものは画面に戻さない。
import { icon } from '../../icons/icons.js';
import { esc, partName } from '../fmt.js';
import { mountNotify } from './notify.js';

let off = () => {};

const FONTS = [['a', 'ゴシック'], ['b', '明朝'], ['c', '丸ゴシック']];
const SIZES = [0.9, 1, 1.1, 1.25];
const ACCENTS = Array.from({ length: 16 }, (_, i) => `c${i + 1}`);

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const s = app.settings;
  const snd = app.sound.get();
  const vol0 = Math.round(snd.volume * 100);
  const sw = (k, label, ic) => `
    <div class="set-row">
      <span class="set-name">${icon(ic)}${label}</span>
      <button class="set-sw" data-sw="${k}" role="switch" aria-checked="${snd[k]}" aria-label="${label}"><i></i></button>
    </div>`;
  const v = app.version || {};
  el.innerHTML = `
  <div class="set">
    <h1 class="set-title">設定</h1>
    <section class="set-group">
      ${sw('mute', 'ミュート', 'sound')}
      ${sw('sfx', '効果音', 'sound')}
      ${sw('voice', '読み上げ', 'voice')}
      <div class="set-row">
        <span class="set-name">音量</span>
        <input class="set-vol" type="range" min="0" max="${Math.round(app.audio.MAX_VOLUME * 100)}" step="5" value="${vol0}" aria-label="音量">
        <b class="set-num" data-v="vol">${vol0}</b>
      </div>
    </section>
    <section class="set-group">
      <div class="set-row">
        <span class="set-name">${icon('key')}記録の置き場の鍵</span>
      </div>
      <div class="set-row set-key-in">
        <input class="set-token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="鍵">
        <button class="set-btn" data-a="save" aria-label="保存">${icon('check')}</button>
      </div>
      <div class="set-row set-key-set">
        <span class="set-mask">••••••••••••</span>
        <button class="set-btn" data-a="clear" aria-label="消す">${icon('trash')}</button>
      </div>
      <div class="set-row">
        <span class="set-name">${icon('upload')}未送信</span>
        <b class="set-num" data-v="out"></b>
        <span class="set-st" data-v="st"></span>
        <button class="set-btn" data-a="send" aria-label="送る">${icon('upload')}</button>
      </div>
    </section>
    <div data-notify></div>
    <section class="set-group">
      <div class="set-row"><span class="set-name">${icon('text')}文字</span>
        <div class="set-opts">${FONTS.map(([k, n]) => `<button class="set-opt" style="font-family: var(--font-${k})" data-look="font" data-v="${k}" aria-pressed="${(s.font || 'a') === k}">${n}</button>`).join('')}</div></div>
      <div class="set-row"><span class="set-name">大きさ</span>
        <div class="set-opts">${SIZES.map((z) => `<button class="set-opt" data-look="size" data-v="${z}" aria-pressed="${(s.size || 1) === z}">${Math.round(z * 100)}</button>`).join('')}</div></div>
      <div class="set-row set-col"><span class="set-name">色</span>
        <div class="set-sw8">${ACCENTS.map((c) => `<button class="set-swc" style="--sw: var(--c-${c})" data-look="accent" data-v="${c}" aria-label="${c}" aria-pressed="${s.accent === c}"></button>`).join('')}</div></div>
      <div class="set-row"><span class="set-name">背景</span>
        <div class="set-opts">${[1, 2, 3, 4].map((n) => `<button class="set-swc set-bg" style="--sw: var(--c-bg-${n})" data-look="bg" data-v="${n}" aria-label="${n}" aria-pressed="${String(s.bg || 1) === String(n)}"></button>`).join('')}</div></div>
      <div class="set-row"><span class="set-name">${icon('image')}</span>
        <div class="set-opts">${[0, 1, 2, 3].map((n) => `<button class="set-swc set-bgi" style="--sw: ${n ? `var(--bg-${n}), ` : ''}var(--c-bg)" data-look="bgImage" data-v="${n}" aria-label="${n}" aria-pressed="${String(s.bgImage || 0) === String(n)}"></button>`).join('')}</div></div>
    </section>
    <section class="set-group">
      ${(app.registry || []).map((p) => `
      <div class="set-row"><span class="set-name">${icon('link')}${esc(partName(p.id))}</span>
        <button class="set-sw" data-part="${esc(p.id)}" role="switch" aria-checked="${(s.parts || {})[p.id] ?? p.default}" aria-label="${esc(p.id)}"><i></i></button></div>`).join('')}
      <div class="set-row">
        <span class="set-name">${icon('folder')}直し</span>
        <b class="set-num" data-v="edits"></b>
        <span class="set-st" data-v="est"></span>
      </div>
    </section>
    <section class="set-group">
      <div class="set-row">
        <span class="set-name">版</span>
        <span class="set-ver" data-v="ver-at">${esc(v.label || '')}</span>
        <span class="set-ver">${esc(v.ver || '')}</span>
        ${app.beta ? `<span class="set-beta" aria-label="試し版">${icon('flask')}</span>` : ''}
      </div>
      ${(v.news || []).length ? `<ul class="set-news">${v.news.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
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
  // 音の値は右上の音のボタンと同じ窓口（app.sound）。向こうで変えた時も書き直す
  el.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
    const k = /** @type {HTMLElement} */ (b).dataset.sw || '';
    app.sound.set(k, !app.sound.get()[k]);
  }));
  const vol = /** @type {HTMLInputElement} */ (q('.set-vol'));
  vol.addEventListener('input', () => app.sound.set('volume', Number(vol.value) / 100));
  const drawSound = () => {
    const x = app.sound.get();
    el.querySelectorAll('[data-sw]').forEach((b) => b.setAttribute('aria-checked', String(x[/** @type {HTMLElement} */ (b).dataset.sw || ''])));
    const n = String(Math.round(x.volume * 100));
    if (vol.value !== n) vol.value = n;
    q('[data-v="vol"]').textContent = n;
  };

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
  const offS = app.bus.on('sound', drawSound);
  off = () => { offA(); offB(); offN(); offS(); };
  drawKey();
  drawOut();
  drawEdits();
}

export function unmount() { off(); }
