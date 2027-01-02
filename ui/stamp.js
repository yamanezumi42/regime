// @ts-check
// はんこを押す動き（2027-01-02 本人「手とかなしで普通にハンコ、ポンポンポンって」）。はんこだけが上から降りて、押して、離れると跡が残る。1つずつ続けて押す（1つ0.45秒くらい）。
import { H, pic } from './kit.js';
import { go, calm, ring } from './move.js';

/** はんこの絵（img/icon/hanko_dougu）の底の真ん中（絵に対する割合）・底がまっすぐ当たる傾き */
const ART = { x: 0.46, y: 0.82, tilt: -14 };
const wait = (a) => (a ? a.finished.catch(() => {}) : Promise.resolve());
let busy = Promise.resolve();

/**
 * @param {{ at: Element, press: () => void }[]} list 跡の残る所と、押した瞬間にする事（跡を出すのはこの中）
 * @param {{ body?: Element | null, off?: () => boolean }} [o] body＝そばにいるフミ（押すたびに小さく弾む）・off＝画面を離れた・板を閉じたら true
 */
export function stampAll(list, o = {}) {
  busy = busy.then(() => run(list, o)).catch((e) => { console.error(e); });
  return busy;
}

async function run(list, { body, off = () => false }) {
  if (!list.length || off()) return;
  if (calm()) { list.forEach((x) => x.press()); return; }
  const e = H(`<div class="k-hanko">${pic('hanko_dougu')}</div>`);
  e.style.transformOrigin = `${ART.x * 100}% ${ART.y * 100}%`;
  e.style.opacity = '0';
  document.body.append(e);
  try {
    await e.querySelector('img')?.decode().catch(() => {});
    for (const { at, press } of list) {
      if (off() || !at.isConnected) break;
      const r = at.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const w = Math.max(70, Math.min(112, r.width * 1.9));
      const top = Math.min(w * 1.1, Math.max(w * 0.5, y - w * 0.8)); // 降り始めの高さ。上の端の近くでは低くする（画面の外から来ると見えない）
      e.style.setProperty('--w', `${w}px`);
      e.style.margin = `${-w * ART.y}px 0 0 ${-w * ART.x}px`;
      const T = (up, turn, s = 1) => `translate(${x}px,${y - up}px) rotate(${ART.tilt + turn}deg) scale(${s})`;
      await wait(go(e, [{ transform: T(top, 16, 1.1), opacity: 0 }, { transform: T(top * 0.8, 12, 1.08), opacity: 1, offset: 0.4 }, { transform: T(0, 0), opacity: 1 }], { d: 0.2, e: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' }));
      if (off()) break;
      press();
      go(body, [{ transform: 'none' }, { transform: 'translateY(3px) scale(1.03,.95)', offset: 0.35 }, { transform: 'none' }], { d: 0.26, e: 'ease-out' });
      ring([x, y], r.width * 0.9);
      await wait(go(e, [{ transform: T(0, 0), opacity: 1 }, { transform: T(-1, 0, 0.97), opacity: 1 }], { d: 0.08, fill: 'both' })); // 押したまま
      await wait(go(e, [{ transform: T(0, 0), opacity: 1 }, { transform: T(top * 0.55, 10), opacity: 0 }], { d: 0.16, fill: 'both' }));
    }
  } finally { e.remove(); }
}
