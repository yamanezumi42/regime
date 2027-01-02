// @ts-check
// 結果（SPEC §4-1 の3・2027-01-01 新しい見た目）。上＝流れの色の面にリュズとはんこ、下＝板：名前とかかった時間・素材・部屋と休憩・行ごとの実際の時間。
// 予定・遅れ・完了の札は出さない（記録には残る）。止めていた時間を聞く欄・秒が変わった行・計測の欄・部品の行は、ある時だけ。
import { stopSummary } from '../../core/stops.js';
import { sew, mb, btn, disc, pic, seal, mark, minText } from '../../ui/kit.js';
import { sealMark } from '../home/daily.js';
import { mmss, esc } from '../fmt.js';
import { mountMeasure } from './meas.js';
import { mountLearn } from './learn.js';
import { mountStops } from './stops.js';
import { mountGot } from './got.js';
import { enter, ryuzPic } from './enter.js';
import { paw, mid } from '../../ui/move.js';

/** かかった時間：1分以上は分だけ */
const took = (sec) => (sec == null ? '' : sec >= 60 ? minText(Math.round(sec / 60)) : mmss(sec));

/** 行ごとの実際の時間（手を付けなかった行は薄く） */
function rowsHtml(s, st, app) {
  const by = new Map(st.steps.map((x) => [x.addr, x]));
  const row = (r, cls, sec) => {
    const step = by.get(r.addr) || { name: r.name };
    return `<li class="res-row ${cls}">${disc(app.icons.row(step), { z: 36, color: step.color || 'c1' })}<span class="res-row-name">${esc(r.name)}</span><span class="res-row-sec">${sec}</span></li>`;
  };
  return s.rows.map((r) => row(r, r.how === 'skip' ? 'is-left' : '', mmss(r.sec))).join('') + s.left.map((r) => row(r, 'is-left', '')).join('');
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const st = app.store.get('last');
  if (!st) { app.go('home'); return; }
  const flow = app.routines.get(st.flow);
  const s = stopSummary(st); // 経過に入れない「止めていた時間」は引いてある
  // 差し込み口 result.row（§6-3）：部品が足す行 { name, value }
  const rowsOf = (x) => app.slotParts('result.row').flatMap((p) => { try { return p.mod.rows(x) || []; } catch { return []; } });
  const extra = rowsOf(st);
  const rest = app.rest?.after(st) || 0; // 20分以上動いた後なら、押して始める休憩を出す（2027-01-01）
  const done = s.how !== 'quit';
  const well = done || st.events.filter((e) => e.k === 'run_end').at(-1)?.by === 'ask'; // 切れ目の「終了」は、終わった時と同じに喜ぶ
  const half = done ? null : app.again?.get(st.flow); // 途中でやめた続き（控えがある時だけ）：「続きから」を一番大きく、部屋は小さく
  const color = flow?.color || st.steps[0]?.color || 'c1';
  const ryuz = app.flags.ryuz !== false && app.settings.ryuz !== false;
  const pal = app.osewa?.friend()?.id || '';
  el.innerHTML = `
  <div class="res">
    <div class="k-world res-world${pal ? ' has-pal' : ''}" style="--b:var(--c-${esc(color)})">${sew}
      <div class="res-rz">${ryuz ? pic(ryuzPic(st, well)) : disc(app.icons.flow(st.flow, flow), { z: 150, color: 'bg' })}</div>
      ${well ? `<div class="res-stamp is-wait">${pal ? sealMark(app.osewa.day().seal || 'paw') : mark('niku')}</div>` : ''}
      ${pal ? `<div class="res-pal">${pic(`img/friend/${esc(pal)}/common_a.webp`)}</div>` : ''}
    </div>
    <div class="k-board">${sew}
      <div class="res-sum"><h1 class="res-name">${esc(flow ? flow.name : st.flow)}</h1><b class="res-act">${took(s.actual)}</b></div>
      <div class="res-go${half ? ' is-half' : ''}">${half ? btn('play', '続きから', 'data-a="again"', 'wide res-again') : ''}${mb('ie', 'data-a="home" aria-label="ホームへ"', 'res-home is-low')}${app.room ? mb('isu', 'data-a="room" aria-label="部屋"', `res-room${half ? ' is-low' : ''}`) : ''}${rest ? btn(pic('kyukei'), mmss(rest), 'data-a="rest" aria-label="休憩"', 'res-rest') : ''}</div>
      ${extra.length ? `<ul class="res-extra">${extra.map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.value)}</b></li>`).join('')}</ul>` : ''}
      <ol class="res-rows">${rowsHtml(s, st, app)}</ol>
    </div>
  </div>`;
  el.querySelector('[data-a="room"]')?.addEventListener('click', () => app.go('room'));
  el.querySelector('[data-a="rest"]')?.addEventListener('click', () => app.rest.solo(rest), { once: true });
  el.querySelector('[data-a="home"]')?.addEventListener('click', () => app.go('home')); // 親指の届く所に1つだけ
  el.querySelector('[data-a="again"]')?.addEventListener('click', (e) => {
    app.cover = paw(mid(/** @type {HTMLElement} */ (e.currentTarget).firstElementChild), half?.step.color || color);
    app.again.go(st.flow);
  }, { once: true });
  // 計測した行の秒を直して確定する欄（計測の行があった時だけ）
  const rowsEl = /** @type {HTMLElement|null} */ (el.querySelector('.res-rows'));
  if (rowsEl) mountMeasure(rowsEl, app, st);
  const drawLearn = rowsEl ? mountLearn(rowsEl, app, st.run) : () => {}; // 実測で秒が変わった行
  // 止めていた時間を聞く欄。入れる／入れないを変えたら、合計・差・行の秒・秒が変わった行を書き直す
  const sumEl = /** @type {HTMLElement} */ (el.querySelector('.res-sum'));
  const ready = mountGot(sumEl, app, st.run); // 今回出た素材（2027-01-01）
  if (ready) el.querySelector('.res-room')?.insertAdjacentHTML('beforeend', seal('niku', 's')); // 作れる家具がある
  offStops = mountStops(sumEl, app, st, () => {
    const now = stopSummary(app.store.get('last') || st);
    /** @type {HTMLElement} */ (sumEl.querySelector('.res-act')).textContent = took(now.actual);
    if (rowsEl) rowsEl.innerHTML = rowsHtml(now, st, app);
    drawLearn();
  });
  // 部品が後から行を足す（電験の実際に解いていた分など）：測り直しを頼み、届いたら行だけ書き直す
  const drawExtra = () => {
    const rows = rowsOf(app.store.get('last') || st);
    let ul = el.querySelector('.res-extra');
    if (!rows.length) return;
    if (!ul) { ul = document.createElement('ul'); ul.className = 'res-extra'; rowsEl?.before(ul); }
    ul.innerHTML = rows.map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.value)}</b></li>`).join('');
  };
  offRows = app.bus.on('rows', drawExtra);
  app.slotParts('result.row').forEach((p) => { try { p.mod.refresh?.(st); } catch { /* 測れなくても結果は出す */ } });
  offEnter = enter(el, pal);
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

let offEnter = () => {};
let offQuit = () => {};
let offRows = () => {};
let offStops = () => {};
export function unmount() { offEnter(); offQuit(); offRows(); offStops(); offStops = () => {}; }
