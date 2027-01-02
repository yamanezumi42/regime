// @ts-check
// リュズ：ホームの一番上に置く（2027-01-01）。次の行に合う動きをしながら待つ。外しても・読めなくても、ホームは変わらない。
import { kindOf, pickOther, makeDirector, TIME, HOME_TIME } from '../../core/ryuz.js';
import { phrases } from '../../core/phrase.js';
import { makeActor } from './actor.js';
import { css, loadPics, loadWords, makeBox } from './pics.js';

/** 吹き出しに入れる言葉の、文節のつなぎ目に折ってよい印（wbr）を入れる */
const soft = (el) => /** @type {any} */ ({
  classList: el.classList,
  set textContent(t) { el.replaceChildren(...phrases(t).flatMap((x, i) => (i ? [document.createElement('wbr'), x] : [x]))); },
});

/** @param {HTMLElement} host 置く所 @param {any} step 次の1つの行（無ければ共通の動き） @param {string} talk 言葉の組（data/ryuz.json の home・idle・room。'at:<家具>'＝家具ごと・nap＝寝言・'none'＝話さない）
 * @param {() => void} [failed] 絵が読めなかった時 @param {string[]} [glad] 喜ぶ時の言葉（cheer） */
export async function perch(host, step, talk, failed = () => {}, glad = []) {
  await css();
  /** @type {any} */
  let words = null;
  loadWords().then((j) => { words = j; }).catch(() => {});
  const { box, q } = makeBox();
  host.append(box);
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => less.matches;
  const hideAll = () => { shown = ''; host.classList.remove('has-rz'); failed(); };
  const actor = makeActor({ fig: q('.rz-fig'), body: q('.rz-body'), front: q('.rz-front'), back: q('.rz-back'), say: soft(q('.rz-say')) }, { calm, failed: hideAll });
  const dir = makeDirector(Math.random, HOME_TIME);
  let want = '';
  let loading = Promise.resolve();
  /** @type {number[]|null} 静かにしている間（寝る・座る）の一言の間 */
  let hush = null;
  let next = 0;
  let shown = '';
  let last = '';
  let at = 0;
  let raf = 0;
  let gone = false;

  function turn(s, t) {
    const k = kindOf(s);
    talk = t;
    if (k === want) return;
    want = k;
    loading = loadPics(k).then((set) => {
      if (gone || want !== k) return;
      shown = k;
      host.classList.add('has-rz');
      actor.turn(k, set);
      dir.turn(k);
    }).catch(() => { if (!gone && want === k) { want = ''; actor.stop(); hideAll(); } });
  }
  const line = () => (talk.startsWith('at:') ? words?.at?.[talk.slice(3)] : words?.[talk]);
  const say = (t, ms = HOME_TIME.show) => { if (shown && t) { last = t; actor.talk(t, ms); } };
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(100, t - at); // 画面が見えない間の分は進めない
    at = t;
    if (!shown || document.hidden) return;
    actor.adv(dt);
    if (hush) { // 成功・失敗は起こさず、たまに一言だけ
      if ((next -= dt) > 0) return;
      next = HOME_TIME.show + hush[0] + Math.random() * (hush[1] - hush[0]);
      say(pickOther(line(), last, Math.random));
      return;
    }
    const ev = dir.tick(dt, { left: Infinity, talk: !!words, busy: actor.busy, calm: calm() });
    if (!ev) return;
    const text = pickOther(ev === 'talk' ? line() : words?.words?.[shown]?.[ev], last, Math.random) || '';
    if (text) last = text;
    if (ev !== 'talk') actor.hap(ev === 'ok', text, TIME.hapShow); else if (text) actor.talk(text, HOME_TIME.show);
  }
  const freeze = () => actor.freeze(document.hidden);
  document.addEventListener('visibilitychange', freeze);
  turn(step, talk);
  raf = requestAnimationFrame(frame);
  return {
    turn,
    /** 決まった一言 */
    say(t, ms) { say(t, ms); dir.force('ok'); }, // この後すぐに別の一言を重ねない
    /** 今の動きの絵を読み終わったら */
    ready: () => loading,
    /** 静かにする（gap＝一言の間［最短, 最長］）・null で戻す */
    quiet(gap) { hush = gap; actor.hush(); if (gap) next = gap[0] / 3; else dir.force('ok'); },
    /** 喜ぶ（家具ができた時） */
    cheer() { const t = pickOther(glad, last, Math.random) || ''; if (t) last = t; if (shown) actor.hap(true, t, TIME.hapShow); dir.force('ok'); },
    stop() {
      gone = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', freeze);
      actor.stop();
      box.remove();
      host.classList.remove('has-rz');
    },
  };
}
