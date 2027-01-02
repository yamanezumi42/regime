// @ts-check
// リュズ：実行の画面に置く部品（2027-01-01 本人）。外しても本体は変わらない。run.js は place・tell・stop だけを呼ぶ。
// どの行でどの動きか・間の長さ＝core/ryuz.js、動きの数字＝moves.js、言葉＝data/ryuz.json、絵＝img/ryuz/。音・記録・保存には触らない。
import { REST_END_MS } from '../../core/rest.js';
import { kindOf, pickOther, canTalk, makeDirector, TIME } from '../../core/ryuz.js';
import { makeActor } from './actor.js';
import { css, loadPics, loadWords, makeBox } from './pics.js';
import { makePal } from './pal.js';

const FULL = { fig: 312, top: 94 };  // 絵の大きさと、その上の吹き出しの分（px）
const TIGHT = { top: 78 }; // 狭い時（字も小さく）。絵は空いている分だけ大きく
const MIN_FIG = 100;                 // これより小さくなる行では出さない（2027-01-02 120→100：下に「次へ」の印の分を空けた）
const KEEP = 3;                      // 絵を持っておく動きの数（今・次・前）

/** @type {any} */
let words = null;
/** @type {any} テスト用：今置いてあるリュズ */
let now = null;
export const ryuzNow = () => now;

/** 実行の画面に置く @param {HTMLElement} root .run */
export async function place(root, pal = '') {
  await css();
  loadWords().then((j) => { words = { ...j.words, rest: j.rest }; }).catch(() => {}); // 読めなければ話さないだけ
  const main = /** @type {HTMLElement} */ (root.querySelector('.run-main'));
  const pad = /** @type {HTMLElement} */ (root.querySelector('.run-pad'));
  const { box, q } = makeBox();
  main.querySelector('.run-name')?.after(box);

  const fumi = makePal(box, pal); // いっしょにいる仲間（無ければ何もしない）
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => less.matches;
  const dir = makeDirector();
  const actor = makeActor({ fig: q('.rz-fig'), body: q('.rz-body'), front: q('.rz-front'), back: q('.rz-back'), say: q('.rz-say') }, { calm, failed: () => { shown = ''; fit(); } });
  /** @type {Map<string, Promise<any>>} */
  const pics = new Map();
  let want = '';   // 今の行の動き
  let shown = '';  // 出ている動き（空＝絵が無い）
  let row = '';
  let hide = false; // 選ぶ行・写真のある行
  let last = '';
  let at = 0;
  let gone = false;
  let rest = false; // 休憩の行
  let said = false; // 休憩の終わりの一言を言ったか

  const load = (k) => {
    let p = pics.get(k);
    if (p) pics.delete(k); else { p = loadPics(k); p.catch(() => pics.delete(k)); } // 読めなかった物は次の行でもう一度
    pics.set(k, p);
    for (const old of pics.keys()) if (pics.size > KEEP && old !== want && old !== shown) pics.delete(old);
    return p;
  };
  function turn(k) {
    want = k;
    load(k).then((set) => {
      if (gone || want !== k || shown === k) return;
      shown = k; fit(); actor.turn(k, set); dir.turn(k); fumi.turn(rest ? 'rest' : k);
    }).catch(() => { if (!gone && want === k) { shown = ''; actor.stop(); fit(); } });
  }

  /** 空いている高さに合わせる。ほかの物と重ならない大きさにし、入らなければ出さない */
  function fit() {
    if (gone) return;
    let used = 0;
    for (const c of /** @type {HTMLCollectionOf<HTMLElement>} */ (main.children)) {
      if (c === box || c.classList.contains('run-paused')) continue;
      const s = getComputedStyle(c);
      if (s.display !== 'none') used += c.offsetHeight + parseFloat(s.marginTop) + parseFloat(s.marginBottom) + 6; // 6＝.run-main の gap
    }
    const s = getComputedStyle(root);
    const fixed = [...root.children].filter((c) => c !== main && c !== pad && getComputedStyle(c).position !== 'absolute')
      .reduce((a, c) => a + /** @type {HTMLElement} */ (c).offsetHeight + (parseFloat(getComputedStyle(c).marginTop) || 0), 0);
    const free = root.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) - fixed - used - (parseFloat(getComputedStyle(main).paddingBottom) || 0); // 下の余白＝止める印・次への印の分
    const size = free >= FULL.fig + FULL.top ? FULL : TIGHT;
    const fig = Math.floor(Math.min(FULL.fig, free - size.top, main.clientWidth));
    const on = !!shown && !hide && fig >= MIN_FIG;
    box.style.height = on ? `${fig + size.top}px` : '';
    box.style.setProperty('--rz-fig', `${fig}px`);
    box.classList.toggle('is-tight', size === TIGHT);
    root.classList.toggle('has-rz', on);
    if (on) main.style.setProperty('--rz-pause', `${box.offsetTop + size.top / 2}px`);
  }
  const ro = new ResizeObserver(fit);
  [root, ...main.children].forEach((c) => { if (c && c !== box && !c.classList.contains('run-paused')) ro.observe(c); });

  let paused = false;
  const freeze = () => actor.freeze(paused || document.hidden);
  document.addEventListener('visibilitychange', freeze);

  now = {
    actor,
    /** 毎こま：今の行・残り・止めているか（w＝session の view）を伝える */
    tell(w) {
      const t = performance.now();
      const dt = Math.min(100, t - at); // 画面が見えない間の分は進めない
      at = t;
      if (paused !== w.paused) { paused = w.paused; freeze(); }
      if (row !== w.step.addr) {
        row = w.step.addr;
        rest = !!w.step.rest;
        said = false;
        const h = !!w.choice || !!w.step.media;
        if (h !== hide) { hide = h; fit(); }
        const k = kindOf(w.step);
        if (k !== want || shown !== k) turn(k); else fumi.turn(rest ? 'rest' : k);
        if (k === want && shown === k && !canTalk(w.step, w.measure)) actor.hush();
        if (w.nextStep) load(kindOf(w.nextStep)).catch(() => {});
      }
      if (paused || document.hidden || !shown || !root.classList.contains('has-rz')) return;
      actor.adv(dt);
      if (shown !== want) return;
      const may = canTalk(w.step, w.measure);
      if (rest && w.left <= REST_END_MS) { // 残り10秒：「よし、次いこう。」を言って、そのまま次の行へ
        if (!said) { said = true; const t = words?.rest?.end?.[0]; if (t) actor.talk(t, REST_END_MS); }
        return;
      }
      const ev = dir.tick(dt, { left: w.measure ? Infinity : w.left, talk: may, busy: actor.busy, calm: rest || calm() });
      if (ev) this.play(ev, may);
    },
    /** 始める（'talk'＝ふだんの一言・'ok'＝成功・'ng'＝失敗） */
    play(ev, may = true) {
      if (ev !== 'talk') fumi.hap(ev, TIME.hapShow);
      const text = may ? pickOther(words?.[rest ? 'rest' : shown]?.[ev === 'talk' ? 'say' : ev], last, Math.random) : '';
      if (text) last = text;
      if (ev !== 'talk') actor.hap(ev === 'ok', text, TIME.hapShow); else if (text) actor.talk(text, TIME.show);
    },
    force(ev) { dir.force(ev); this.play(ev); },
    stop() {
      gone = true;
      document.removeEventListener('visibilitychange', freeze);
      ro.disconnect();
      actor.stop();
      fumi.stop();
      pics.clear();
      box.remove();
      root.classList.remove('has-rz');
      if (now === this) now = null;
    },
  };
  return now;
}
