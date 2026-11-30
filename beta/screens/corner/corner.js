// @ts-check
// 右上の角（2026-12-01 本人）：どの画面にも出す。音のボタン（押す＝消音の入切・長押し＝効果音・読み上げ・音量）・お知らせ（版と新しくなった所）・「？」（今の画面の短い説明）・直す（直しモード）。
// 2026-12-01b：角は #app の中の一番上に置き、中身と一緒に流れる（ずっと残らない）。
// 形と動きは蟲かご迷宮の音のボタンにならう（読んだだけ）。設定の画面と同じ値（settings の mute・sfx・voice・volume）を使う。
import { icon } from '../../icons/icons.js';
import { helpHtml } from './help.js';

const LONG_MS = 450;
const SPK_ON = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9h3.5L12 4.8v14.4L7.5 15H4z"/><path d="M15 8.3a5 5 0 0 1 0 7.4l-1.2-1.3a3.3 3.3 0 0 0 0-4.8zM17.6 5.5a9 9 0 0 1 0 13l-1.2-1.3a7.2 7.2 0 0 0 0-10.4z"/></svg>';
const SPK_OFF = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9h3.5L12 4.8v14.4L7.5 15H4z"/><path d="m15.2 9.1 1.3-1.3 2.2 2.2 2.2-2.2 1.3 1.3-2.2 2.2 2.2 2.2-1.3 1.3-2.2-2.2-2.2 2.2-1.3-1.3 2.2-2.2z"/></svg>';
const NEWS = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.5 9h4L16 4.5v15L6.5 15H6l1.2 4.5H5.1L3.9 15H2.5z"/><path d="M18 11h3.5v2H18zM17.4 7l2.9-1.7 1 1.7-2.9 1.7zM17.4 17l1-1.7 2.9 1.7-1 1.7z"/></svg>';
const HELP = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 1.9a7.6 7.6 0 1 1 0 15.2 7.6 7.6 0 0 1 0-15.2z" fill-rule="evenodd"/><path d="M12 6.4c-2 0-3.5 1.3-3.6 3.2h1.9c.1-.9.8-1.5 1.7-1.5s1.6.6 1.6 1.4c0 .7-.4 1.1-1.2 1.6-1 .6-1.4 1.3-1.4 2.4v.4h1.9v-.3c0-.7.3-1 1.1-1.5 1-.6 1.6-1.4 1.6-2.6 0-1.8-1.5-3.1-3.6-3.1z"/><circle cx="12" cy="17" r="1.2"/></svg>';

/** 音の値の窓口。設定の画面もこれを使う（値は app.settings に1つだけ） */
export function makeSound(app) {
  const s = app.settings;
  return {
    get: () => ({ mute: s.mute === true, sfx: s.sfx !== false, voice: s.voice !== false, volume: s.volume ?? app.audio.DEFAULT_VOLUME }),
    set(k, v) {
      if (k === 'volume') { s.volume = v; app.audio.setVolume(v); } else s[k] = !!v;
      if (k === 'mute') app.audio.setMute(!!v);
      app.saveSettings();
      app.bus.emit('sound', { k, v });
    },
  };
}

/** @param {HTMLElement} el 右上の角 @param {any} app */
export function mountCorner(el, app) {
  el.innerHTML = `
    <button class="cn-btn cn-spk" data-ui="regime/corner/sound" data-notip="1" aria-label="音"></button>
    <button class="cn-btn cn-news" data-ui="regime/corner/news" aria-label="お知らせ" data-tip="この版の日時と、新しくなった所">${NEWS}</button>
    <button class="cn-btn cn-help" data-ui="regime/corner/help" aria-label="説明" data-tip="今の画面の使い方">${HELP}</button>
    <button class="cn-btn cn-tweak" data-ui="regime/corner/tweak" aria-label="直す" data-tip="直したい所を指で示して、Claude へ送る">${icon('pencil')}</button>`;
  const news = /** @type {HTMLElement} */ (el.querySelector('.cn-news'));
  const ver = app.version || {};
  const drawNews = () => news.classList.toggle('is-new', !!ver.ver && (ver.news || []).length > 0 && app.settings.newsSeen !== ver.ver);
  drawNews();
  news.addEventListener('click', (e) => { e.stopPropagation(); openNews(); });
  const spk = /** @type {HTMLElement} */ (el.querySelector('.cn-spk'));
  const drawSpk = () => {
    const m = app.sound.get().mute;
    spk.innerHTML = m ? SPK_OFF : SPK_ON;
    spk.classList.toggle('is-off', m);
    spk.setAttribute('aria-pressed', String(m));
  };
  drawSpk();
  app.bus.on('sound', drawSpk);

  // 短く押す＝消音の入切・長押し＝音の窓
  let t = 0;
  let long = false;
  spk.addEventListener('pointerdown', () => { long = false; clearTimeout(t); t = window.setTimeout(() => { long = true; openPanel(); }, LONG_MS); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => spk.addEventListener(n, () => clearTimeout(t)));
  spk.addEventListener('contextmenu', (e) => e.preventDefault());
  spk.addEventListener('click', (e) => {
    e.stopPropagation();
    if (long) { long = false; return; }
    app.audio.unlock();
    app.sound.set('mute', !app.sound.get().mute);
  });
  /** @type {HTMLElement} */ (el.querySelector('.cn-help')).addEventListener('click', (e) => { e.stopPropagation(); openHelp(); });
  // 直しモード（SPEC_直しモード §1-1）：押した時に初めて読む。設定の部品「直しモード」が切なら出さない
  const tw = /** @type {HTMLElement} */ (el.querySelector('.cn-tweak'));
  const drawTw = () => { tw.hidden = (app.settings.parts || {}).tweak === false; };
  drawTw();
  app.bus.on('parts', (p) => { if (p && p.id === 'tweak') drawTw(); });
  tw.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAll();
    import('../../tweak/tweak.js').then((m) => m.enter(app)).catch((err) => console.error(err));
  });

  function sheet(cls, html) {
    closeAll();
    const ov = document.createElement('div');
    ov.className = `cn-ov ${cls}`;
    ov.innerHTML = `<div class="cn-box" role="dialog">${html}</div>`;
    // 長押しで開いた直後の、指を離した分では閉じない
    const born = Date.now();
    ov.addEventListener('click', (e) => {
      const tg = /** @type {HTMLElement} */ (e.target);
      if (tg.closest('[data-close]') || (tg === ov && Date.now() - born > 400)) ov.remove();
    });
    document.body.appendChild(ov);
    return ov;
  }

  function openPanel() {
    const v = app.sound.get();
    const max = Math.round(app.audio.MAX_VOLUME * 100);
    const sw = (k, label, ic, on) => `<div class="cn-row"><span class="cn-name">${icon(ic)}${label}</span>
      <button class="set-sw" data-snd="${k}" role="switch" aria-checked="${on}" aria-label="${label}"><i></i></button></div>`;
    const ov = sheet('cn-snd', `
      <div class="cn-head"><b>音</b><button class="cn-x" data-close="1" aria-label="閉じる">${icon('close')}</button></div>
      ${sw('mute', 'ミュート', 'sound', v.mute)}
      ${sw('sfx', '効果音', 'sound', v.sfx)}
      ${sw('voice', '読み上げ', 'voice', v.voice)}
      <div class="cn-row"><span class="cn-name">音量</span>
        <input class="set-vol cn-vol" type="range" min="0" max="${max}" step="5" value="${Math.round(v.volume * 100)}" aria-label="音量">
        <b class="set-num">${Math.round(v.volume * 100)}</b></div>`);
    ov.querySelectorAll('[data-snd]').forEach((b) => b.addEventListener('click', () => {
      const k = /** @type {HTMLElement} */ (b).dataset.snd || '';
      const on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', String(on));
      app.sound.set(k, on);
    }));
    const vol = /** @type {HTMLInputElement} */ (ov.querySelector('.cn-vol'));
    vol.addEventListener('input', () => {
      /** @type {HTMLElement} */ (ov.querySelector('.set-num')).textContent = vol.value;
      app.sound.set('volume', Number(vol.value) / 100);
    });
  }

  function openHelp() {
    const h = helpHtml(document.getElementById('app')?.dataset.screen || 'home');
    sheet('cn-help-sheet', `
      <div class="cn-head"><b>${h.title}</b><button class="cn-x" data-close="1" aria-label="閉じる">${icon('close')}</button></div>
      <div class="cn-text">${h.html}</div>`);
  }

  /** お知らせ：版の日時と新しくなった所（2026-12-01b 本人：設定の一番下から右上へ） */
  function openNews() {
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    sheet('cn-news-sheet', `
      <div class="cn-head"><b>お知らせ</b><button class="cn-x" data-close="1" aria-label="閉じる">${icon('close')}</button></div>
      <div class="cn-ver">${app.beta ? icon('flask') : ''}<span data-v="ver-at">${esc(ver.label || '')}</span><span>${esc(ver.ver || '')}</span></div>
      ${(ver.news || []).length ? `<ul class="cn-news-list">${ver.news.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`);
    if (ver.ver && app.settings.newsSeen !== ver.ver) { app.settings.newsSeen = ver.ver; app.saveSettings(); drawNews(); }
    // 版の行を長押し＝画面の寸法の表（2026-12-01d：実機の窓の高さ・safe-area を数字で読む）
    const vr = /** @type {HTMLElement} */ (document.querySelector('.cn-news-sheet .cn-ver'));
    let lt = 0;
    vr.addEventListener('pointerdown', () => { clearTimeout(lt); lt = window.setTimeout(() => openSafe(), LONG_MS); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => vr.addEventListener(n, () => clearTimeout(lt)));
    vr.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function openSafe() {
    const label = [...document.querySelectorAll('.cn-news-sheet .cn-ver span')].map((n) => n.textContent).join(' ');
    import('./safe.js').then((m) => {
      const rows = m.measure(label);
      closeAll();
      sheet('cn-safe-sheet', `
      <div class="cn-head"><b>画面の寸法</b><button class="cn-x" data-close="1" aria-label="閉じる">${icon('close')}</button></div>
      <div class="cn-safe-box"></div>`);
      m.drawSafe(/** @type {HTMLElement} */ (document.querySelector('.cn-safe-box')), rows);
    }).catch(() => {});
  }
}

export function closeAll() { document.querySelectorAll('.cn-ov').forEach((n) => n.remove()); }
