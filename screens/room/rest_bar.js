// @ts-check
// 休憩の間だけ部屋を開く（2027-01-01）：上に残り時間と戻るボタン。0秒になったら自動で実行の画面へ戻る。時間の進みは実行と同じ session が持つ。
import { REST_END_MS } from '../../core/rest.js';
import { mark, pic } from '../../ui/kit.js';
import { leftText } from '../fmt.js';

/** 流れの途中か（途中なら、休憩の行の間だけ部屋を開けられる） */
export const inRun = (app) => !!app.session?.state && !app.session.state.done;
export const canOpen = (app) => !inRun(app) || !!app.session.view()?.step?.rest;

/** @param {HTMLElement} world 部屋の絵の枠 @param {any} app @param {() => void} soon 残り10秒になった時 @returns {() => void} 止める */
export function mountRest(world, app, soon) {
  if (!inRun(app)) return () => {};
  const b = document.createElement('button');
  b.className = 'rm-back';
  b.setAttribute('aria-label', '戻る');
  b.innerHTML = `${mark('mae')}${pic('kyukei')}<b></b>`;
  b.addEventListener('click', () => app.go('run'));
  world.append(b);
  const num = /** @type {HTMLElement} */ (b.querySelector('b'));
  let told = false;
  const tick = () => {
    app.session.frame();
    const w = app.session.view();
    if (!w || w.done || !w.step.rest) { stop(); app.go('run'); return; }
    num.textContent = leftText(w.left);
    b.classList.toggle('is-soon', w.left <= REST_END_MS);
    if (!told && w.left <= REST_END_MS) { told = true; soon(); }
  };
  const vis = () => { if (document.visibilityState === 'visible') app.audio.onVisible(); else app.session.hidden(); };
  const timer = window.setInterval(tick, 200);
  const stop = () => { clearInterval(timer); document.removeEventListener('visibilitychange', vis); };
  document.addEventListener('visibilitychange', vis);
  tick();
  return stop;
}
