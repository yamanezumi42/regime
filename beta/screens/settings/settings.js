// @ts-check
// 設定（SPEC §4-1 の7・版1は最小）：効果音・読み上げ・音量・記録の置き場の鍵・送信・版。説明文は出さない。
// 鍵は入れた後は伏せ字だけ出す。値そのものは画面に戻さない。
import { icon } from '../../icons/icons.js';
import { esc } from '../fmt.js';

let off = () => {};

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const s = app.settings;
  const sw = (k, label, ic) => `
    <div class="set-row">
      <span class="set-name">${icon(ic)}${label}</span>
      <button class="set-sw" data-sw="${k}" role="switch" aria-checked="${s[k] !== false}" aria-label="${label}"><i></i></button>
    </div>`;
  el.innerHTML = `
  <div class="set">
    <h1 class="set-title">設定</h1>
    <section class="set-group">
      ${sw('sfx', '効果音', 'sound')}
      ${sw('voice', '読み上げ', 'voice')}
      <div class="set-row">
        <span class="set-name">音量</span>
        <input class="set-vol" type="range" min="0" max="100" step="5" value="${Math.round((s.volume ?? 0.9) * 100)}" aria-label="音量">
        <b class="set-num" data-v="vol">${Math.round((s.volume ?? 0.9) * 100)}</b>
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
    <section class="set-group">
      <div class="set-row">
        <span class="set-name">版</span>
        <span class="set-ver">${esc(app.version?.ver || '')}</span>
        ${app.beta ? `<span class="set-beta">${icon('flask')}</span>` : ''}
      </div>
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

  el.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
    const k = /** @type {HTMLElement} */ (b).dataset.sw || '';
    s[k] = s[k] === false;
    b.setAttribute('aria-checked', String(s[k]));
    app.saveSettings();
  }));
  const vol = /** @type {HTMLInputElement} */ (q('.set-vol'));
  vol.addEventListener('input', () => {
    s.volume = Number(vol.value) / 100;
    q('[data-v="vol"]').textContent = vol.value;
    app.audio.setVolume(s.volume);
  });
  vol.addEventListener('change', () => app.saveSettings());

  const tok = /** @type {HTMLInputElement} */ (q('.set-token'));
  q('[data-a="save"]').addEventListener('click', () => {
    const v = tok.value.trim();
    tok.value = '';
    if (!v) return;
    app.secret.set(v);
    drawKey();
    app.sendNow();
  });
  q('[data-a="clear"]').addEventListener('click', () => { app.secret.clear(); drawKey(); });
  q('[data-a="send"]').addEventListener('click', () => app.sendNow());

  off = app.bus.on('outbox', drawOut);
  drawKey();
  drawOut();
}

export function unmount() { off(); }
