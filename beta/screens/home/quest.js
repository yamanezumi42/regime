// @ts-check
// ホームのデイリーの入口（宝箱・進み・数）と、立っているフミ。app.osewa がある時だけ（flags.js の osewa）。押すとポップアップ（daily.js）。
// 新しく済んだ物がある時は、ホームに戻ると自分で開く（2027-01-02 本人）。流れの途中・始める所・ほかの板が出ている間は開かない。
import { pic, seal } from '../../ui/kit.js';
import { openDaily, freshOf } from './daily.js';

/** この起動で取りに行った思い出の絵 */
const warmed = new Set();

/** @param {HTMLElement} host 入口を置く所 @param {HTMLElement} stand フミが立つ所 @param {any} app */
export function mountQuest(host, stand, app) {
  const { osewa } = app;
  if (!osewa) return { stop() {} };
  let t = 0;
  /** @type {ReturnType<typeof openDaily> | null} */
  let pop = null;
  stand.innerHTML = pic(`img/friend/${osewa.friend().id}/common_a.webp`);

  function draw() {
    const d = osewa.day();
    const n = d.quests.length || 1;
    const ready = freshOf(app, 'chest').length > 0; // 開けられる宝箱がある
    host.innerHTML = `<button class="dq-go k-push" data-ui="regime/home/daily-go" aria-label="デイリー ${d.filled}/${n}"><i>${pic('takara_tozi')}${ready ? seal('niku', 's') : ''}</i><span><b>デイリー<small>${d.filled}/${n}</small></b><u style="--n:${d.filled / n}"></u></span></button>`;
  }
  function open() {
    if (!pop) pop = openDaily(app, () => { pop = null; draw(); });
  }
  /** まだ見せていない、今日済んだ物があれば開く */
  function look() {
    osewa.seen(osewa.news().filter((n) => n.kind === 'quest' && n.day !== app.today()).map((n) => n.id)); // 前の日の分は黙って済ませる
    const st = app.session?.state;
    if (pop || (st && !st.done) || !freshOf(app, 'quest').length) return;
    if (document.querySelector('.k-sheet, .k-cover, .one.is-busy')) soon(); else open();
  }
  const soon = () => { clearTimeout(t); t = window.setTimeout(look, 500); };
  /** もらったばかりの思い出の絵を、見る前に取っておく（電波なしなら、見た時にまた取る） */
  const warm = () => {
    const ids = new Set(osewa.news().filter((n) => n.kind === 'memory').map((n) => n.pic));
    for (const m of osewa.memories()) if (ids.has(m.id) && !warmed.has(m.id)) { warmed.add(m.id); [m.thumb, m.img].forEach((u) => { new Image().src = u; }); }
  };
  host.onclick = open;
  draw();
  warm();
  if (app.wantDaily) { app.wantDaily = false; t = window.setTimeout(open, 60); } else soon(); // 部屋の「デイリー」から来た時はそのまま開く
  const off = app.bus.on('osewa', () => { draw(); warm(); if (pop) pop.more(); else soon(); });
  return { stop() { clearTimeout(t); off(); host.onclick = null; } };
}
