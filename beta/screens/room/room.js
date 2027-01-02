// @ts-check
// リュズの部屋（下のタブ・2027-01-01 本人）：上に部屋、下に板（家具・プレゼント・アルバム・手紙＝board.js）。
// まだ無い家具は薄い影、作ると本物になり、リュズが喜ぶ。中身と決まり＝app/room.js・core/room.js、表＝data/room.json。
import { boxOf, isNight } from '../../core/room.js';
import { face, esc } from '../../ui/kit.js';
import { loadWords } from '../ryuz/pics.js';
import { mountBoard } from './board.js';
import { makeDrag } from './drag.js';
import { makeLive } from './live.js';
import { makeNap } from './nap.js';
import { mountRest } from './rest_bar.js';

let stop = () => {};

/** 押せる所＝絵の見えている範囲（余白は押せない） */
const hitStyle = (p) => { const [a, b, c, d] = p.box; const l = p.flip ? 1 - c : a; return `left:${l * 100}%;top:${b * 100}%;width:${(c - a) * 100}%;height:${(d - b) * 100}%`; };

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const { room } = app;
  if (!room) { app.go('home'); return; }
  room.settle();
  const { series } = room;
  el.innerHTML = `
  <div class="rm">
    <div class="k-world rm-world"><div class="rm-stage" data-ui="regime/room/stage" style="aspect-ratio:${series.ratio.join('/')}">
      <img class="rm-bg" src="img/room/${series.id}/bg.webp" alt="">
      ${series.pieces.map((p) => `<div class="rm-p${p.on === 'flat' ? ' is-flat' : ''}${p.glow ? ' is-glow' : ''}" data-p="${p.id}"><img class="${p.flip ? 'is-flip' : ''}" src="${room.img(p)}" alt="${esc(p.name)}" draggable="false"><i data-hit="${p.id}" style="${hitStyle(p)}"></i></div>`).join('')}
      <div class="rm-rz"></div>
    </div></div>
    <div class="k-board rm-board"></div>
  </div>`;
  const q = (s) => /** @type {HTMLElement} */ (el.querySelector(s));
  const stage = q('.rm-stage');
  const rzEl = q('.rm-rz');
  const box = new Map(series.pieces.map((p) => [p.id, q(`[data-p="${p.id}"]`)]));
  /** @type {any} */
  let rz = null;
  let gone = false;
  /** @type {any} */
  let life = null;

  const style = (e, b) => { e.style.left = `${b.left}%`; e.style.top = `${b.top}%`; e.style.width = `${b.width}%`; e.style.zIndex = String(b.z); };
  const atOf = (p) => room.doc().place[p.id] || { x: p.at[0], y: p.at[1] };

  const drag = makeDrag(stage, { pieces: series.pieces, ratio: series.ratio, floor: series.floor, atOf, made: (p) => !!room.doc().made[p.id],
    paint: (p, b) => style(box.get(p.id), b), drop: (p, x, y) => { room.put(p, x, y); life?.visit(p, { x, y }, 700); } });

  function draw() {
    const doc = room.doc();
    for (const p of series.pieces) {
      const e = /** @type {HTMLElement} */ (box.get(p.id));
      if (drag.held !== p.id) style(e, boxOf(p, atOf(p), series.ratio));
      e.classList.toggle('is-none', !doc.made[p.id]);
    }
    life?.follow();
    q('.rm-move').hidden = !series.pieces.some((p) => doc.made[p.id]);
  }

  /** 作った瞬間：影から本物が跳ねて出る・光る・リュズが喜ぶ */
  function made(p) {
    const e = /** @type {HTMLElement} */ (box.get(p.id));
    (document.getElementById('app') || el).scrollTo({ top: 0, behavior: 'smooth' });
    e.classList.add('is-new');
    e.insertAdjacentHTML('beforeend', `<div class="rm-ray"></div>${Array.from({ length: 8 }, (_, i) => `<svg class="rm-star" style="--r:${i * 45}deg;--d:${(i % 3) * 60}ms" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1c1 7 4 10 11 11-7 1-10 4-11 11C11 16 8 13 1 12 8 11 11 8 12 1z"/></svg>`).join('')}`);
    app.audio.unlock();
    app.audio.play([{ names: ['sfx:pi', 'sfx:pi', 'sfx:pon'], drop: false }]);
    life?.call(); // 寝ていても、起きて喜ぶ
    setTimeout(() => { if (!gone) rz?.cheer(); }, 420);
    life?.visit(p, atOf(p), 3600);
    setTimeout(() => { e.classList.remove('is-new'); e.querySelectorAll('.rm-ray, .rm-star').forEach((x) => x.remove()); }, 2200);
  }

  const world = q('.rm-world');
  world.onclick = (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest('.rm-nap')) life?.poke();
  };
  const board = mountBoard(q('.rm-board'), app, made);
  const mv = q('.rm-move'); // 模様替えのボタンは下の板の右上の角（部屋の家具に重ねない）
  mv.addEventListener('click', () => { const on = drag.toggle(); mv.setAttribute('aria-pressed', String(on)); mv.classList.toggle('is-on', on); mv.innerHTML = face(on ? 'ok' : 'ugoku'); });

  const off = app.bus.on('room', draw);
  draw();
  const r = series.ryuz;
  const fit = () => { rzEl.style.width = `${r.w * 100}%`; rzEl.style.setProperty('--rz-fig', `${Math.round(stage.clientWidth * r.w)}px`); life?.fit(); };
  const ro = new ResizeObserver(fit);
  ro.observe(stage);
  rzEl.style.left = `${(r.at[0] - r.w / 2) * 100}%`;
  rzEl.style.bottom = `${(1 - r.at[1] - 0.01) * 100}%`;
  fit();
  /** @type {any} */
  let words = null;
  if (app.flags.ryuz !== false && app.settings.ryuz !== false) {
    Promise.all([import('../ryuz/perch.js'), loadWords()]).then(([m, w]) => { words = w; return m.perch(rzEl, null, 'room', () => {}, w.made); })
      .then((x) => {
        if (gone) { x.stop(); return; }
        rz = x;
        life = makeLive(rzEl, stage, { perch: x, home: r.at, words, ratio: series.ratio,
          nap: makeNap((p) => /** @type {HTMLElement} */ (box.get(p.id)), (p, f) => `img/room/${series.id}/${p.rest.img}_${f}.webp`),
          night: () => { const d = new Date(app.clock.now()); return isNight(d.getHours() * 60 + d.getMinutes(), app.schedule?.bedtime); },
          spots: () => series.pieces.filter((p) => room.doc().made[p.id]).map((p) => ({ p, at: atOf(p) })) });
      }).catch((e) => console.warn('ryuz', e));
  }
  const offRest = mountRest(world, app, () => life?.call(words?.back?.[0], 9000)); // 休憩の間に開いた時
  room.sync.pull().then(() => { room.settle(); return room.sync.flush(); });
  stop = () => { gone = true; off(); offRest(); drag.stop(); life?.stop(); ro.disconnect(); rz?.stop(); room.sync.flush(); board.stop(); stop = () => {}; };
}

export function unmount() { stop(); }
