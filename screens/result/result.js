// @ts-check
// 結果（SPEC §4-1 の3）。予定と実際の秒の簡単な一覧。
import { summary } from '../../core/runner.js';
import { icon } from '../../icons/icons.js';
import { mmss, signed, esc } from '../fmt.js';
import { mountMeasure } from './meas.js';

const HOW = { skip: 'skip', next: 'next', prev: 'prev', quit: 'stop' };

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const st = app.store.get('last');
  if (!st) { app.go('home'); return; }
  const flow = app.routines.get(st.flow);
  const s = summary(st);
  const quit = s.how === 'quit';
  // 途中で終えた時は早め・遅れを出さない（中断の印と、手を付けなかった項目を出す）
  const diff = s.actual == null ? 0 : s.actual - s.plan;
  const pace = diff > 0 ? ['is-late', '遅れ'] : diff < 0 ? ['is-early', '早め'] : ['is-even', '予定どおり'];
  // 差し込み口 result.row（§6-3）：部品が足す行 { name, value }
  const rowsOf = (x) => app.slotParts('result.row').flatMap((p) => { try { return p.mod.rows(x) || []; } catch { return []; } });
  const extra = rowsOf(st);
  el.innerHTML = `
  <div class="res">
    <header class="res-head">
      <button class="res-home" data-a="home" aria-label="ホームへ">${icon('home')}<span>ホーム</span></button>
      <h1 class="res-name">${esc(flow ? flow.name : st.flow)}</h1>
    </header>
    <div class="res-how">
      <span class="res-end ${quit ? 'is-quit' : 'is-done'}">${quit ? `${icon('stop')}中断` : `${icon('check')}完了`}</span>
      <span class="res-at">${s.at}/${s.count}</span>
      ${quit ? '' : `<span class="res-pace ${pace[0]}">${pace[1]}</span>`}
    </div>
    <div class="res-total">
      <span class="res-plan">${mmss(s.plan)}</span>
      ${icon('arrow')}
      <b class="res-act">${s.actual == null ? '' : mmss(s.actual)}</b>
      ${quit ? '' : `<span class="res-diff ${pace[0]}">${signed(diff)}</span>`}
    </div>
    ${extra.length ? `<ul class="res-extra">${extra.map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.value)}</b></li>`).join('')}</ul>` : ''}
    <ol class="res-rows">
      ${s.rows.map((r) => `
      <li class="res-row ${r.sec - r.plan > 0.5 ? 'is-late' : (r.how === 'next' && r.plan - r.sec > 0.5 ? 'is-early' : '')}">
        <span class="res-row-name">${esc(r.name)}</span>
        <span class="res-row-how">${HOW[r.how] ? icon(/** @type {any} */ (HOW[r.how])) : ''}</span>
        <span class="res-row-plan">${mmss(r.plan)}</span>
        <span class="res-row-sec">${mmss(r.sec)}</span>
      </li>`).join('')}
      ${s.left.map((r) => `
      <li class="res-row is-left">
        <span class="res-row-name">${esc(r.name)}</span>
        <span class="res-row-how"></span>
        <span class="res-row-plan">${mmss(r.plan)}</span>
        <span class="res-row-sec"></span>
      </li>`).join('')}
    </ol>
  </div>`;
  el.querySelector('[data-a="home"]')?.addEventListener('click', () => app.go('home'));
  // 計測した行の秒を直して確定する欄（計測の行があった時だけ）
  const rowsEl = /** @type {HTMLElement|null} */ (el.querySelector('.res-rows'));
  if (rowsEl) mountMeasure(rowsEl, app, st);
  // 部品が後から行を足す（電験の実際に解いていた分など）：測り直しを頼み、届いたら行だけ書き直す
  const drawExtra = () => {
    const rows = rowsOf(app.store.get('last') || st);
    let ul = el.querySelector('.res-extra');
    if (!rows.length) return;
    if (!ul) { ul = document.createElement('ul'); ul.className = 'res-extra'; el.querySelector('.res-total')?.after(ul); }
    ul.innerHTML = rows.map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.value)}</b></li>`).join('');
  };
  offRows = app.bus.on('rows', drawExtra);
  app.slotParts('result.row').forEach((p) => { try { p.mod.refresh?.(st); } catch { /* 測れなくても結果は出す */ } });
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
let offRows = () => {};
export function unmount() { offQuit(); offRows(); }
