// @ts-check
// 外から始める入口（SPEC §3-19・§6-7）：#/start?flow=<id> ・ #/start?routine=<id>。
// 開いたら START 待ち。Web は1回触るまで音が出ないので、自動では始めない。
import { flatten } from '../../core/flatten.js';
import { spanSec } from '../../core/select.js';
import { ifMatch } from '../../core/cond.js';
import { icon } from '../../icons/icons.js';
import { mmss, hhmm, esc, span } from '../fmt.js';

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
  const { min, max } = spanSec(steps); // 「どちらか」があれば短い方〜長い方
  const color = r.color || steps[0].color || 'c1';
  document.documentElement.style.setProperty('--page-bg', `var(--c-${color})`);
  el.innerHTML = `
  <div class="start" style="--run-bg: var(--c-${esc(color)})">
    <div class="start-top">
      <button class="start-home" data-a="home" aria-label="ホームへ">${icon('home')}<span>ホーム</span></button>
    </div>
    <div class="start-main">
      <h1 class="start-name">${esc(r.name)}</h1>
      <div class="start-nums">
        <span>${span(min, max, mmss)}</span>
        <span class="start-end">${icon('flag')}<b data-v="end"></b></span>
      </div>
    </div>
    <button class="start-go" data-a="go" aria-label="START">${icon('play')}<span>START</span></button>
  </div>`;
  const end = /** @type {HTMLElement} */ (el.querySelector('[data-v="end"]'));
  const draw = () => { const now = app.clock.now(); end.textContent = span(now + min * 1000, now + max * 1000, hhmm); };
  draw();
  timer = window.setInterval(draw, 15000);
  el.querySelector('[data-a="go"]')?.addEventListener('click', () => app.startFlow(r.id));
  el.querySelector('[data-a="home"]')?.addEventListener('click', () => app.go('home'));
}

export function unmount() { clearInterval(timer); document.documentElement.style.removeProperty('--page-bg'); }
