// @ts-check
// 結果（SPEC §4-1 の3）。予定と実際の秒の簡単な一覧。
import { summary } from '../../core/runner.js';
import { icon } from '../../icons/icons.js';
import { mmss, signed, esc } from '../fmt.js';

const HOW = { skip: 'skip', next: 'next', prev: 'prev', quit: 'stop' };

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const st = app.store.get('last');
  if (!st) { app.go('home'); return; }
  const flow = app.routines.get(st.flow);
  const s = summary(st);
  const diff = s.actual == null ? 0 : s.actual - s.plan;
  // 差し込み口 result.row（§6-3）：部品が足す行 { name, value }
  const extra = app.slotParts('result.row').flatMap((p) => { try { return p.mod.rows(st) || []; } catch { return []; } });
  el.innerHTML = `
  <div class="res">
    <header class="res-head">
      <button class="res-home" data-a="home" aria-label="home">${icon('home')}</button>
      <h1 class="res-name">${esc(flow ? flow.name : st.flow)}</h1>
    </header>
    <div class="res-total">
      <span class="res-plan">${mmss(s.plan)}</span>
      ${icon('arrow')}
      <b class="res-act">${s.actual == null ? '' : mmss(s.actual)}</b>
      <span class="res-diff ${diff > 0 ? 'is-late' : 'is-early'}">${signed(diff)}</span>
    </div>
    ${extra.length ? `<ul class="res-extra">${extra.map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.value)}</b></li>`).join('')}</ul>` : ''}
    <ol class="res-rows">
      ${s.rows.map((r) => `
      <li class="res-row ${r.sec - r.plan > 0.5 ? 'is-late' : ''}">
        <span class="res-row-name">${esc(r.name)}</span>
        <span class="res-row-how">${HOW[r.how] ? icon(/** @type {any} */ (HOW[r.how])) : ''}</span>
        <span class="res-row-plan">${mmss(r.plan)}</span>
        <span class="res-row-sec">${mmss(r.sec)}</span>
      </li>`).join('')}
    </ol>
  </div>`;
  el.querySelector('[data-a="home"]')?.addEventListener('click', () => app.go('home'));
  // 差し込み口 run.quit（§6-3）：長押しで終えた直後だけ
  if (app.afterQuit) {
    app.afterQuit = false;
    const p = app.slotParts('run.quit')[0];
    if (p) {
      const box = document.createElement('div');
      box.className = 'res-quit';
      el.querySelector('.res')?.appendChild(box);
      const close = () => { try { p.mod.unmount?.('run.quit', box); } catch { /* 外すだけ */ } box.remove(); offQuit = () => {}; };
      offQuit = close;
      try { p.mod.mount('run.quit', box, { close }); } catch { close(); }
    }
  }
}

let offQuit = () => {};
export function unmount() { offQuit(); }
