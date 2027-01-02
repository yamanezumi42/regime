// @ts-check
// 外から始める入口（SPEC §3-19・§6-7）：#/start?flow=<id> ・ #/start?routine=<id>。
// 開いたら START 待ち。Web は1回触るまで音が出ないので、自動では始めない。
import { flatten } from '../../core/flatten.js';
import { spanSec } from '../../core/select.js';
import { ifMatch } from '../../core/cond.js';
import { sew, mb, btn, disc, mark, face, pic } from '../../ui/kit.js';
import { paw, mid, hop, grow } from '../../ui/move.js';
import { hhmm, esc, span, lenText } from '../fmt.js';
import { startBar } from './bar.js';

let timer = 0;

/** 住所 → { id, short }。読めなければ null */
export function parseStart(hash) {
  const m = String(hash || '').match(/^#\/start\?(.*)$/);
  if (!m) return null;
  const p = new URLSearchParams(m[1]);
  const id = p.get('flow') || p.get('routine');
  if (!id || !/^[\w-]+$/.test(id)) return null;
  return { id, short: p.get('short') === '1' };
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const want = parseStart(location.hash);
  const r = want && app.routines.get(want.id);
  let steps = [];
  const facts = app.factsOf ? app.factsOf() : {}; // 行の条件（天気）：取れていれば当て、取れなければ入れる
  try { steps = r ? flatten(app.routines, r.id, { cond: (c) => ifMatch(c, facts) }) : []; } catch { steps = []; }
  if (!r || !steps.length) { app.go('home'); return; }
  let real = []; // 実際に始まる列（今日の曜日・天気で入る行も）。長さと終わる時刻もこれで出す
  try { real = app.stepsOf(r.id); } catch { /* 下で steps にする */ }
  if (!real.length) real = steps;
  const { min, max } = spanSec(real); // 「どちらか」があれば短い方〜長い方
  const color = r.color || steps[0].color || 'c1';
  document.documentElement.style.setProperty('--page-bg', `var(--c-${color})`);
  const half = app.again?.get(r.id); // 途中でやめた続き（2027-01-01）：時間と終わりは、残りの分
  const go0 = half?.step.color || color;
  el.innerHTML = `
  <div class="start" style="--run-bg: var(--c-${esc(color)})">${sew}
    <div class="start-top">${mb('mae', 'data-a="home" aria-label="ホームへ"', 'start-home')}</div>
    <div class="start-main">
      ${disc(app.icons.flow(r.id, r), { z: 168, color: 'bg', cls: 'start-disc' })}
      <h1 class="start-name">${esc(r.name)}</h1>
      <div class="start-nums">
        <span class="start-len">${mark('tokei')}<b data-v="len"></b></span>
        <span class="start-end">${mark('hata')}<b data-v="end"></b></span>
      </div>
      ${app.osewa ? '<div class="start-with"></div>' : ''}
    </div>
    <div class="st-line"></div>
    ${half ? btn('play', '続きから', 'data-a="again"', 'wide big start-go') : ''}
    ${half ? btn('kaeru', '最初から', 'data-a="go" aria-label="START"', 's cr start-go is-low') : btn('play', 'START', 'data-a="go" aria-label="START"', 'wide big start-go')}
  </div>`;
  const q = (s) => /** @type {HTMLElement} */ (el.querySelector(s));
  const end = q('[data-v="end"]');
  const len = q('[data-v="len"]');
  // 休憩がどこに入るか（動かした先は始める時に渡す）
  let pin = null;
  const drawBar = startBar(q('.st-line'), r.id, (a) => { pin = a; draw(); });
  const draw = () => {
    const now = app.clock.now();
    const { list, spots } = app.rest.plan(real, r.id, pin);
    drawBar(list, half ? [] : spots, half ? Math.max(0, list.findIndex((s) => s.addr === half.step.addr)) : 0);
    const more = spots.reduce((a, p) => a + p.sec, 0);
    len.textContent = half ? lenText(half.all / 1000, half.all / 1000) : lenText(min + more, max + more); // 休憩も入れる（終わる時刻・始めた後の残りと同じ数え方）
    end.textContent = half ? hhmm(now + half.all) : span(now + (min + more) * 1000, now + (max + more) * 1000, hhmm);
  };
  draw();
  timer = window.setInterval(draw, 15000);
  const press = (e, c, f) => { app.cover = paw(mid(/** @type {HTMLElement} */ (e.currentTarget).firstElementChild), c); f(); };
  q('[data-a="go"]').addEventListener('click', (e) => press(e, real[0].color || color, () => app.startFlow(r.id, false, pin)));
  el.querySelector('[data-a="again"]')?.addEventListener('click', (e) => press(e, go0, () => app.again.go(r.id)));
  q('[data-a="home"]').addEventListener('click', () => app.go('home'));
  if (app.osewa) withFriends(q('.start-with'), app);
  grow(q('.start-disc'), 0.03, 0.8);
}

/** いっしょに行く仲間（リュズはいつも。ほかは1人・押すと替わる） */
function withFriends(box, app) {
  const draw = () => {
    box.innerHTML = [`<button class="k-push is-on" aria-label="リュズ">${pic('img/face/ryuz.webp')}<i>${face('ok')}</i></button>`, ...app.osewa.friends().map((f) => `<button class="k-push${f.here ? ' is-on' : ''}" data-who="${esc(f.id)}" aria-label="${esc(f.name)}">${pic(`img/face/${f.id}.webp`)}<i>${face('ok')}</i></button>`)].join('');
  };
  draw();
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.who && !b.classList.contains('is-on') && app.osewa.take(b.dataset.who)) draw(); else hop(b, 0, 1.08);
  });
}

export function unmount() { clearInterval(timer); document.documentElement.style.removeProperty('--page-bg'); }
