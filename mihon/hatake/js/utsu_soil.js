// 1マスの土の形と絵：かたい皮＝30枚くらいの板。ひび → 浮く → 割れて飛ぶ → 穴。かたまりは落ちた所に残る
'use strict';
(() => {
  const CW = 216, CH = 188, M = 4; // 土の大きさ。画面では H.s 倍
  const S = H.soil = { CW, CH, P: [], clods: [], stone: null, root: null, phase: 'dig', t: 0, dirty: true };
  const INK = '#3a2418'; let g, q = 2, tex = {};
  const rnd = H.rnd, pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ---- 地の絵（始めに1回だけ作る） ---- */
  const blob = (c, x, y, rx, ry, n = 9, j = 0.14) => {
    const p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = 1 + rnd(-j, j); p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
    c.beginPath(); p.forEach((v, i) => { const w = p[(i + 1) % n], mx = (v[0] + w[0]) / 2, my = (v[1] + w[1]) / 2; if (!i) { const u = p[n - 1]; c.moveTo((u[0] + v[0]) / 2, (u[1] + v[1]) / 2); } c.quadraticCurveTo(v[0], v[1], mx, my); }); c.closePath();
  };
  const sheet = (fn) => { const c = document.createElement('canvas'); c.width = CW * q; c.height = CH * q; const x = c.getContext('2d'); x.scale(q, q); x.lineCap = x.lineJoin = 'round'; fn(x); return c; };
  const lumps = (c, rows, cols, a, line, hi) => {
    for (let r = 0; r < rows; r++) for (let i = 0; i <= cols; i++) {
      const x = (i + (r % 2) / 2) * CW / cols + rnd(-3, 3), y = (r + 0.55) * CH / rows + rnd(-3, 3), w = CW / cols * rnd(0.5, 0.66);
      blob(c, x, y, w, w * 0.92); c.fillStyle = pick(a); c.fill(); c.lineWidth = 2; c.strokeStyle = line; c.stroke();
      c.beginPath(); c.moveTo(x - w * 0.5, y - w * 0.4); c.quadraticCurveTo(x, y - w * 0.8, x + w * 0.45, y - w * 0.42); c.lineWidth = 2.8; c.strokeStyle = hi; c.stroke();
    }
  };
  S.textures = () => {
    q = Math.min(H.q, 2.5) * H.s;
    tex.crust = sheet((c) => {
      c.fillStyle = '#cfa873'; c.fillRect(0, 0, CW, CH);
      for (let i = 0; i < 60; i++) { blob(c, rnd(0, CW), rnd(0, CH), rnd(12, 34), rnd(7, 16)); c.globalAlpha = 0.55; c.fillStyle = pick(['#d9b783', '#c59b66', '#d5b07c']); c.fill(); } c.globalAlpha = 1;
      for (let i = 0; i < 46; i++) { const r = rnd(1, 3); blob(c, rnd(5, CW - 5), rnd(5, CH - 5), r, r * 0.8, 6); c.fillStyle = pick(['#a87c4c', '#e6c997', '#b08a5c']); c.fill(); }
    });
    tex.pit = sheet((c) => { c.fillStyle = '#4a2a16'; c.fillRect(0, 0, CW, CH); lumps(c, 8, 10, ['#5d3620', '#633b23', '#56311c'], '#3b2011', '#7b4d2f'); });
    tex.till = sheet((c) => { c.fillStyle = '#553019'; c.fillRect(0, 0, CW, CH); lumps(c, 7, 9, ['#8f5a33', '#96603a', '#87532e'], '#3f2212', '#c58a57'); });
    S.dirty = true;
  };

  /* ---- 皮を板に分ける ---- */
  const split = () => {
    const pts = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) pts.push([(c + 0.5 + rnd(-0.34, 0.34)) * CW / 6, (r + 0.5 + rnd(-0.34, 0.34)) * CH / 5]);
    const wob = (x, y, k) => { const v = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 78.233 + k) * 43758.5; return (v - Math.floor(v) - 0.5) * 7; };
    return pts.map(([px, py], i) => {
      let p = [{ x: 0, y: 0, n: -1 }, { x: CW, y: 0, n: -1 }, { x: CW, y: CH, n: -1 }, { x: 0, y: CH, n: -1 }];
      pts.forEach(([ox, oy], j) => {
        if (i === j) return; const mx = (px + ox) / 2, my = (py + oy) / 2, dx = ox - px, dy = oy - py, side = (a) => (a.x - mx) * dx + (a.y - my) * dy; const out = [];
        p.forEach((a, k) => { const b = p[(k + 1) % p.length], sa = side(a), sb = side(b); if (sa <= 0) out.push(a); if (sa <= 0 !== sb <= 0) { const t = sa / (sa - sb); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, n: sa <= 0 ? j : a.n }); } }); p = out;
      });
      const E = p.map((a, k) => { const b = p[(k + 1) % p.length], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; return { a, b, n: a.n, x: a.n < 0 ? x : x + wob(x, y, 0), y: a.n < 0 ? y : y + wob(x, y, 3), crack: 0 }; });
      const pl = { i, x: px, y: py, E, hp: 1, gone: false, dx: 0, dy: 0, up: 0, vu: 0, dark: 0 }; pl.path = new Path2D(); E.forEach((e, k) => { if (!k) pl.path.moveTo(e.a.x, e.a.y); pl.path.lineTo(e.x, e.y); pl.path.lineTo(e.b.x, e.b.y); }); pl.path.closePath(); return pl;
    });
  };
  /** 始めからある大きいひび：端から端へ1本。ここをねらうと、走る */
  const fault = () => {
    const side = Math.random() < 0.5, a = [rnd(0, CW * 0.2), side ? rnd(20, 70) : rnd(120, 170)], b = [rnd(CW * 0.8, CW), side ? rnd(110, 170) : rnd(20, 80)];
    const up = (p) => p.y < a[1] + (b[1] - a[1]) * H.clamp((p.x - a[0]) / (b[0] - a[0]), 0, 1); // 線の上の板と下の板の境め＝つながった1本になる
    for (const p of S.P) for (const e of p.E) if (e.n >= 0 && up(p) !== up(S.P[e.n])) { e.crack = 1; e.old = true; }
  };
  S.fresh = (kind) => {
    S.P = split(); S.clods = []; S.phase = 'dig'; S.t = 0; S.stone = S.root = null; fault();
    if (kind === 'stone') S.stone = { x: rnd(60, CW - 60), y: rnd(60, CH - 50), r: 23, loose: 0, tilt: 0, vt: 0 };
    if (kind === 'root') { const y = rnd(50, CH - 60), d = rnd(-34, 34); S.root = { p: [0, 1, 2, 3, 4, 5].map((k) => [k * CW / 5, y + d * (k - 2.5) / 2.5 + (k % 2 ? 9 : -7)]), hp: 1.5, cut: null, t: 0, tw: 0 }; }
    S.dirty = true;
  };
  S.share = () => S.P.filter((p) => p.gone).length / S.P.length;
  S.at = (u, v) => S.P.reduce((m, p) => (Math.hypot(p.x - u, p.y - v) < Math.hypot(m.x - u, m.y - v) ? p : m), S.P[0]);

  /* ---- かたまり：重さ（大きさ）で飛び方が変わる。落ちて、そこに残る ---- */
  S.toss = (u, v, r, dark, du, dv, dz, shape) => {
    if (S.clods.length > 130) S.clods.splice(S.clods.findIndex((c) => c.rest), 1); const n = 7, poly = shape || Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, k = r * rnd(0.78, 1.14); return [Math.cos(a) * k, Math.sin(a) * k * 0.84]; });
    S.clods.push({ u, v, z: 4, du, dv, dz, r, poly, a: 0, va: rnd(-9, 9) * 8 / Math.max(5, r), col: dark ? pick(['#8f5a33', '#7a4a29', '#96603a']) : pick(['#d3ad78', '#c99f69']), hi: dark ? '#c58a57' : '#f0d3a3', rest: false, gone: false, n: 0 });
  };
  const body = (c, k, x, y, z) => {
    c.save(); c.translate(x, y - z); c.rotate(k.a); const r = () => { c.beginPath(); k.poly.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); };
    c.lineJoin = 'round'; c.save(); c.rotate(-k.a); c.translate(0, k.r * 0.3); c.rotate(k.a); r(); c.fillStyle = '#4a2a16'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore(); r(); c.fillStyle = k.col; c.fill(); c.lineWidth = 1.5; c.stroke();
    c.rotate(-k.a); c.beginPath(); c.arc(0, k.r * 0.1, k.r * 0.55, 3.7, 5.2); c.strokeStyle = k.hi; c.lineWidth = 1.8; c.stroke(); c.restore();
  };
  let quiet = 0;
  const fly = (dt) => {
    quiet -= dt; let drop = false;
    for (const k of S.clods) {
      if (k.rest) continue; k.dz -= 1500 * dt; k.u += k.du * dt; k.v += k.dv * dt; k.z += k.dz * dt; k.a += k.va * dt; const m = k.r * 0.8;
      if (k.u < m || k.u > CW - m) { k.du *= -0.4; k.u = H.clamp(k.u, m, CW - m); } if (k.v < m || k.v > CH - m) { k.dv *= -0.4; k.v = H.clamp(k.v, m, CH - m); }
      if (k.z > 0) continue; k.z = 0; if (k.gone) { k.dead = drop = true; continue; }
      if (quiet <= 0 && k.r > 5) { quiet = 0.045; H.snd.drop(k.r, -k.dz / 400); if (k.r > 11) H.fx.puff(H.bed.x + k.u * H.s, H.bed.y + k.v * H.s, 1, 0.55); }
      if (k.dz < -130 && k.n++ < 2) { k.dz *= -0.24; k.du *= 0.45; k.dv *= 0.45; k.va *= 0.4; } else { k.rest = true; S.dirty = true; }
    }
    if (drop) S.clods = S.clods.filter((k) => !k.dead);
  };
  H.fx.under = (c, fq, ext) => { // 飛んでいる物は、土の外へもはみ出すので、画面全体の canvas に描く
    for (const k of S.clods) {
      if (k.rest) continue; const s = H.s, x = H.bed.x + k.u * s, y = H.bed.y + k.v * s; c.setTransform(fq, 0, 0, fq, 0, 0); c.globalAlpha = 1; const w = Math.max(0.35, 1 - k.z / 190);
      c.fillStyle = `rgba(40,20,10,${(0.38 * w).toFixed(2)})`; c.beginPath(); c.ellipse(x, y + 3, k.r * s * w, k.r * s * 0.5 * w, 0, 0, 7); c.fill();
      c.setTransform(fq * s, 0, 0, fq * s, x * fq, y * fq); body(c, k, 0, 0, k.z); ext(x, y, k.r * s + 8); ext(x, y - k.z * s, k.r * s * 1.6 + 6);
    }
  };

  /* ---- 1こまの進みと絵 ---- */
  S.step = (dt) => {
    S.t += dt; fly(dt);
    if (S.phase === 'dig') for (const p of S.P) { if (!p.up && !p.vu) continue; p.vu -= 620 * dt; p.up += p.vu * dt; if (p.up <= 0) { p.up = 0; p.vu = p.vu < -50 ? p.vu * -0.3 : 0; } S.dirty = true; }
    const k = S.stone; if (k && (k.vt || k.tilt)) { k.vt += (-k.tilt * 700 - k.vt * 9) * dt; k.tilt += k.vt * dt; if (Math.abs(k.vt) + Math.abs(k.tilt) < 0.01) k.vt = k.tilt = 0; S.dirty = true; }
    const r = S.root; if (r && (r.cut || r.tw > 0)) { r.t += dt; r.tw = Math.max(0, r.tw - dt * 3); S.dirty = true; }
    if (S.phase === 'rise') { S.dirty = true; if (S.t > 0.62) { S.phase = 'done'; } }
    if (S.dirty) paint();
  };
  S.fit = () => { const c = H.$('soil'); c.style.cssText = `left:${-M}px;top:${-M}px;width:${CW * H.s + M * 2}px;height:${CH * H.s + M * 2}px`; const k = Math.min(H.q, 2.5); c.width = Math.round((CW * H.s + M * 2) * k); c.height = Math.round((CH * H.s + M * 2) * k); g = c.getContext('2d'); S.k = k; S.textures(); };
  const sheetOn = (n, dy = 0) => g.drawImage(tex[n], 0, dy, CW, CH);
  const paint = () => {
    S.dirty = false; const k = S.k; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.setTransform(k * H.s, 0, 0, k * H.s, M * k, M * k); g.lineCap = g.lineJoin = 'round';
    g.save(); g.beginPath(); g.roundRect(0, 0, CW, CH, 14); g.clip();
    if (S.phase === 'dig') crust(); else rise();
    for (const c of S.clods.filter((x) => x.rest).sort((a, b) => a.v - b.v)) { g.fillStyle = '#2c170d55'; g.beginPath(); g.ellipse(c.u + 1, c.v + c.r * 0.45, c.r * 1.1, c.r * 0.5, 0, 0, 7); g.fill(); body(g, c, c.u, c.v, 0); }
    g.restore(); g.lineWidth = 3.5; g.strokeStyle = INK; g.beginPath(); g.roundRect(0, 0, CW, CH, 14); g.stroke();
  };
  const loose = (p) => p.hp < 0.62 || p.up > 0.4;
  const crust = () => {
    sheetOn('crust'); const hole = new Path2D(), low = new Path2D(), L = []; let any = false;
    for (const p of S.P) if (p.gone || loose(p)) { hole.addPath(p.path); low.addPath(p.path, new DOMMatrix([1, 0, 0, 1, 0, 9])); any = true; if (!p.gone) L.push(p); }
    if (any) { // 穴：上のふちに、皮の厚みが見える
      g.fillStyle = '#8a5f38'; g.fill(hole); g.lineWidth = 1; g.strokeStyle = '#8a5f38'; g.stroke(hole); g.save(); g.clip(hole); g.clip(low); sheetOn('pit'); g.restore();
      g.save(); g.clip(hole); g.globalAlpha = 0.4; g.lineWidth = 7; g.strokeStyle = '#1f0f07'; g.beginPath(); for (const p of S.P) if (p.gone) for (const e of p.E) if ((e.n < 0 || !S.P[e.n].gone) && e.y < p.y) { g.moveTo(e.a.x, e.a.y + 11); g.lineTo(e.x, e.y + 11); g.lineTo(e.b.x, e.b.y + 11); } g.stroke(); g.restore();
    }
    for (const p of S.P) for (const e of p.E) { // ひびと、穴のふち
      if (p.gone || loose(p)) continue; const open = e.n >= 0 && (S.P[e.n].gone || loose(S.P[e.n])), w = open ? 2.6 : e.crack * (e.old ? 3.6 : 2.6); if (w < 0.3 || (!open && e.n < p.i)) continue;
      g.beginPath(); g.moveTo(e.a.x, e.a.y); g.lineTo(e.x, e.y); g.lineTo(e.b.x, e.b.y); g.lineWidth = w; g.strokeStyle = open ? '#4a2c18' : '#6b4526'; g.stroke();
    }
    for (const p of L.sort((a, b) => a.y - b.y)) { const dy = p.dy - p.up; g.save(); g.translate(p.dx, dy + 5); g.fillStyle = '#6b4526'; g.fill(p.path); g.lineWidth = 2.4; g.strokeStyle = '#4a2c18'; g.stroke(p.path); g.restore(); g.save(); g.translate(p.dx, dy); g.save(); g.clip(p.path); sheetOn('crust'); g.restore(); g.stroke(p.path); g.restore(); }
    if (S.root) rootOn(); if (S.stone) stoneOn();
  };
  const rootOn = () => {
    const r = S.root, line = (p) => { if (p.length < 2) return; const d = () => { g.beginPath(); p.forEach((v, i) => { const y = v[1] + Math.sin(H.t * 60 + i) * r.tw * 7; if (!i) g.moveTo(v[0], y); else { const o = p[i - 1]; g.quadraticCurveTo(o[0] + (v[0] - o[0]) * 0.5, o[1], v[0], y); } }); }; d(); g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); d(); g.lineWidth = 7; g.strokeStyle = '#a9794a'; g.stroke(); g.save(); g.translate(0, -1.6); d(); g.lineWidth = 2; g.strokeStyle = '#d6aa76'; g.stroke(); g.restore(); };
    if (!r.cut) { line(r.p); return; } const k = H.ease(r.t / 0.18), x0 = r.cut * (1 - 0.55 * k), x1 = r.cut + (CW - r.cut) * 0.55 * k, y = (x) => { const i = H.clamp(Math.floor(x / CW * 5), 0, 4), a = r.p[i], b = r.p[i + 1]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
    line([...r.p.filter((v) => v[0] < x0), [x0, y(x0) - 12 * k]]); line([[x1, y(x1) - 12 * k], ...r.p.filter((v) => v[0] > x1)]);
  };
  const stoneOn = () => {
    const k = S.stone, w = k.r * 2.5, h = w * 0.81, sink = 15 - k.loose * 8; g.fillStyle = '#4a2c18'; g.beginPath(); g.ellipse(k.x, k.y + k.r * 0.45, k.r * 1.22, k.r * 0.62, 0, 0, 7); g.fill();
    g.save(); g.beginPath(); g.rect(k.x - 50, k.y - 70, 100, 70 + k.r * 0.62); g.clip(); g.translate(k.x, k.y + k.r * 0.6); g.rotate(k.tilt); g.drawImage(H.img.stone, -w / 2, -h + sink, w, h); g.restore();
    for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.6, x = k.x + Math.cos(a) * k.r * 1.1, y = k.y + k.r * 0.5 + Math.sin(a) * k.r * 0.36; g.beginPath(); g.ellipse(x, y, 7, 5, 0, 0, 7); g.fillStyle = '#b98d59'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#5b3a20'; g.stroke(); }
  };
  /** 耕し終わり：3つのうねが、奥から順に、ぽこっ・ぽこっ・ぽこっとふくらむ */
  const rise = () => {
    sheetOn('pit'); const n = 3, h = CH / n;
    for (let i = 0; i < n; i++) { const k = (S.t - 0.07 - i * 0.11) / 0.2; if (k <= 0) continue; const e = S.phase === 'done' ? 1 : H.back(k), hh = h * e; g.drawImage(tex.till, 0, i * h * q, CW * q, h * q, 0, (i + 1) * h - hh - (k < 1 ? Math.sin(k * 3.14) * 9 : 0), CW, hh + 1); g.fillStyle = '#2c170d55'; g.fillRect(0, (i + 1) * h - 5, CW, 5); }
  };
})();
