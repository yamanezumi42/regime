// @ts-check
// 声の確かめ（2026-12-08・#/voice。タブには出さない・設定の一番下から開き、左上の矢印で設定へ戻る）：聞き取り → 読み上げ → 効果音。
// 聞き方の形（切り分け・2026-12-08）：1 そのまま／2 start 直前に audioSession=auto／3 play-and-record／4 先に getUserMedia で許可を取ってから start。
// 外の音楽（YouTube Music）を鳴らしたまま試し、各操作の成否を画面と端末（store 'voicecheck'）に残す。
import { micSupported, listen, permit } from '../../ports/mic.js';
import { icon } from '../../icons/icons.js';
import { esc } from '../fmt.js';

const KEEP = 40;
const MODES = 4;
/** 形の番号 → start の直前にする audioSession の種類（無い＝変えない） */
const SES = { 2: 'auto', 3: 'play-and-record' };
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
  let mode = 1;
  const st = { mic: micSupported() ? 'ok' : 'no-api', err: '', tts: '', ttsMs: '', sfx: '', hm: '' };
  /** ひまり（VOICEVOX の声を効果音と同じ道で鳴らす・2026-12-08）：data/himari/index.json の文を押すたびに1つずつ */
  let hima = /** @type {string[]} */ ([]);
  let himaFiles = /** @type {Record<string, string>} */ ({});
  let hi = 0;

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
      <a class="vc-back" href="#/settings" aria-label="設定へ戻る">${icon('back')}</a>
      <div class="vc-top">
        <button class="vc-hear ${on ? 'is-on' : ''}" data-a="hear">${on ? '止める' : '聞く'}</button>
        <button class="vc-btn vc-mode" data-a="mode">形 ${mode}/${MODES}</button>
      </div>
      <p class="vc-text" data-v="text">${esc(text)}</p>
      <div class="vc-row">
        <button class="vc-btn" data-a="read">読む</button>
        <button class="vc-btn" data-a="sfx">音</button>
        <button class="vc-btn" data-a="himari">ひまり</button>
        <button class="vc-btn" data-a="next">声 ${names.length ? `${vi + 1}/${names.length}` : '0'}</button>
      </div>
      <dl class="vc-st">
        <dt>声</dt><dd data-v="voice">${esc(voice || '-')}</dd>
        <dt>聞</dt><dd data-v="mic">${esc(st.mic)}${st.err ? ` ${esc(st.err)}` : ''}</dd>
        <dt>読</dt><dd data-v="tts">${esc(s.tts ? st.tts || '-' : 'no-tts')}${st.ttsMs ? ` ${esc(st.ttsMs)}` : ''}</dd>
        <dt>ひ</dt><dd data-v="himari">${esc(st.hm || '-')}</dd>
        <dt>音</dt><dd data-v="sfx">${esc(st.sfx || '-')}</dd>
        <dt>ctx</dt><dd data-v="ctx">${esc(s.ctx)}</dd>
        <dt>ses</dt><dd data-v="ses">${esc(s.session)}</dd>
        <dt>版</dt><dd>${esc(app.version?.label || '')}</dd>
      </dl>
      <ol class="vc-log">${log().slice(-12).reverse().map((x) => `<li><b>${hm(x.t)}</b> ${esc(x.k)} ${esc(x.v)} <i>${esc(x.ctx)}/${esc(x.ses)}</i></li>`).join('')}</ol>
      <p class="vc-credit">VOICEVOX:冥鳴ひまり</p>
    </div>`;
  }

  function hear() {
    if (on) { hearing?.stop(); return; }
    on = true;
    st.err = '';
    text = '';
    const m = mode;
    const tr = { m, gum: '', before: '', set: '', after: '', err: '', start: false, ctx: '' };
    put('mic', `tap 形${m}`);
    draw();
    if (m === 4) {
      // 許可を取ってから start（await の後になる＝タップの処理の外で start する）
      permit().then((p) => {
        tr.gum = p.ok ? 'ok' : p.err;
        put('gum', `${tr.gum} await後にstart`);
        if (alive) go(tr);
        else on = false;
      });
    } else go(tr);
  }

  /** 聞き取りを始める（形 1〜3 はタップの処理の中で同期的にここまで来る） */
  function go(tr) {
    const t0 = performance.now();
    hearing = listen({
      session: SES[tr.m],
      begin: (x) => { tr.before = x.before; tr.set = x.set; tr.after = x.after; tr.ctx = audio.state().ctx; },
      start: () => { tr.start = true; put('mic', 'start'); },
      text: (t, fin) => { text = t; if (fin) put('mic', `final ${[...t].length}`); paintText(); },
      error: (name) => { st.err = name; tr.err = name; put('mic', `error ${name}`); },
      end: (how) => {
        on = false;
        hearing = null;
        st.mic = micSupported() ? 'ok' : 'no-api';
        const endSes = audio.state().session;
        const ctxEnd = audio.state().ctx;
        audio.reAmbient(); // 終わったら ambient に戻す
        put('try', `形${tr.m}${tr.m === 4 ? ` gum=${tr.gum} await後` : ''} 前=${tr.before || '-'} 設定=${tr.set || '-'} start後=${tr.after || '-'} 終わり=${endSes} 戻し=${audio.state().session}`
          + ` err=${tr.err || '-'} onstart=${tr.start ? 'y' : 'n'} onend=${how === 'onend' ? 'y' : `n(${how})`} ${Math.round(performance.now() - t0)}ms`
          + ` ctx=${tr.ctx || '-'}→${ctxEnd}`);
        draw();
      },
    });
  }

  function cycle() {
    if (on) return;
    mode = (mode % MODES) + 1;
    draw();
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

  function himari() {
    if (!hima.length) { st.hm = 'no-data'; put('himari', 'no-data'); draw(); return; }
    const n = hi % hima.length;
    hi = n + 1;
    const f = himaFiles[hima[n]];
    const t0 = performance.now();
    st.hm = `${n + 1} wait`;
    put('himari', `${n + 1} tap`);
    audio.playFile(`himari:${f}`, `data/himari/${f}`, {
      start: (sec) => { st.hm = `${n + 1} start ${Math.round(performance.now() - t0)}ms ${sec.toFixed(2)}s`; put('himari', `${n + 1} start ${sec.toFixed(2)}s`); draw(); },
      end: () => { st.hm = `${n + 1} end ${Math.round(performance.now() - t0)}ms`; put('himari', `${n + 1} end`); draw(); },
      error: (why) => { st.hm = `${n + 1} error ${why}`; put('himari', `${n + 1} error ${why}`); draw(); },
    });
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
    else if (a === 'himari') himari();
    else if (a === 'next') next();
    else if (a === 'mode') cycle();
  };
  // 声の一覧は後から届く端末がある
  try {
    voicesLater(() => { if (!alive) return; names = audio.voiceNames(); draw(); });
  } catch { /* 無い端末 */ }
  // ひまりの文の一覧を読み、音声の通信だけ先に済ませる（AudioBuffer にするのは押した時）
  fetch('data/himari/index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((x) => {
    if (!x || !alive) return;
    hima = x.texts || [];
    himaFiles = x.files || {};
    audio.prefetch(Object.fromEntries(hima.map((t) => [`himari:${himaFiles[t]}`, `data/himari/${himaFiles[t]}`])));
  }).catch(() => {});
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
