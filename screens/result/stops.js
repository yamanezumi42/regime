// @ts-check
// 結果の「止めていた時間」（2027-01-01 本人）：止めた回を1つずつ順に出し、何をしていたかを声か文字で残す。
// 答えずに閉じてよい（次の回へ）。経過に入れる／入れないは押したその場で記録に足し、結果の数字を書き直す。
// 声は mic.js の listen()。使えない・聞き取れない時も文字の欄で書ける（iPhone のキーボードのマイクも使える）。
import { askStops, stopEvent } from '../../core/stops.js';
import { listen } from '../../ports/mic.js';
import { mark, mb } from '../../ui/kit.js';
import { hhmm } from '../fmt.js';

/** 止めていた長さ：20秒・14分・1時間15分 */
export function longText(sec) {
  if (sec < 60) return `${sec}秒`;
  const m = Math.round(sec / 60);
  if (m < 60) return `${m}分`;
  return `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}`;
}

/**
 * @param {HTMLElement} host この後ろに欄を入れる @param {any} app @param {any} st 終わった実行（store の last）
 * @param {() => void} repaint 数字の書き直し
 * @returns {() => void} 外す時に呼ぶ
 */
export function mountStops(host, app, st, repaint) {
  const list = askStops(st.events); // 10秒未満の回と、答えた回は聞かない
  if (!list.length) return () => {};
  const box = document.createElement('section');
  box.className = 'res-stop';
  host.after(box);
  let at = 0;
  let unsent = false;
  /** @type {{ stop: () => void } | null} */
  let hearing = null;
  let turn = 0; // 聞き取りの番号。違う番号の聞き取りから遅れて届いた文字は捨てる

  const save = (change) => {
    if (!app.session.answer(st.run, stopEvent(list[at], change))) return false;
    Object.assign(list[at], change);
    unsent = true;
    return true;
  };
  const send = () => { if (unsent) { unsent = false; app.sendNow?.(); } };
  const hush = () => {
    turn += 1;
    const h = hearing;
    hearing = null;
    h?.stop();
    box.querySelector('[data-a="mic"]')?.classList.remove('is-on');
  };
  const next = () => {
    hush();
    send();
    at += 1;
    if (at < list.length) draw(); else box.remove();
  };

  function hear() {
    if (hearing) { hush(); return; }
    const my = ++turn;
    const text = field();
    const btn = box.querySelector('[data-a="mic"]');
    const before = text.value ? `${text.value} ` : '';
    let ended = false;
    btn?.classList.remove('is-ng');
    btn?.classList.add('is-on');
    const h = listen({
      session: 'auto', // ambient のままだとマイクを使えない端末がある。終わったら ambient に戻す
      text: (t) => { if (my === turn) text.value = before + t; },
      error: () => { if (my === turn) btn?.classList.add('is-ng'); },
      end: () => {
        ended = true;
        app.audio.reAmbient();
        if (my !== turn) return;
        hearing = null;
        btn?.classList.remove('is-on');
      },
    });
    if (!ended) hearing = h;
  }

  const field = () => /** @type {HTMLTextAreaElement} */ (box.querySelector('textarea'));

  function paintCount() {
    box.querySelectorAll('[data-count]').forEach((b) => {
      b.setAttribute('aria-pressed', String((b.getAttribute('data-count') === '1') === list[at].count));
    });
  }

  function draw() {
    const s = list[at];
    box.innerHTML = `
    <div class="res-stop-top">
      <p class="res-stop-q">${mark('tome')}<span>${hhmm(s.from)}〜${hhmm(s.to)}</span> <b>${longText(s.sec)}</b></p>
      ${list.length > 1 ? `<span class="res-stop-n">${at + 1}/${list.length}</span>` : ''}
      <button class="res-stop-x" data-a="close" aria-label="閉じる">${mark('x')}</button>
    </div>
    <div class="res-stop-in">
      <textarea rows="2" placeholder="メモ" aria-label="メモ"></textarea>
      <button class="res-stop-mic" data-a="mic" aria-label="音声入力">${mark('mic')}</button>
    </div>
    <div class="res-stop-count" role="group" aria-label="かかった時間">${mark('tokei')}
      <button data-count="0">含めない</button><button data-count="1">含める</button>
      ${mb('ok', 'data-a="save" aria-label="保存"', 'res-stop-ok')}
    </div>`;
    field().addEventListener('input', () => { if (hearing) hush(); }); // 手で書き始めたら声は止める
    paintCount();
  }

  box.addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    if (b.dataset.count) {
      const count = b.dataset.count === '1';
      if (count !== list[at].count && save({ count })) { paintCount(); repaint(); }
    } else if (b.dataset.a === 'mic') hear();
    else if (b.dataset.a === 'close') next();
    else if (b.dataset.a === 'save') {
      const text = field().value.trim();
      if (!text || save({ text })) next();
    }
  });
  draw();
  return () => { hush(); send(); };
}
