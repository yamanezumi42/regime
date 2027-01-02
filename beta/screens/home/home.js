// @ts-check
// ホーム（SPEC §4-1 の1・2027-01-01 新しい見た目）。一番上の真ん中に今やる1つ（2027-01-02 本人）、その下に部屋の絵とリュズ（とフミ）、下の板にデイリーの入口・ほかの流れ・今日の流れの札。
// 札＝その日だけの流れ・途中でやめた流れ・「1つだけやる」の流れ。ふだんの流れは全部「ほかの流れ」の板（flows.js）。
// 札を押す＝始める前の画面・三角＝すぐ始める・左へなぞる＝隠す／削除。終わる時刻は始める前の画面で見る。
import { spanSec } from '../../core/select.js';
import { crossesBedtime } from '../../core/plan.js';
import { sew, mb, mark, face, disc } from '../../ui/kit.js';
import { spread, paw, mid, leave } from '../../ui/move.js';
import { esc, lenText } from '../fmt.js';
import { swWrap, attachSwipeDelete, HIDE_DEL } from '../swipe_del.js';
import { roomScene } from '../room/scene.js';
import { mountOne, nextOne } from './one.js';
import { mountQuest } from './quest.js';
import { openFlows } from './flows.js';

let timer = 0;
let offs = [];

/** 押した所から、流れの色が広がって始める前の画面へ */
export async function toStart(app, id, from) {
  await spread(from, app.routines.get(id)?.color || 'c1');
  app.go(`start?flow=${id}`);
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const short = new Set();
  /** @type {any} */
  let sw = null;
  el.innerHTML = `
  <div class="home">
    <div class="home-one"></div>
    <div class="k-world home-world"><div class="home-room"></div><div class="home-fumi"></div><div class="one-rz"></div></div>
    <div class="k-board">${sew}
      <div class="home-row"><div class="home-quest"></div><button class="home-more k-push" data-ui="regime/home/more-flows" data-a="flows">${mark('masu')}一覧</button></div>
      <main class="home-cards" data-ui="regime/home/cards"></main>
    </div>
  </div>`;
  const q = (s) => /** @type {HTMLElement} */ (el.querySelector(s));
  const box = q('.home-cards');
  const scene = () => { const h = roomScene(app), b = q('.home-room'); if (b.dataset.k !== h) { b.dataset.k = h; b.innerHTML = h; } };
  scene();
  const one = app.flags?.one !== false ? mountOne(q('.home-one'), q('.one-rz'), app) : null;
  const quest = mountQuest(q('.home-quest'), q('.home-fumi'), app);
  el.firstElementChild?.classList.toggle('has-quest', !!app.osewa);
  offs.push(() => one?.stop(), () => quest.stop());
  // 部屋の絵の幅と高さ（字の大きさで割った px）を css へ。リュズ・フミ・吹き出しの大きさと場所が決まる
  const world = q('.home-world');
  const fit = () => {
    const c = getComputedStyle(world), w = parseFloat(c.width), h = parseFloat(c.height);
    if (!w || !h) return;
    world.style.setProperty('--w', `${w}px`);
    world.style.setProperty('--h', `${h}px`);
    world.classList.toggle('is-narrow', w <= 325);
    world.classList.toggle('is-tiny', w <= 270);
  };
  // 下に続きがあれば印を付ける（右上の歯車が一緒に上へ行くのは header.js）
  const roll = el.closest('#app');
  const lift = () => {
    if (!roll) return;
    el.firstElementChild?.classList.toggle('is-more', roll.scrollHeight - roll.scrollTop - roll.clientHeight > 4);
  };
  const eye = new ResizeObserver(() => { fit(); lift(); });
  eye.observe(world);
  eye.observe(q('.k-board'));
  roll?.addEventListener('scroll', lift, { passive: true });
  offs.push(() => { eye.disconnect(); roll?.removeEventListener('scroll', lift); });

  /** ホームに札で出す流れか */
  const onCard = (r, lead) => r.day || r.id === lead || !!app.again?.get(r.id);
  const draw = () => {
    const now = app.clock.now();
    let lead = '', top = ''; // top＝上の大きい「続きから」に出ている流れ
    try { const n = nextOne(app); lead = n?.id || ''; if (one && n?.half) top = lead; } catch { /* 選べない時は札だけ */ }
    const cards = [...app.routines.values()].filter((r) => r.home && !app.hiddenToday?.(r.id) && onCard(r, lead)).map((r) => {
      const cut = app.again?.get(r.id);
      const anew = !!cut && r.id === top; // 続きは上の大きいボタンにある：この札は「最初から」だけ
      const half = anew ? null : cut; // 途中でやめた続き：残りの時間と、ボタン2つ
      const isShort = short.has(r.id);
      const steps = app.stepsOf(r.id, { short: isShort });
      const { min, max } = half ? { min: half.all / 1000, max: half.all / 1000 } : spanSec(steps);
      const more = half ? 0 : app.rest?.sec(steps, r.id) || 0; // 休憩も入れた長さ（始める前の画面と同じ）。計算するのは札に出す流れだけ
      const cross = !half && crossesBedtime(now + (max + more) * 1000, now, app.schedule.bedtime);
      return { r, steps, min: min + more, max: max + more, half, anew, isShort, showShort: !cut && (isShort || (cross && app.hasShort(r.id))) };
    }).filter((c) => c.steps.length);
    box.innerHTML = cards.map(({ r, min, max, half, anew, isShort, showShort }) => swWrap(r.id, `
      <section class="card k-row k-push ${isShort ? 'is-short' : ''}" data-open="${esc(r.id)}" data-ui="regime/home/card" data-ui-key="${esc(r.id)}">
        ${disc(app.icons.flow(r.id, r), { z: 44, color: r.color || 'c1' })}
        <div class="k-name"><b class="card-name">${esc(r.name)}</b><small>${anew ? '最初から ' : half ? '続きから ' : ''}<span class="card-total">${lenText(min, max)}</span></small></div>
        ${showShort ? `<button class="k-mb k-push card-short" data-short="${esc(r.id)}" aria-pressed="${isShort}" aria-label="短い版">${face('tuki')}</button>` : ''}
        ${half || anew ? mb('kaeru', `data-flow="${esc(r.id)}" aria-label="最初から"`, 'card-start is-low') + (half ? mb('play', `data-again="${esc(r.id)}" aria-label="続きから"`, 'card-again') : '')
          : mb('play', `data-flow="${esc(r.id)}" data-ui="regime/home/start" data-ui-key="${esc(r.id)}" aria-label="START"`, 'card-start')}
        ${app.flags?.edit === false ? '' : `<a class="k-mb card-more" href="#/edit/${esc(r.id)}" aria-label="編集">${mark('pen')}</a>`}
      </section>`, 'card-sw', HIDE_DEL)).join('');
    sw?.restore();
  };
  draw();
  fit();

  const colorOf = (id) => app.stepsOf(id)[0]?.color || app.routines.get(id)?.color || 'c1';
  el.onclick = (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    const b = /** @type {HTMLElement|null} */ (t.closest('[data-flow],[data-again],[data-short],[data-a="flows"],a'));
    const d = b?.dataset || {};
    if (d.short) { if (short.has(d.short)) short.delete(d.short); else short.add(d.short); draw(); return; }
    if (d.a === 'flows') { openFlows(app, (id, from) => toStart(app, id, from)); return; }
    if (d.flow) { app.cover = paw(mid(b), colorOf(d.flow)); app.startFlow(d.flow, short.has(d.flow)); return; }
    if (d.again) { app.cover = paw(mid(b), app.again.get(d.again)?.step.color || colorOf(d.again)); app.again.go(d.again); return; }
    if (b) return;
    const c = /** @type {HTMLElement|null} */ (t.closest('[data-open]'));
    if (c) toStart(app, c.dataset.open, mid(c.querySelector('.k-disc')));
  };
  // 札を左へなぞる＝非表示（今日だけ）・削除（ずっと・データは消さない）（2026-12-22 本人）。指を置いている間は描き直しを待たせる
  const gone = (id, f) => leave([...box.querySelectorAll('.sw')].find((w) => /** @type {HTMLElement} */ (w).dataset.sw === id), f);
  sw = attachSwipeDelete(box, (id, a) => gone(id, () => { if (a === 'hide') app.hideToday?.(id); else app.removeHome?.(id); }));
  let later = 0;
  const redraw = () => { if (sw?.busy()) { clearTimeout(later); later = window.setTimeout(redraw, 250); return; } draw(); one?.draw(); };
  offs.push(sw, () => clearTimeout(later), () => { el.onclick = null; });
  timer = window.setInterval(() => { one?.draw(); }, 15000);
  offs.push(app.bus.on('data', redraw), app.bus.on('room', scene));
}

export function unmount() { clearInterval(timer); offs.forEach((f) => f()); offs = []; }
