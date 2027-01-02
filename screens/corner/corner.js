// @ts-check
// 右上のボタン（2026-12-01 本人）：お知らせ（版と新しくなった所）・音のボタン（押す＝消音の入切・長押し＝効果音・読み上げ・音量）。
// 2026-12-22：共通のヘッダー（screens/header/）の右に並べる。音が一番右・お知らせはその左。「？」（画面ごとの説明）は外した（本人「ハテナはいらない」）。
// 2027-01-01：本人が使う画面では設定の札（screens/settings/）から開く。ここのボタンは隠れた画面（声の確かめなど）に残る。窓は下から出る板（ui/sheet.js）。
import { icon } from '../../icons/icons.js';
import { tile, mark } from '../../ui/kit.js';
import { openSheet, closeSheets } from '../../ui/sheet.js';
import { slideHtml, wireSlide } from '../../ui/slide.js';
import { hop } from '../../ui/move.js';
import { loadNews, historyHtml, watchPop } from './news.js';

const LONG_MS = 450;
const SPK_ON = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9h3.5L12 4.8v14.4L7.5 15H4z"/><path d="M15 8.3a5 5 0 0 1 0 7.4l-1.2-1.3a3.3 3.3 0 0 0 0-4.8zM17.6 5.5a9 9 0 0 1 0 13l-1.2-1.3a7.2 7.2 0 0 0 0-10.4z"/></svg>';
const SPK_OFF = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9h3.5L12 4.8v14.4L7.5 15H4z"/><path d="m15.2 9.1 1.3-1.3 2.2 2.2 2.2-2.2 1.3 1.3-2.2 2.2 2.2 2.2-1.3 1.3-2.2-2.2-2.2 2.2-1.3-1.3 2.2-2.2z"/></svg>';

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

/** @param {HTMLElement} el 右上のボタンを入れる所（ヘッダーの右） @param {any} app */
export function mountCorner(el, app) {
  el.innerHTML = `
    <button class="cn-btn cn-news" data-ui="regime/corner/news" aria-label="お知らせ" data-tip="更新内容">${icon('news')}</button>
    <button class="cn-btn cn-spk" data-ui="regime/corner/sound" data-notip="1" aria-label="音"></button>`;
  const news = /** @type {HTMLElement} */ (el.querySelector('.cn-news'));
  const ver = app.version || {};
  app.newsIsNew = () => !!ver.ver && (ver.news || []).length > 0 && app.settings.newsSeen !== ver.ver;
  const drawNews = () => news.classList.toggle('is-new', app.newsIsNew());
  drawNews();
  app.bus.on('news.seen', drawNews);
  watchPop(app);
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

  const sheet = (cls, label, html) => { closeSheets(); return openSheet(html, { cls, label }).el; };

  /** 音の窓：札＝音・効果音・読み上げ・予定の読み上げ（明日の予告で Google の予定を iPhone の声で読む）と、音量 */
  function openPanel() {
    const MAX = app.audio.MAX_VOLUME;
    const v = app.sound.get();
    const tts = () => app.settings.tts !== false;
    const list = [['mute', 'oto', '音', 'r4', !v.mute], ['sfx', 'ongaku', '効果音', 'r2', v.sfx], ['voice', 'yomiage', '読み上げ', 'r3', v.voice], ['tts', 'ashita', '予定', 'r6', tts()]];
    const el = sheet('cn-snd', '音', `<div class="k-tiles cn-tiles">${list.map(([k, pic, name, color, on]) => tile(/** @type {string} */ (pic), name, { color: /** @type {string} */ (color), dim: !on, attrs: `data-snd="${k}" role="switch" aria-checked="${on}" aria-label="${k === 'tts' ? '予定の読み上げ' : name}"` })).join('')}</div>
      <div class="cn-volrow"><i>${mark('oto')}</i>${slideHtml('data-vol', '音量')}<b class="cn-num"></b></div>`);
    el.querySelectorAll('[data-snd]').forEach((b) => b.addEventListener('click', () => {
      const k = /** @type {HTMLElement} */ (b).dataset.snd || '';
      const on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('is-dim', !on);
      hop(b.querySelector('.k-tile-t'), 0, 1.1);
      if (k === 'tts') { app.settings.tts = on; app.saveSettings(); app.audio.setTts(on); } else app.sound.set(k, k === 'mute' ? !on : on);
    }));
    const num = /** @type {HTMLElement} */ (el.querySelector('.cn-num'));
    const show = (x) => { num.textContent = String(Math.round(x * 100)); };
    const snap = (x) => Math.round(x * MAX * 20) / 20; // 5きざみ
    wireSlide(/** @type {HTMLElement} */ (el.querySelector('[data-vol]')), v.volume / MAX, (x) => { show(snap(x)); app.sound.set('volume', snap(x)); });
    show(v.volume);
  }

  app.openNews = openNews; // 設定の画面からも開ける
  app.openSound = openPanel;

  /** お知らせ：一番上に今の版の日時、その下に今までの更新の履歴（2026-12-01 10:34 本人） */
  function openNews() {
    loadNews(app).then((doc) => {
      sheet('cn-news-sheet', 'お知らせ', historyHtml(app, doc));
      afterNews();
    });
  }

  function afterNews() {
    if (ver.ver && app.settings.newsSeen !== ver.ver) { app.settings.newsSeen = ver.ver; app.saveSettings(); app.bus.emit('news.seen', ver.ver); }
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
      sheet('cn-safe-sheet', '画面情報', '<div class="cn-safe-box"></div>');
      m.drawSafe(/** @type {HTMLElement} */ (document.querySelector('.cn-safe-box')), rows);
    }).catch(() => {});
  }
}

export { closeSheets as closeAll };
