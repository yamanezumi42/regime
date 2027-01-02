// @ts-check
// ホームの一番上「1つだけやる」（2027-01-01 本人「一番助けてほしいのは始める前」）。
// 画面の一番上の真ん中に、始める流れの絵と名前・ボタン1個を大きく、最初の行（途中なら今の行）と長さを小さく出す（2027-01-02 本人「今やることだけを目立たせてほしい」）。リュズはその下の部屋。押すとその流れが始まり、1行終わっても何も聞かずに続く。25分くらいの切れ目でだけ「続ける」「終了」を選ぶ（core/ask.js）。
// 合計の時間は出さない（下のカードにある）。出す物が無い時はリュズだけ。選び方＝core/pick.js。大元のスイッチ＝flags.js の one。
import { pickFlow } from '../../core/pick.js';
import { remainingMs } from '../../core/runner.js';
import { liveRuns } from '../../core/fix.js';
import { btn, disc } from '../../ui/kit.js';
import { paw, mid } from '../../ui/move.js';
import { mmss, leftText, esc } from '../fmt.js';

/** 今出す1つ：{ id, step, sec, live } か null（live＝やりかけ） */
export function nextOne(app) {
  const st = app.session?.state;
  const now = app.clock.now();
  if (st && !st.done) {
    const step = st.steps[st.idx];
    return { id: st.flow, step, sec: step.measure ? '' : leftText(remainingMs(st, now)), live: true };
  }
  const shown = [...app.routines.values()].filter((r) => r.home && !app.hiddenToday?.(r.id));
  const half = app.again?.list().find((h) => shown.some((r) => r.id === h.id)); // 途中でやめた流れの続きが先（2027-01-01）
  if (half) return { id: half.id, step: half.step, sec: half.step.measure ? '' : leftText(half.left), live: false, half: true };
  const flows = shown.map((r) => ({ r, steps: app.stepsOf(r.id) }));
  const hit = pickFlow({ flows, all: app.routines, runs: liveRuns(app.history.runs()), now, bedtime: app.schedule?.bedtime,
    tags: app.planOf(app.today()).tags, tagDefs: app.schedule?.tags });
  return hit && { ...hit, sec: hit.step.measure ? '' : mmss(hit.step.sec), live: false };
}

/** 秒の字：ちょうどの分は「25分」、ほかは秒まで */
const lenOf = (sec) => (sec >= 60 && sec % 60 === 0 ? `${sec / 60}分` : mmss(sec));

/** @param {HTMLElement} host 名前とボタンの所 @param {HTMLElement} rzEl リュズの所 @param {any} app */
export function mountOne(host, rzEl, app) {
  host.classList.add('one');
  host.dataset.ui = 'regime/home/one';
  /** @type {any} */
  let cur = null;
  let key = '';
  let busy = false;
  let gone = false;
  /** @type {any} */
  let rz = null;

  async function start(b) {
    if (busy || !cur) return;
    busy = true;
    host.classList.add('is-busy');
    try {
      app.cover = paw(mid(b), cur.step.color || 'c1');
      if (cur.live) { app.audio.unlock(); await app.cover; app.cover = null; app.session.resume(); app.go('run'); } else if (cur.half) await app.again.go(cur.id); else await app.startFlow(cur.id, false, null, true);
    } finally { busy = false; host.classList.remove('is-busy'); }
  }

  function draw() {
    if (gone || busy) return;
    try { cur = nextOne(app); } catch (e) { console.warn('one', e); cur = null; }
    const k = cur ? [cur.id, cur.step.addr, cur.step.name, cur.sec, cur.half, cur.live].join('|') : '-';
    rz?.turn(cur?.step, cur ? 'home' : 'idle');
    if (k === key) return;
    key = k;
    const on = !!(cur?.half || cur?.live); // 途中の流れ＝「続きから」
    const len = cur && cur.sec && !cur.half && !cur.live ? lenOf(cur.step.sec) : cur?.sec;
    const flow = cur && app.routines.get(cur.id); // 主役＝何の流れか。最初の行は下に小さく（2027-01-02 本人「これ今から何やるかわからんやん」）
    const title = (flow?.name || cur?.step.name || '').replace(/（\d{1,2}\/\d{1,2}）$/, ''); // その日だけの流れの日付は出さない（今日の分しか出ない）
    host.innerHTML = cur ? `
      <div class="one-row">${disc(app.icons.flow(cur.id, flow), { z: 96, color: flow?.color || 'c1' })}<h2 class="one-name ${title.length > 8 ? 'is-long' : ''}" data-ui="regime/home/one-name">${esc(title)}</h2>
        <div class="one-step">${disc(app.icons.row(cur.step), { z: 30, color: cur.step.color || 'c1' })}<span>${esc(cur.step.name)}</span>${len ? `<b class="one-sec">${len}</b>` : ''}</div></div>
      ${btn('play', on ? '続きから' : 'START', `data-ui="regime/home/one-go" data-one="${esc(cur.id)}"`, 'big wide one-go')}` : '';
    host.querySelector('button')?.addEventListener('click', (e) => { e.stopPropagation(); start(/** @type {HTMLElement} */ (e.currentTarget).firstElementChild); });
  }
  draw();
  if (app.flags.ryuz !== false && app.settings.ryuz !== false) {
    // 切の時は、計算（core/ryuz.js）も絵も読まない
    import('../ryuz/perch.js').then((m) => m.perch(rzEl, cur?.step, cur ? 'home' : 'idle'))
      .then((r) => { if (gone) r.stop(); else { rz = r; r.turn(cur?.step, cur ? 'home' : 'idle'); } }).catch((e) => { console.warn('ryuz', e); });
  }
  return { draw, stop() { gone = true; rz?.stop(); rz = null; } };
}
