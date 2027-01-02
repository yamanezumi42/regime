// @ts-check
// デイリーのポップアップ（2027-01-02 本人）：今日の分8つと宝箱3つ。左下でフミが話し、まだ押していない分にはんこが1つずつ降りる（ui/stamp.js）。
// 開くのは quest.js（ホームの入口を押した時・新しく済んだ物がある時）。計算と知らせ＝app/osewa.js。フミの言葉＝data/friends.json の say。
import { pic, seal, mark, say } from '../../ui/kit.js';
import { hop, nope, go, mid, fly, ring, calm, E_BACK } from '../../ui/move.js';
import { openSheet } from '../../ui/sheet.js';
import { stampAll } from '../../ui/stamp.js';

const COLOR = { teeth: 'r2', wash: 'r4', bath: 'r3', study: 'c3', protein: 'r7', med: 'r4', food: 'r5', room: 'r2' };
/** はんこの柄（friends.json の seals の id）→ 印 */
const SEAL = { paw: 'niku', letter: 's_letter', moon: 'tuki', gear: 's_gear', flower: 's_flower' };
export const sealMark = (id) => mark(SEAL[id] || 'niku');
/** 今日の、まだ見せていない知らせ */
export const freshOf = (app, kind) => app.osewa.news().filter((n) => n.kind === kind && n.day === app.today());
const sleep = (ms) => new Promise((r) => { setTimeout(r, calm() ? 0 : ms); });

/** @param {any} app @param {() => void} onClose @returns {{ more: () => void, close: () => void }} more＝開いている間に起きた事を見せる */
export function openDaily(app, onClose) {
  const { osewa } = app;
  const who = osewa.friend().id;
  const words = osewa.tables.friends.friends.find((f) => f.id === who)?.say || {};
  let gone = false;
  let playing = false;
  const sheet = openSheet(`<div class="dq-all"></div><div class="dq-pal"><div class="dq-fig">${pic(`img/friend/${who}/common_a.webp`)}${pic(`img/friend/${who}/common_ok.webp`)}</div>${say('', 'dq-say')}</div>`, {
    cls: 'dq-sheet', label: 'デイリー', ui: 'regime/home/daily',
    onClose() { gone = true; osewa.seen(freshOf(app, 'quest').map((n) => n.id)); onClose(); }, // 途中で閉じた分も、次に勝手に開かない
  });
  const q = (s) => /** @type {HTMLElement} */ (sheet.el.querySelector(s));
  const host = q('.dq-all');
  const fig = q('.dq-fig');
  fig.querySelectorAll('img').forEach((i) => { i.decoding = 'sync'; }); // 替わる時に1こま消えないように
  const at = (id) => /** @type {HTMLElement|null} */ (host.querySelector(`[data-q="${id}"]`));
  const talk = (list, n) => { const t = list?.[n % list.length]; if (t) { q('.dq-say').textContent = t; hop(q('.dq-say'), 0, 1.06); } };

  function draw() {
    if (gone || playing) return;
    const d = osewa.day();
    const wait = new Set(freshOf(app, 'quest').map((n) => n.q)); // まだ押していないはんこ
    const closed = new Set(freshOf(app, 'chest').map((n) => n.n));
    host.innerHTML = `
      <div class="dq">${d.quests.map((x) => `<button class="dq-i${x.filled ? ' is-full' : ''}${x.filled && !wait.has(x.id) ? ' is-done' : ''}" data-q="${x.id}" ${x.tap ? 'data-tap' : ''} aria-label="${x.name}"
        style="--n:${x.filled ? 1 : Math.min(1, x.n / x.need)};--b:var(--c-${COLOR[x.id] || 'r1'})"><span>${pic(app.icons.quest(x.id))}</span><i class="${d.seal ? '' : 'is-ok'}">${d.seal ? sealMark(d.seal) : mark('ok')}</i></button>`).join('')}</div>
      <div class="dq-box" style="--n:${d.filled / (d.quests.length || 1)}"><div class="dq-line"><i></i></div>${d.chests.map((c) => `<button class="k-push${closed.has(c.at) ? ' is-ready' : c.open ? ' is-open' : ''}" data-chest="${c.at}" aria-label="宝箱" style="--at:${c.at / (d.quests.length || 1)}">${pic(c.open && !closed.has(c.at) ? 'takara_ake' : 'takara_tozi')}${closed.has(c.at) ? seal('niku', 's') : ''}</button>`).join('')}</div>`;
  }

  const iconOf = (m) => (m === 'wrap' ? pic('tsutsumigami') : pic(app.room.icon(m)));
  /** もらった物が、下のタブの部屋へ飛ぶ */
  const fling = (got, from) => {
    const to = document.querySelector('.tab[href="#/room"] img');
    if (!to) return;
    Object.entries(got || {}).flatMap(([m, n]) => Array(Math.min(3, n)).fill(m)).slice(0, 4).forEach((m, i) => fly(iconOf(m), from, mid(to), () => hop(to, 0, 1.25), 0.42 + i * 0.06));
  };

  /** まだ見せていない分に、1つずつはんこを押す */
  async function play() {
    if (gone || playing) return;
    const list = freshOf(app, 'quest').filter((n) => at(n.q));
    if (!list.length) return;
    playing = true;
    talk(words.done, Math.max(0, osewa.day().filled - list.length));
    await sleep(480); // 板が上がりきって、言葉が読めてから
    await stampAll(list.map((n) => {
      const e = /** @type {HTMLElement} */ (at(n.q));
      const i = /** @type {HTMLElement} */ (e.querySelector('i'));
      return {
        at: i,
        press() {
          osewa.seen([n.id]);
          e.classList.add('is-done');
          go(i, [{ scale: 1.4 }, { scale: 0.9, offset: 0.5 }, { scale: 1 }], { d: 0.2 });
          go(e, [{ scale: 1 }, { scale: 0.92, offset: 0.3 }, { scale: 1.05, offset: 0.7 }, { scale: 1 }], { d: 0.3, e: 'ease-out' });
          setTimeout(() => { if (!gone) fling(n.got, mid(i)); }, calm() ? 0 : 220); // 跡が見えてから飛ばす
        },
      };
    }), { body: fig, off: () => gone });
    playing = false;
    if (gone) return;
    fig.classList.add('is-ok');
    setTimeout(() => fig.classList.remove('is-ok'), 1600);
    draw();
    host.querySelectorAll('.is-ready').forEach((b) => go(b, [{ rotate: '0deg', scale: 1 }, { rotate: '-9deg', scale: 1.16 }, { rotate: '8deg', scale: 1.16 }, { rotate: '-5deg', scale: 1.08 }, { rotate: '0deg', scale: 1 }], { d: 0.4 }));
    play(); // 押している間に増えた分
  }

  function open(b) {
    const n = Number(b.dataset.chest);
    const news = freshOf(app, 'chest').find((x) => x.n === n);
    if (!news) { nope(b); return; }
    const from = mid(b);
    osewa.seen([news.id]);
    draw();
    go(host.querySelector(`[data-chest="${n}"]`), [{ scale: 0.8 }, { scale: 1.3, offset: 0.35 }, { scale: 1 }], { d: 0.3, e: E_BACK });
    ring(from, 56);
    fling(news.got, from);
  }

  host.onclick = (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    const b = /** @type {HTMLElement|null} */ (t.closest('[data-q]'));
    if (b) { if (!(b.dataset.tap !== undefined && osewa.check(b.dataset.q))) hop(b, 0, 1.08); return; }
    const c = /** @type {HTMLElement|null} */ (t.closest('[data-chest]'));
    if (c && !playing) open(c);
  };
  draw();
  if (freshOf(app, 'quest').length) play(); else talk(words.open, osewa.day().filled);
  return { more() { draw(); play(); }, close: () => sheet.close() };
}
