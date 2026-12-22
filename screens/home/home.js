// @ts-check
// ホーム（SPEC §4-1 の1）。流れのカード：名前・合計時間・終わる時刻・START・「…」（編集）。
// 今日の予定（予定表の印）を上に出す。終わる時刻が寝る時刻を越える時は短い版の印（押すと短い版に切り替わる）。
import { spanSec } from '../../core/select.js';
import { crossesBedtime } from '../../core/plan.js';
import { icon } from '../../icons/icons.js';
import { mmss, hhmm, esc, tagName, span } from '../fmt.js';
import { swWrap, attachSwipeDelete, HIDE_DEL } from '../swipe_del.js';

let timer = 0;
let offs = [];
const DAY = 24 * 3600 * 1000;

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const short = new Set();
  /** @type {any} */
  let sw = null;
  const draw = () => {
    const now = app.clock.now();
    const day = app.planOf(app.today());
    const flows = [...app.routines.values()].filter((r) => r.home && !app.hiddenToday?.(r.id));
    const cards = flows.map((r) => {
      const isShort = short.has(r.id);
      const steps = app.stepsOf(r.id, { short: isShort });
      const { min, max } = spanSec(steps); // 「どちらか」があれば短い方〜長い方
      const cross = crossesBedtime(now + max * 1000, now, app.schedule.bedtime);
      return { r, steps, min, max, isShort, showShort: isShort || (cross && app.hasShort(r.id)) };
    }).filter((c) => c.steps.length);
    const tags = [...day.tags].map((t) => `<span class="home-tag ${day.carried.has(t) ? 'is-carried' : ''}">${esc(tagName(app, t))}</span>`).join('');
    el.innerHTML = `
  <div class="home">
    <header class="home-ver" data-ui="regime/home/head">
      <button class="home-reload ${app.beta ? 'home-beta' : ''}" data-ui="regime/home/reload" aria-label="${app.beta ? '試し版・取り直す' : '取り直す'}" data-tip="${app.beta ? '今開いているのは試し版（本番とは別）。' : ''}押すと新しい版とルーティンを取り直して開き直す">${icon(app.beta ? 'flask' : 'reload')}</button>
      <img class="home-logo" src="icons/logo.svg" alt="リジーム" data-ui="regime/home/logo">
      ${app.bad.size ? `<span class="home-bad" data-ui="regime/home/bad" aria-label="読めなかったルーティン" data-tip="中身が壊れていて読めなかったルーティンの数">${icon('alert')}<b>${app.bad.size}</b></span>` : ''}
      <span class="home-out" data-ui="regime/home/out" aria-label="未送信の記録" data-tip="まだ置き場へ送っていない記録と直しの数" hidden>${icon('upload')}<b></b></span>
    </header>
    ${tags ? `<div class="home-tags" data-ui="regime/home/tags">${tags}</div>` : ''}
    <main class="home-cards" data-ui="regime/home/cards">
      ${cards.map((c) => dayWrap(app, c.r.id, `
      <section class="card ${c.isShort ? 'is-short' : ''}" style="--card-band: var(--c-${esc(c.r.color || 'c1')})" data-ui="regime/home/card" data-ui-key="${esc(c.r.id)}">
        <div class="card-band"></div>
        <div class="card-body">
          <div class="card-head">
            <h2 class="card-name" data-ui="regime/home/name" data-ui-key="${esc(c.r.id)}">${esc(c.r.name)}</h2>
            ${app.flags?.edit === false ? '' : `<a class="card-more" data-ui="regime/home/more" data-ui-key="${esc(c.r.id)}" href="#/edit/${esc(c.r.id)}" aria-label="編集" data-tip="この流れの中身を直す">${icon('dots')}</a>`}
          </div>
          <div class="card-nums" data-ui="regime/home/nums" data-ui-key="${esc(c.r.id)}">
            <span class="card-total">${span(c.min, c.max, mmss)}</span>
            <span class="card-end">${icon('flag')}<b data-end="${c.min}" data-end2="${c.max}">${span(now + c.min * 1000, now + c.max * 1000, hhmm)}</b></span>
            ${c.showShort ? `<button class="card-short" data-ui="regime/home/short" data-ui-key="${esc(c.r.id)}" data-short="${esc(c.r.id)}" aria-pressed="${c.isShort}" aria-label="短い版" data-tip="寝る時刻を越える時に出る。押すと短い版で始める">${icon('moon')}</button>` : ''}
          </div>
        </div>
        <button class="card-start" data-ui="regime/home/start" data-ui-key="${esc(c.r.id)}" data-flow="${esc(c.r.id)}" aria-label="START" data-tip="この流れを始める">${icon('play')}<span>START</span></button>
      </section>`)).join('')}
    </main>
  </div>`;
    el.querySelector('.home-reload')?.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement} */ (e.currentTarget);
      if (b.classList.contains('is-busy')) return;
      b.classList.add('is-busy');
      b.setAttribute('aria-busy', 'true');
      Promise.resolve(app.reload?.()).catch(() => location.reload());
    });
    el.querySelectorAll('[data-flow]').forEach((b) => b.addEventListener('click', () => {
      const id = /** @type {HTMLElement} */ (b).dataset.flow || '';
      app.startFlow(id, short.has(id));
    }));
    el.querySelectorAll('[data-short]').forEach((b) => b.addEventListener('click', () => {
      const id = /** @type {HTMLElement} */ (b).dataset.short || '';
      if (short.has(id)) short.delete(id); else short.add(id);
      draw();
    }));
    drawOut();
    sw?.restore();
  };
  const refresh = () => el.querySelectorAll('[data-end]').forEach((n) => {
    const d = /** @type {HTMLElement} */ (n).dataset, now = app.clock.now();
    n.textContent = span(now + Number(d.end) * 1000, now + Number(d.end2) * 1000, hhmm);
  });
  // 未送信の件数（記録＋直し。0 なら出さない）。24時間より古い溜めがあれば色を変える（§5-8）
  const drawOut = () => {
    const out = /** @type {HTMLElement | null} */ (el.querySelector('.home-out'));
    if (!out) return;
    const n = app.outbox.count() + app.pubSync.dirtyCount() + app.planSync.dirtyCount() + (app.days?.pending?.() || 0);
    const old = app.outbox.oldest();
    out.hidden = n === 0;
    /** @type {HTMLElement} */ (out.querySelector('b')).textContent = String(n);
    out.classList.toggle('is-old', old != null && app.clock.now() - old > DAY);
  };
  draw();
  // 全部のカードを左へスライド＝隠す（今日だけ）・削除（ずっと・データは消さない）（2026-12-22 本人）。指を置いている間は描き直しを待たせる
  sw = attachSwipeDelete(el, (id, a) => { if (a === 'hide') app.hideToday?.(id); else app.removeHome?.(id); });
  let later = 0;
  const redraw = () => { if (sw?.busy()) { clearTimeout(later); later = window.setTimeout(redraw, 250); return; } draw(); };
  offs.push(sw, () => clearTimeout(later));
  timer = window.setInterval(refresh, 15000);
  offs = [...offs, app.bus.on('outbox', drawOut), app.bus.on('sync', drawOut), app.bus.on('data', redraw)];
}

/** 全部のカードを、左へスライドで 隠す・削除 の包みに入れる */
const dayWrap = (app, id, html) => swWrap(id, html, 'card-sw', HIDE_DEL);

export function unmount() { clearInterval(timer); offs.forEach((f) => f()); offs = []; }
