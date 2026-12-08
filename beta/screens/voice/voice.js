// @ts-check
// 声の確かめ（2026-12-08・#/voice。タブには出さない）：聞き取り → 読み上げ → 効果音。
// 外の音楽（YouTube Music）を鳴らしたまま試し、各操作の成否を画面と端末（store 'voicecheck'）に残す。
import { micSupported, listen } from '../../ports/mic.js';
import { esc } from '../fmt.js';

const KEEP = 40;
let alive = false;
/** @type {HTMLElement | null} */
let root = null;
/** @type {{ stop: () => void } | null} */
let hearing = null;

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  alive = true;
  root = el;
  const audio = app.audio;
  const log = () => /** @type {any[]} */ (app.store.get('voicecheck') || []);
  let text = '';
  let on = false;
  let names = audio.voiceNames();
  let vi = 0;
  const st = { mic: micSupported() ? 'ok' : 'no-api', err: '', tts: '', ttsMs: '', sfx: '' };

  function put(k, v) {
    const s = audio.state();
    const l = log();
    l.push({ t: Date.now(), k, v: String(v), ctx: s.ctx, ses: s.session });
    while (l.length > KEEP) l.shift();
    app.store.set('voicecheck', l);
  }

  const hm = (ms) => { const d = new Date(ms); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };

  function draw() {
    if (!alive) return;
    const s = audio.state();
    const voice = names[vi] || '';
    el.innerHTML = `
    <div class="vc">
      <button class="vc-hear ${on ? 'is-on' : ''}" data-a="hear">${on ? '止める' : '聞く'}</button>
      <p class="vc-text" data-v="text">${esc(text)}</p>
      <div class="vc-row">
        <button class="vc-btn" data-a="read">読む</button>
        <button class="vc-btn" data-a="sfx">音</button>
        <button class="vc-btn" data-a="next">声 ${names.length ? `${vi + 1}/${names.length}` : '0'}</button>
      </div>
      <dl class="vc-st">
        <dt>声</dt><dd data-v="voice">${esc(voice || '-')}</dd>
        <dt>聞</dt><dd data-v="mic">${esc(st.mic)}${st.err ? ` ${esc(st.err)}` : ''}</dd>
        <dt>読</dt><dd data-v="tts">${esc(s.tts ? st.tts || '-' : 'no-tts')}${st.ttsMs ? ` ${esc(st.ttsMs)}` : ''}</dd>
        <dt>音</dt><dd data-v="sfx">${esc(st.sfx || '-')}</dd>
        <dt>ctx</dt><dd data-v="ctx">${esc(s.ctx)}</dd>
        <dt>ses</dt><dd data-v="ses">${esc(s.session)}</dd>
        <dt>版</dt><dd>${esc(app.version?.label || '')}</dd>
      </dl>
      <ol class="vc-log">${log().slice(-12).reverse().map((x) => `<li><b>${hm(x.t)}</b> ${esc(x.k)} ${esc(x.v)} <i>${esc(x.ctx)}/${esc(x.ses)}</i></li>`).join('')}</ol>
    </div>`;
  }

  function hear() {
    if (on) { hearing?.stop(); return; }
    on = true;
    st.err = '';
    text = '';
    const t0 = performance.now();
    put('mic', 'tap');
    draw();
    hearing = listen({
      start: () => { put('mic', 'start'); },
      text: (t, fin) => { text = t; if (fin) put('mic', `final ${[...t].length}`); paintText(); },
      error: (name) => { st.err = name; put('mic', `error ${name}`); },
      end: () => {
        on = false;
        hearing = null;
        st.mic = micSupported() ? 'ok' : 'no-api';
        const s = audio.state();
        put('mic', `end ${Math.round(performance.now() - t0)}ms ses=${s.session}`);
        audio.reAmbient(); // 聞き取りで種類が変わっていたら戻す（変わったかは上の ses= に残る）
        draw();
      },
    });
  }

  function paintText() {
    const p = el.querySelector('[data-v="text"]');
    if (p) p.textContent = text;
  }

  function read() {
    audio.unlock();
    const words = text || 'こんにちは。今日もよろしくね。';
    const t0 = performance.now();
    const voice = names[vi] || '';
    st.tts = 'wait';
    st.ttsMs = '';
    put('tts', `tap ${voice}`);
    draw();
    audio.say(words, {
      start: () => { st.tts = 'start'; st.ttsMs = `${Math.round(performance.now() - t0)}ms`; put('tts', `start ${st.ttsMs}`); draw(); },
      end: () => { st.tts = 'end'; st.ttsMs = `${Math.round(performance.now() - t0)}ms`; put('tts', `end ${st.ttsMs}`); draw(); },
      error: (name) => { st.tts = `error ${name}`; put('tts', `error ${name}`); draw(); },
    }, voice);
  }

  function sfx() {
    audio.beep();
    st.sfx = audio.state().ctx;
    put('sfx', st.sfx);
    draw();
  }

  function next() {
    names = audio.voiceNames();
    vi = names.length ? (vi + 1) % names.length : 0;
    put('voice', names[vi] || '-');
    draw();
  }

  el.onclick = (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest?.('[data-a]');
    const a = b?.getAttribute('data-a');
    if (a === 'hear') hear();
    else if (a === 'read') read();
    else if (a === 'sfx') sfx();
    else if (a === 'next') next();
  };
  // 声の一覧は後から届く端末がある
  try {
    voicesLater(() => { if (!alive) return; names = audio.voiceNames(); draw(); });
  } catch { /* 無い端末 */ }
  put('open', `mic=${st.mic} voices=${names.length}`);
  draw();
}

/** 声の一覧が後から届いた時に1回呼ぶ（audio.js の外では読み上げを鳴らさない。一覧を待つだけ） */
function voicesLater(fn) {
  setTimeout(fn, 600);
  setTimeout(fn, 2000);
}

export function unmount() {
  alive = false;
  if (root) root.onclick = null;
  root = null;
  hearing?.stop();
  hearing = null;
}
