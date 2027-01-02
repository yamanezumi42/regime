// @ts-check
// 設定（2027-01-01 の見た目・見本の 10_設定）：絵の札（押すと入/切・切は影）・字の大きさ・「つなぐ」（link.js＝鍵・合言葉・未送信・通知の試し・取り直す）。
// 音の札＝押すと音の入/切・長押しで音の窓（効果音・音量など・corner.js）。通知の札＝合言葉がまだなら「つなぐ」を開く。
// 鍵の値は画面に戻さない（link.js・notify.js）。
import { tile, seal, mark, disc, dots } from '../../ui/kit.js';
import { slideHtml, wireSlide } from '../../ui/slide.js';
import { hop, nope, grow } from '../../ui/move.js';
import { pushSwitch } from './notify.js';
import { openLink, needsLook } from './link.js';

const SIZES = [0.9, 1, 1.1, 1.25];
const LONG_MS = 450;
let off = () => {};

/** 札：[id, 絵, 名前, 台の色, 入っているか]。お知らせだけは入/切ではない */
function tilesOf(app) {
  const s = app.settings;
  const v = app.sound.get();
  return [
    ['sound', 'oto', '音', 'r4', !v.mute],
    ['voice', 'yomiage', '読み上げ', 'r3', v.voice],
    ['push', 'tsuuchi', '通知', 'r5', s.push === true],
    ...(app.flags.ryuz === false ? [] : [['ryuz', 'img/ryuz/common_a.webp', 'リュズ', 'r7', s.ryuz !== false]]),
    ...(app.flags.rest === false ? [] : [['rest', 'kyukei', '休憩', 'r2', s.rest !== false]]),
  ];
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const s = app.settings;
  el.innerHTML = `
  <div class="st">
    <div class="k-tiles">${tilesOf(app).map(([id, pic, name, color, on]) => tile(pic, name, { color, dim: !on, attrs: `data-set="${id}" data-ui="regime/settings/${id}" role="switch" aria-checked="${!!on}" aria-label="${name}"` })).join('')}
      ${tile('oshirase', 'お知らせ', { color: 'r6', attrs: 'data-set="news" data-ui="regime/settings/news" aria-label="お知らせ"' })}</div>
    <div class="st-size" data-ui="regime/settings/size"><span>あ</span>${slideHtml('data-size', '字の大きさ')}<span>あ</span></div>
    ${dots}
    <button class="k-row k-push st-link" data-set="link" data-ui="regime/settings/link">${disc('tsunagu', { z: 54 })}<span class="k-name"><b>連携</b></span><i class="st-go">${mark('ato')}</i></button>
  </div>`;
  const q = (x) => /** @type {HTMLElement} */ (el.querySelector(x));
  const at = (id) => q(`[data-set="${id}"]`);

  const paint = (id, on) => { const t = at(id); if (!t) return; t.setAttribute('aria-checked', String(!!on)); t.classList.toggle('is-dim', !on); };
  const draw = () => tilesOf(app).forEach(([id, , , , on]) => paint(id, on));
  /** 赤い印：お知らせ＝まだ見ていない版・つなぐ＝1日より古い未送信か、読めなかった物がある時だけ */
  const marks = () => {
    for (const [id, on, size] of /** @type {[string, boolean, string][]} */ ([['news', !!app.newsIsNew?.(), ''], ['link', needsLook(app), 's']])) {
      at(id).querySelector('.k-seal')?.remove();
      if (on) at(id).insertAdjacentHTML('beforeend', seal('niku', size));
    }
  };

  const press = {
    sound: () => { app.audio.unlock(); app.sound.set('mute', !app.sound.get().mute); },
    voice: () => app.sound.set('voice', !app.sound.get().voice),
    ryuz: () => { s.ryuz = s.ryuz === false; app.saveSettings(); },
    rest: () => { s.rest = s.rest === false; app.saveSettings(); },
    news: () => app.openNews(),
    link: () => openLink(app),
    push() {
      if (!app.push.hasKey() && s.push !== true) { nope(at('push')); openLink(app); return; }
      const t = at('push');
      t.setAttribute('aria-busy', 'true');
      pushSwitch(app, s.push !== true).then((r) => { t.removeAttribute('aria-busy'); if (!r.ok) nope(t); draw(); }); // 許可の頼みは、このタップの中で呼ぶ
    },
  };

  // 音の札の長押し＝音の窓
  let timer = 0;
  let long = false;
  const snd = at('sound');
  el.onpointerdown = () => { long = false; }; // 長押しで窓が開くと click が来ない。次に押した札が効かなくならないように
  snd.addEventListener('pointerdown', () => { clearTimeout(timer); timer = window.setTimeout(() => { long = true; app.openSound(); }, LONG_MS); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => snd.addEventListener(n, () => clearTimeout(timer)));
  snd.addEventListener('contextmenu', (e) => e.preventDefault());

  el.onclick = (e) => {
    const t = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-set]'));
    if (!t) return;
    if (long) { long = false; return; }
    const id = t.dataset.set || '';
    press[id]();
    draw();
    if (t.classList.contains('k-tile')) hop(t.querySelector('.k-tile-t'), 0, 1.1);
  };

  // 字の大きさ：4つの段。離した時に決まる（動かしている間に画面の大きさが変わると、つまみが指からずれる）
  const idx = Math.max(0, SIZES.indexOf(s.size || 1));
  const sl = wireSlide(q('[data-size]'), idx / (SIZES.length - 1), undefined, (v) => {
    const i = Math.round(v * (SIZES.length - 1));
    sl.set(i / (SIZES.length - 1));
    s.size = SIZES[i];
    app.saveSettings();
    app.applyLook(s);
  });

  const offs = [app.bus.on('sound', draw), app.bus.on('news.seen', marks), ...['outbox', 'sync', 'data'].map((k) => app.bus.on(k, marks))];
  off = () => { clearTimeout(timer); offs.forEach((f) => f()); el.onclick = el.onpointerdown = null; };
  marks();
  el.querySelectorAll('.k-tile-t').forEach((t, i) => grow(t, 0.03 + i * 0.016));
}

export function unmount() { off(); }
