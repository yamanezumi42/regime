// 飛びちる物（土・ほこり・水・火花・光の粒・葉）と、画面の沈み。1枚の canvas に、動いている所だけ描く
'use strict';
(() => {
  const P = []; const MAX = 150; let box = null; const spr = {};
  const F = H.fx = { n: () => P.length };
  const make = (name, size, fn) => { const c = document.createElement('canvas'); c.width = c.height = size * 3; const g = c.getContext('2d'); g.scale(3, 3); g.translate(size / 2, size / 2); g.lineJoin = g.lineCap = 'round'; fn(g, size / 2); spr[name] = { c, size }; };
  const lump = (g, r, fill, line, hi, seed) => {
    g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, k = r * (0.8 + ((seed * (i + 3) * 37) % 10) / 34); g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k * 0.86); } g.closePath();
    g.fillStyle = fill; g.fill(); g.lineWidth = 1.6; g.strokeStyle = line; g.stroke(); g.beginPath(); g.arc(-r * 0.15, -r * 0.1, r * 0.45, 3.4, 5); g.strokeStyle = hi; g.lineWidth = 1.5; g.stroke();
  };
  F.init = () => {
    make('dry0', 16, (g, r) => lump(g, r * 0.75, '#c99c64', '#5b3a20', '#f0d3a3', 3)); make('dry1', 12, (g, r) => lump(g, r * 0.75, '#b5864f', '#5b3a20', '#e8c692', 7)); make('dry2', 9, (g, r) => lump(g, r * 0.72, '#d8b27c', '#6b4526', '#f5dfb6', 5));
    make('dark0', 16, (g, r) => lump(g, r * 0.75, '#8f5a33', '#341b0e', '#c58a57', 4)); make('dark1', 12, (g, r) => lump(g, r * 0.75, '#7a4a29', '#341b0e', '#b37a4a', 9)); make('dark2', 9, (g, r) => lump(g, r * 0.72, '#a36a3f', '#341b0e', '#cf9a68', 6));
    make('puff', 40, (g, r) => { const a = g.createRadialGradient(0, 0, 0, 0, 0, r); a.addColorStop(0, '#f0dcb8cc'); a.addColorStop(0.6, '#e7cb9c77'); a.addColorStop(1, '#e7cb9c00'); g.fillStyle = a; g.fillRect(-r, -r, r * 2, r * 2); });
    make('drop', 12, (g) => { g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(4, 1, 0, 4); g.quadraticCurveTo(-4, 1, 0, -5); g.fillStyle = '#9fdcf7'; g.fill(); g.lineWidth = 1.1; g.strokeStyle = '#3f8fb5'; g.stroke(); });
    make('ring', 30, (g) => { g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, 7); g.lineWidth = 2; g.strokeStyle = '#d8f4ff'; g.stroke(); });
    make('spark', 22, (g) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, k = i % 2 ? 3 : 10; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#a4631a'; g.stroke(); });
    make('mote', 16, (g, r) => { const a = g.createRadialGradient(0, 0, 0, 0, 0, r); a.addColorStop(0, '#fff'); a.addColorStop(0.3, '#a6fff0'); a.addColorStop(1, '#46e8d000'); g.fillStyle = a; g.fillRect(-r, -r, r * 2, r * 2); });
    make('leaf', 16, (g) => { g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, -7, 6, 0); g.quadraticCurveTo(0, 6, -6, 0); g.fillStyle = '#8cc04f'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#3a2418'; g.stroke(); });
    make('seed', 12, (g) => { g.beginPath(); g.ellipse(0, 0, 3.6, 2.7, 0, 0, 7); g.fillStyle = '#f6e3b0'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#3a2418'; g.stroke(); });
    make('flash', 90, (g, r) => { const a = g.createRadialGradient(0, 0, 0, 0, 0, r); a.addColorStop(0, '#fffbe6'); a.addColorStop(0.35, '#fff1b0cc'); a.addColorStop(1, '#ffe27a00'); g.fillStyle = a; g.fillRect(-r, -r, r * 2, r * 2); });
  };
  const add = F.add = (k, x, y, vx, vy, o = {}) => { if (P.length >= MAX) P.shift(); P.push({ k, x, y, vx, vy, g: o.g ?? 900, life: o.life ?? 0.6, t: 0, a: H.rnd(0, 6), va: o.va ?? H.rnd(-9, 9), s: o.s ?? 1, grow: o.grow ?? 0, floor: o.floor ?? null, al: o.al ?? 1, end: o.end }); };
  F.clods = (x, y, n, tone, pw = 1, dir = 0) => { for (let i = 0; i < n; i++) { const a = -1.57 + H.rnd(-1, 1) + dir * 0.5, v = H.rnd(110, 260) * pw; add(tone + (i % 3), x + H.rnd(-10, 10), y + H.rnd(-4, 4), Math.cos(a) * v, Math.sin(a) * v, { s: H.rnd(0.8, 1.35), floor: y + H.rnd(4, 26), life: H.rnd(0.45, 0.75) }); } };
  F.puff = (x, y, n = 2, s = 1) => { for (let i = 0; i < n; i++) add('puff', x + H.rnd(-14, 14), y + H.rnd(-4, 6), H.rnd(-34, 34), H.rnd(-30, -8), { g: 0, life: H.rnd(0.35, 0.6), grow: 1.6, s: s * H.rnd(0.6, 1), al: 0.85, va: 0 }); };
  F.sparks = (x, y, n, pw = 1) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + H.rnd(0, 0.5), v = H.rnd(90, 240) * pw; add('spark', x, y, Math.cos(a) * v, Math.sin(a) * v - 40, { g: 420, life: H.rnd(0.35, 0.65), s: H.rnd(0.5, 1) }); } };
  F.flash = (x, y, s = 1) => add('flash', x, y, 0, 0, { g: 0, life: 0.28, s, grow: 1.2, va: 0 });
  /** 首輪から道具へ流れる光の粒 */
  F.mote = (x, y, tx, ty) => { const d = 0.55; add('mote', x, y, (tx - x) / d, (ty - y) / d - 60, { g: 220, life: d, s: H.rnd(0.5, 1), al: 0.9 }); };
  // 沈み：打った時に、世界がほんの少し下がって戻る
  let sy = 0, sv = 0, sx = 0;
  F.sink = (p) => { sv += p * 42; sx = p * (Math.random() < 0.5 ? -0.6 : 0.6); };
  F.reset = () => { P.length = 0; };
  F.step = (dt) => {
    sv += (-sy * 900 - sv * 30) * dt; sy += sv * dt; sx *= Math.exp(-dt * 26);
    const c = H.$('fx'), g = F.g || (F.g = c.getContext('2d')), q = H.fq;
    if (box) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(box[0] * q - 4, box[1] * q - 4, (box[2] - box[0]) * q + 8, (box[3] - box[1]) * q + 8); box = null; }
    let x0 = 1e4, y0 = 1e4, x1 = -1e4, y1 = -1e4;
    if (F.under) F.under(g, q, (x, y, e) => { x0 = Math.min(x0, x - e); y0 = Math.min(y0, y - e); x1 = Math.max(x1, x + e); y1 = Math.max(y1, y + e); });
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt; if (p.t >= p.life) { P.splice(i, 1); if (p.end) p.end(p); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.floor !== null && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.32; p.vx *= 0.5; p.va *= 0.4; }
      const k = p.t / p.life, sp = spr[p.k], z = sp.size * p.s * (1 + p.grow * k);
      g.globalAlpha = p.al * (k > 0.65 ? (1 - k) / 0.35 : 1);
      const co = Math.cos(p.a) * q, si = Math.sin(p.a) * q; if (p.va) g.setTransform(co, si, -si, co, p.x * q, p.y * q); else g.setTransform(q, 0, 0, q, p.x * q, p.y * q);
      g.drawImage(sp.c, -z / 2, -z / 2, z, z); const e = z * 0.75;
      x0 = Math.min(x0, p.x - e); y0 = Math.min(y0, p.y - e); x1 = Math.max(x1, p.x + e); y1 = Math.max(y1, p.y + e);
    }
    g.globalAlpha = 1; if (x1 > x0) box = [x0, y0, x1, y1];
    const w = `translate3d(${sx.toFixed(2)}px,${sy.toFixed(2)}px,0)`; if (w !== F.w) { F.w = w; H.$('world').style.transform = w; }
  };
})();
