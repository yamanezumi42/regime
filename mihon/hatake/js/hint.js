// 光る指のお手本：1回だけ演じる。触ったらすぐ消える。しばらく何もしない時だけ、もう1度
'use strict';
(() => {
  const N = H.hint = { on: false }; let pts = null, t = 0, idle = 0, make = null, wait = 1, done = 0, hooks = null;
  /** make()＝[{t,x,y,d}]（d＝押している）。wait 秒後に1回。あとは 8 秒何もしない時 */
  N.set = (fn, w = 0.5, h = null) => { N.stop(); make = fn; wait = w; idle = 0; done = 0; hooks = h; };
  N.clear = () => { N.stop(); make = null; };
  N.stop = () => { if (!N.on) return; N.on = false; pts = null; H.$('hint').style.opacity = 0; if (hooks && hooks.end) hooks.end(); };
  N.touch = () => { N.stop(); idle = 0; done = Math.max(done, 1); };
  N.step = (dt) => {
    if (!N.on) { if (!make || N.hold) return; idle += dt; if (idle > (done ? 8 : wait)) { pts = make(); t = 0; N.on = true; idle = 0; done++; } return; }
    t += dt; const end = pts[pts.length - 1].t; if (t > end + 0.35) { N.stop(); return; }
    let i = 0; while (i < pts.length - 2 && pts[i + 1].t < t) i++; const a = pts[i], b = pts[i + 1], k = H.clamp((t - a.t) / (b.t - a.t || 1), 0, 1), e = k * k * (3 - 2 * k), x = H.lerp(a.x, b.x, e), y = H.lerp(a.y, b.y, e), d = b.d;
    const el = H.$('hint'); el.style.opacity = Math.min(1, t * 6, (end + 0.35 - t) * 5).toFixed(2); el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    el.lastElementChild.style.transform = d ? 'scale(.9)' : 'translate(7px,9px) rotate(7deg)'; el.firstElementChild.style.opacity = d ? 0.9 : 0; if (d && Math.random() < 0.5) H.fx.add('mote', x, y, 0, 0, { g: 0, life: 0.5, s: 1.3, va: 0 });
    if (hooks && hooks.step) hooks.step(t, x, y, d);
  };
})();
