// @ts-check
// ホーム（SPEC §4-1 の1）。流れのカード：名前・合計時間・終わる時刻・START。
import { flatten, totalSec } from '../../core/flatten.js';
import { icon } from '../../icons/icons.js';
import { mmss, hhmm, esc } from '../fmt.js';

let timer = 0;

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const flows = [...app.routines.values()].filter((r) => r.home);
  const cards = flows.map((r) => {
    let steps = [];
    try { steps = flatten(app.routines, r.id); } catch { steps = []; }
    return { r, steps, total: totalSec(steps) };
  }).filter((c) => c.steps.length);
  const v = app.version || {};
  const news = (v.news || []).map((n) => `<li>${esc(n)}</li>`).join('');
  el.innerHTML = `
  <div class="home">
    <header class="home-ver">
      <span class="home-ver-at">${esc(v.label || '')}</span>
      ${app.beta ? `<span class="home-beta">${icon('flask')}</span>` : ''}
      ${app.bad.size ? `<span class="home-bad">${icon('alert')}<b>${app.bad.size}</b></span>` : ''}
    </header>
    ${news ? `<ul class="home-news">${news}</ul>` : ''}
    <main class="home-cards">
      ${cards.map((c) => `
      <section class="card" style="--card-band: var(--c-${esc(c.r.color || 'c1')})">
        <div class="card-band"></div>
        <div class="card-body">
          <h2 class="card-name">${esc(c.r.name)}</h2>
          <div class="card-nums">
            <span class="card-total">${mmss(c.total)}</span>
            <span class="card-end">${icon('flag')}<b data-end="${c.total}">${hhmm(app.clock.now() + c.total * 1000)}</b></span>
          </div>
        </div>
        <button class="card-start" data-flow="${esc(c.r.id)}" aria-label="START">${icon('play')}<span>START</span></button>
      </section>`).join('')}
    </main>
  </div>`;
  el.querySelectorAll('[data-flow]').forEach((b) => b.addEventListener('click', () => {
    app.startFlow(/** @type {HTMLElement} */ (b).dataset.flow);
  }));
  const refresh = () => el.querySelectorAll('[data-end]').forEach((n) => {
    n.textContent = hhmm(app.clock.now() + Number(/** @type {HTMLElement} */ (n).dataset.end) * 1000);
  });
  timer = setInterval(refresh, 15000);
}

export function unmount() { clearInterval(timer); }
