// よつあし（左下にすわる・首輪が光る）とリュズ（くわを直す）、抜けたくわの頭、まわりの枝や石
'use strict';
(() => {
  const A = H.act = { glow: 0.25, want: 0.25 }; let hop = null, mt = 0;
  const hopTo = (h, n = 1) => { hop = { t: 0, h, n }; };
  A.joy = (sec = 0.9) => { const e = H.$('cat'); e.classList.add('joy'); hopTo(16, 2); const id = A.jid = (A.jid || 0) + 1; H.after(sec, () => { if (A.jid === id) e.classList.remove('joy'); }); };
  A.start = () => hopTo(20);
  A.nod = () => { if (!hop) hopTo(5); };
  A.step = (dt) => {
    A.glow += (A.want - A.glow) * Math.min(1, dt * 9); let y = 0, sq = 1 + Math.sin(H.t * 2.1) * 0.012;
    if (hop) { hop.t += dt; const k = hop.t / 0.3; if (k >= hop.n) hop = null; else { const u = k % 1; y = -Math.sin(u * Math.PI) * hop.h; sq += Math.cos(u * 2 * Math.PI) * -0.035; } }
    H.$('cat').style.transform = `translate3d(0,${y.toFixed(1)}px,0) scale(${(2 - sq).toFixed(3)},${sq.toFixed(3)})`;
    H.catGlow.style.opacity = (A.glow + Math.sin(H.t * 4) * 0.05).toFixed(2);
    const T = H.tool; A.want = T.kind ? (T.down ? 1 : 0.55) : 0.25;
    if (T.kind && (mt += dt) > (T.down ? 0.07 : 0.2)) { mt = 0; const p = H.draw.grip(); H.fx.mote(H.catN.x, H.catN.y, p[0], p[1]); }
  };
  // リュズ
  const ry = () => H.$('ryuz'); A.pose = (n) => [...ry().children].forEach((c, i) => c.classList.toggle('on', i === n));
  A.come = () => { A.pose(1); H.tween(0.42, (k) => { const e = H.back(k); ry().style.transform = `translate3d(${((1 - e) * 190).toFixed(1)}px,${(-Math.abs(Math.sin(k * 9)) * 7 * (1 - k)).toFixed(1)}px,0)`; }); };
  A.leave = () => H.tween(0.4, (k) => { ry().style.transform = `translate3d(${(k * k * 190).toFixed(1)}px,${(-Math.abs(Math.sin(k * 9)) * 6).toFixed(1)}px,0)`; });
  A.bump = (h = 8) => H.tween(0.24, (k) => { ry().style.transform = `translate3d(0,${(-Math.sin(k * Math.PI) * h).toFixed(1)}px,0) scale(1,${(1 - Math.sin(k * 6.283) * 0.03).toFixed(3)})`; });
  A.say = (s, sec) => { const e = H.$('say'); e.textContent = ''; s.split('|').forEach((x, i) => { if (i) e.append(document.createElement('br')); e.append(x); }); e.className = 'on'; H.after(sec, () => { e.className = ''; }); };
  // 抜けた頭
  const B = A.head = { on: false, x: 0, y: 0, a: 0, rest: false }; let call = 0;
  const show = () => { H.$('head').style.transform = `translate3d(${(B.x - 39).toFixed(1)}px,${(B.y - 50).toFixed(1)}px,0) rotate(${B.a.toFixed(2)}rad) scale(${(1 + (B.rest ? Math.max(0, Math.sin(call * 6)) * 0.09 : 0)).toFixed(3)})`; };
  A.pop = (x, y, tx, ty) => {
    const e = H.$('head'); e.style.width = '78px'; e.style.opacity = 1; Object.assign(B, { on: true, rest: false }); call = 0;
    const up = 120, a1 = (tx > x ? 1 : -1) * (6.283 + 1.45); // 1回転半して、横だおしで止まる
    H.tween(0.52, (k) => { B.x = H.lerp(x, tx, k * 0.8); B.y = H.lerp(y - 40, ty, k) - Math.sin(k * Math.PI) * up; B.a = a1 * k * 0.72; show(); }, () => {
      H.snd.koro(1); H.fx.puff(B.x, B.y + 14, 2); H.fx.clods(B.x, B.y + 12, 3, 'dry', 0.6); const x1 = B.x;
      H.tween(0.34, (k) => { B.x = H.lerp(x1, tx, H.ease(k)); B.y = ty - Math.abs(Math.sin(k * 6.283)) * 20 * (1 - k); B.a = a1 * (0.72 + 0.28 * H.ease(k)); show(); }, () => { H.snd.koro(0.5); B.rest = true; });
    });
  };
  A.headStep = (dt) => { if (B.on && B.rest) { call += dt; show(); } };
  A.hopHead = () => { if (!B.rest) return; B.rest = false; const y = B.y; H.snd.koro(0.5); H.tween(0.26, (k) => { B.y = y - Math.sin(k * Math.PI) * 22; show(); }, () => { B.y = y; B.rest = true; }); };
  A.hideHead = () => { B.on = B.rest = false; H.$('head').style.opacity = 0; };
  // まわりの枝・石・切り株。払う・押すと、ちゃんと返す
  const LIST = [['stone', 0.2, 50, 2], ['branch', 0.36, 74, 6], ['stump', 0.57, 58, 0], ['branch', 0.77, 64, 8], ['stone', 0.93, 38, 6]]; let props = [];
  A.props = () => {
    H.$('props').textContent = '';
    props = LIST.map(([k, u, w, dy], i) => { const d = document.createElement('div'); d.className = 'prop'; const im = new Image(); im.src = `img/${k}.webp`; im.alt = ''; d.append(im); const r = H.img[k].height / H.img[k].width, h = w * r, x = H.W * u, y = H.bed.y - 2 - dy; Object.assign(d.style, { width: `${w}px`, left: `${x - w / 2}px`, top: `${y - h}px` }); if (i === 3) im.style.transform = 'scaleX(-1)'; H.$('props').append(d); return { k, d, x, y: y - h / 2, w, gone: false }; });
  };
  A.touch = (x, y, vx, vy) => {
    const o = props.find((p) => !p.gone && Math.abs(p.x - x) < p.w * 0.55 && Math.abs(p.y - y) < 34); if (!o || H.t - (o.at || -1) < 0.3) return false; o.at = H.t;
    if (o.k === 'branch' && Math.hypot(vx, vy) > 2) {
      o.gone = true; H.snd.snap(); const s = vx < 0 ? -1 : 1; for (let i = 0; i < 6; i++) H.fx.add('leaf', o.x + H.rnd(-20, 20), o.y, H.rnd(-120, 120) + s * 80, H.rnd(-220, -60), { g: 380, life: 0.9 });
      H.tween(0.6, (k) => { o.d.style.transform = `translate3d(${(s * 260 * k).toFixed(0)}px,${(-150 * Math.sin(k * 2.4)).toFixed(0)}px,0) rotate(${(s * 540 * k).toFixed(0)}deg)`; o.d.style.opacity = 1 - k * k; });
    } else { H.snd[o.k === 'branch' ? 'pechi' : 'clack'](); H.fx.puff(o.x, o.y + 8, 1, 0.6); H.tween(0.3, (k) => { const w = Math.sin(k * 20) * (1 - k); o.d.style.transform = `rotate(${(w * 7).toFixed(1)}deg) scale(${(1 + Math.abs(w) * 0.06).toFixed(3)})`; }); }
    return true;
  };
  // 採った物：指の後ろに、つながって付いて来る → かごへ
  let car = [], inBox = 0; A.landed = 0;
  A.carry = (x, y) => { const im = new Image(); im.src = 'img/radish.webp'; im.alt = ''; H.$('carry').append(im); car.push({ im, x, y, vx: 0, vy: -300, t: 0 }); };
  A.carried = () => car.length;
  A.resetPile = () => { A.landed = inBox = 0; car.forEach((c) => c.im.remove()); car = []; H.$('pile').textContent = ''; H.$('carry').textContent = ''; };
  A.carryStep = (dt) => {
    let px = H.tool.x, py = H.tool.y - 20;
    car.forEach((c) => { c.t += dt; const k = 1 - Math.exp(-dt * 15), d = Math.hypot(px - c.x, py - c.y), want = Math.max(0, d - 21); if (d > 0.1) { const mx = (px - c.x) / d * want * k, my = (py - c.y) / d * want * k; c.x += mx; c.y += my; } const s = 0.7 + 0.5 * Math.min(1, c.t * 6) - 0.2 * Math.min(1, c.t * 3); c.im.style.transform = `translate3d(${(c.x - 23).toFixed(1)}px,${(c.y - 31).toFixed(1)}px,0) rotate(${(Math.sin(H.t * 9 + c.x * 0.05) * 12).toFixed(1)}deg) scale(${s.toFixed(2)})`; px = c.x; py = c.y; });
  };
  const PILE = [[10, 14], [34, 16], [56, 14], [20, 2], [46, 2], [2, 2], [66, 3], [30, -12], [52, -11]];
  A.toBasket = (end) => {
    const list = car; car = [];
    list.forEach((c, i) => H.after(i * 0.075, () => { const n = A.landed++, [dx, dy] = PILE[n], x0 = c.x, y0 = c.y, x1 = H.box.x + dx + 20, y1 = H.box.y + dy + 2, r = H.rnd(-28, 28);
      H.tween(0.34, (k) => { const x = H.lerp(x0, x1, k), y = H.lerp(y0, y1, k) - Math.sin(k * Math.PI) * 70; c.im.style.transform = `translate3d(${(x - 23).toFixed(1)}px,${(y - 31).toFixed(1)}px,0) rotate(${(r + 360 * (k - 1)).toFixed(0)}deg)`; }, () => { H.snd.land(n); c.im.remove(); const im = new Image(); im.src = 'img/radish.webp'; im.alt = ''; im.style.transform = `translate(${dx - 3}px,${dy - 29}px) rotate(${r.toFixed(0)}deg)`; H.$('pile').append(im); H.$('basket').animate([{ transform: 'scale(1.07,.93)' }, { transform: 'none' }], { duration: 160 }); inBox++; if (end) end(inBox); }); }));
  };
  A.slide = (id, on) => { const e = H.$(id); const a = on ? 190 : 0, b = on ? 0 : 190; H.tween(0.4, (k) => { e.style.transform = `translate3d(0,${H.lerp(a, b, on ? H.back(k) : k * k).toFixed(1)}px,0)`; }); };
})();
