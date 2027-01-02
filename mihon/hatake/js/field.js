// 畑9マス：触った所だけ、次の土の絵をのぞかせる（固い → 耕した → ぬれた）。どのマスがどこまで進んだかもここ
'use strict';
(() => {
  const F = H.field = {}; let g, C = []; let fades = []; const GX = 8, GY = 7;
  const NAMES = ['soil0', 'soil1', 'soil2'];
  F.cells = () => C;
  F.count = (st) => C.filter((c) => c.st >= st).length;
  F.reset = () => {
    C = Array.from({ length: 9 }, () => ({ st: 0, hits: 0, cov: new Uint8Array(GX * GY), n: 0, wet: 0 })); fades = [];
    g = H.$('soil').getContext('2d'); g.setTransform(H.sq, 0, 0, H.sq, 0, 0); g.globalAlpha = 1; g.drawImage(H.img.soil0, 0, 0, 324, 282);
    H.$('plants').textContent = '';
  };
  /** 大きさが変わった時に、今の進みのまま描き直す */
  F.redraw = () => {
    g = H.$('soil').getContext('2d'); g.setTransform(H.sq, 0, 0, H.sq, 0, 0); g.drawImage(H.img.soil0, 0, 0, 324, 282);
    C.forEach((c, i) => { if (c.st >= 1) tile(i, 1, 1); if (c.st === 2) mound(i); if (c.st >= 3) { tile(i, 2, 1); mound(i, 0.55); } place(i); });
  };
  const art = (x, y) => [(x - H.bed.x) / H.s - 22, (y - H.bed.y) / H.s - 22];
  const tile = (i, k, a) => { const x = i % 3 * 108, y = Math.floor(i / 3) * 94; g.save(); g.globalAlpha = a; g.beginPath(); g.roundRect(x + 2.5, y + 2.5, 103, 89, 20); g.clip(); g.drawImage(H.img[NAMES[k]], x * 3, y * 3, 324, 282, x, y, 108, 94); g.restore(); };
  /** (u,v) のまわりを、ぎざぎざの丸で k の土にする */
  const stamp = (u, v, r, k, lim) => {
    g.save(); if (lim) { g.beginPath(); g.rect(lim[0], lim[1], 108, 94); g.clip(); }
    g.beginPath(); const n = 11, a0 = Math.random() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, q = r * H.rnd(0.82, 1.16); g[i ? 'lineTo' : 'moveTo'](u + Math.cos(a) * q, v + Math.sin(a) * q * 0.86); } g.closePath();
    g.clip(); const x = H.clamp(u - r * 1.2, 0, 323), y = H.clamp(v - r * 1.2, 0, 281), w = Math.min(324 - x, r * 2.4), h = Math.min(282 - y, r * 2.4);
    g.drawImage(H.img[NAMES[k]], x * 3, y * 3, w * 3, h * 3, x, y, w, h); g.restore();
  };
  const crack = (u, v, n) => {
    g.strokeStyle = '#6b4526'; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { let a = H.rnd(0, 6.283), x = u + Math.cos(a) * 14, y = v + Math.sin(a) * 11, w = 3; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x, y); a += H.rnd(-0.7, 0.7); x += Math.cos(a) * 9; y += Math.sin(a) * 7; g.lineTo(x, y); g.lineWidth = w; g.stroke(); w *= 0.66; } }
  };
  const cover = (u, v, r) => {
    const hit = [];
    for (let i = 0; i < 9; i++) {
      const c = C[i]; if (c.st) continue; const ox = i % 3 * 108, oy = Math.floor(i / 3) * 94;
      if (u < ox - r || u > ox + 108 + r || v < oy - r || v > oy + 94 + r) continue; let add = 0;
      for (let b = 0; b < GY; b++) for (let a = 0; a < GX; a++) { const j = b * GX + a; if (!c.cov[j]) { const dx = ox + 10 + a * 12.5 - u, dy = oy + 10 + b * 12.3 - v; if (dx * dx + dy * dy < r * r) { c.cov[j] = 1; c.n++; add++; } } }
      if (add) hit.push(i);
    }
    return hit;
  };
  const finish = (i) => { const c = C[i]; c.st = 1; fades.push({ i, k: 1, t: 0 }); const b = H.cellBox(i); H.fx.clods(b.cx, b.cy + 8, 9, 'dark', 0.9); H.fx.puff(b.cx, b.cy + 14, 3, 1.3); H.fx.sink(0.9); H.flow.tilled(i); };
  const TAPS = F.TAPS = 6;
  /** 壊れかけのくわで1回打つ。返り値＝今の回数（固いマスでなければ -1） */
  F.hit = (x, y) => {
    const i = H.cellAt(x, y); if (i < 0 || C[i].st) return -1; const c = C[i], [u, v] = art(x, y); c.hits++;
    crack(u, v, 4); stamp(u, v, 23, 1, [i % 3 * 108, Math.floor(i / 3) * 94]); if (c.hits >= TAPS) finish(i); return c.hits;
  };
  /** 直したくわが (x0,y0) から (x,y) へ通った */
  F.sweep = (x0, y0, x, y, r) => {
    const [u0, v0] = art(x0, y0), [u, v] = art(x, y), n = Math.max(1, Math.ceil(Math.hypot(u - u0, v - v0) / 11)); let any = false;
    for (let k = 1; k <= n; k++) {
      const a = H.lerp(u0, u, k / n), b = H.lerp(v0, v, k / n); const got = cover(a, b, r); if (!got.length) continue; any = true;
      for (const i of got) stamp(a, b, r, 1, [i % 3 * 108, Math.floor(i / 3) * 94]);
      for (const i of got) if (C[i].n >= GX * GY * 0.84) finish(i);
    }
    return any;
  };
  const mound = (i, a = 1) => {
    const x = i % 3 * 108 + 54, y = Math.floor(i / 3) * 94 + 52; g.globalAlpha = a; g.lineWidth = 2.4; g.strokeStyle = '#341b0e'; g.fillStyle = C[i].st >= 3 ? '#54311f' : '#9a6138';
    g.beginPath(); g.moveTo(x - 24, y + 9); g.quadraticCurveTo(x - 20, y - 13, x, y - 14); g.quadraticCurveTo(x + 20, y - 13, x + 24, y + 9); g.quadraticCurveTo(x, y + 16, x - 24, y + 9); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 12, y - 5); g.quadraticCurveTo(x - 3, y - 11, x + 8, y - 9); g.strokeStyle = C[i].st >= 3 ? '#8a5c40' : '#cf9a68'; g.lineWidth = 3.4; g.lineCap = 'round'; g.stroke();
    [[-19, 9, 5], [21, 8, 4], [14, 12, 5.5]].forEach(([a, b, r]) => { g.beginPath(); g.ellipse(x + a, y + b, r, r * 0.8, 0, 0, 7); g.lineWidth = 1.9; g.strokeStyle = '#341b0e'; g.fill(); g.stroke(); }); g.globalAlpha = 1;
  };
  F.seed = (i) => { if (i < 0 || C[i].st !== 1) return false; C[i].st = 2; return true; };
  F.cover = (i) => { if (C[i].st === 2) mound(i); };
  /** 水が当たっている（sec 秒分）。ぬれ切ったら true */
  F.water = (x, y, sec) => {
    const i = H.cellAt(x, y); if (i < 0 || C[i].st !== 2) return 0; const c = C[i], [u, v] = art(x, y), lim = [i % 3 * 108, Math.floor(i / 3) * 94]; c.wet += sec;
    for (let k = 0; k < 2; k++) stamp(u + H.rnd(-26, 26), v + H.rnd(-16, 20), 19, 2, lim);
    if (c.wet >= 0.34) { c.st = 3; fades.push({ i, k: 2, t: 0 }); return 2; } return 1;
  };
  // 育つ物
  const SZ = { sprout: [40, 41], young: [62, 51], grown: [72, 72] }; const el = {};
  const place = (i) => { const c = C[i]; if (!c.pic) return; const im = el[i], [w, h] = SZ[c.pic], s = H.s; im.style.width = `${w * s}px`; im.style.left = `${(22 + i % 3 * 108 + 54 - w / 2) * s}px`; im.style.top = `${(22 + Math.floor(i / 3) * 94 + 62 - h) * s}px`; };
  F.grow = (i, pic) => {
    const c = C[i]; if (!el[i] || !el[i].isConnected) { el[i] = new Image(); el[i].alt = ''; H.$('plants').append(el[i]); el[i].style.zIndex = Math.floor(i / 3); }
    c.pic = pic; el[i].src = `img/${pic}.webp`; place(i); el[i].style.transform = 'scale(1)';
    el[i].animate([{ transform: 'scale(.2,0)' }, { transform: 'scale(.78,1.4)', offset: 0.35 }, { transform: 'scale(1.22,.8)', offset: 0.6 }, { transform: 'scale(.94,1.08)', offset: 0.8 }, { transform: 'scale(1)' }], { duration: 430, easing: 'ease-out' });
    if (pic === 'grown') c.st = 4;
  };
  F.wiggle = (i) => { if (el[i] && C[i].st === 4) el[i].animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-7deg) scale(1.05)' }, { transform: 'rotate(7deg) scale(1.05)' }, { transform: 'rotate(0)' }], { duration: 420 }); };
  F.pull = (i) => { if (i < 0 || C[i].st !== 4) return false; C[i].st = 5; C[i].pic = null; el[i].remove(); const b = H.cellBox(i); g.fillStyle = '#2c170d'; g.beginPath(); g.ellipse(i % 3 * 108 + 54, Math.floor(i / 3) * 94 + 56, 17, 8, 0, 0, 7); g.fill(); H.fx.clods(b.cx, b.cy + 6, 7, 'dark', 1); return true; };
  F.step = (dt) => { for (const f of fades.slice()) { f.t += dt; tile(f.i, f.k, 0.3); if (f.t > 0.2) { tile(f.i, f.k, 1); if (C[f.i].st >= 2) mound(f.i); fades.splice(fades.indexOf(f), 1); } } };
  /** 今のマスのしるし。call＝次に触る所をゆっくり明滅 */
  let was = '';
  F.mark = (i, call) => { const k = `${i}${call}`; if (k === was) return; was = k; const e = H.$('cell'); e.className = i < 0 ? '' : call ? 'call' : 'on'; if (i >= 0) { const s = H.s; e.style.left = `${(24 + i % 3 * 108) * s}px`; e.style.top = `${(24 + Math.floor(i / 3) * 94) * s}px`; } };
})();
