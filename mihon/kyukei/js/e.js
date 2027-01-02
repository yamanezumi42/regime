// 絵。四角と丸だけ。場所の計算（R）もここ
window.E = (function () {
  const cv = document.getElementById('cv'), x = cv.getContext('2d'), C = S.C;
  let W = 0, H = 0, top = 0, dpr = 1, w = null, kuwa = null, fx = [], fly = [], shake = {}, dusk = 0, asa = 0, sec = 300;
  const R = {};
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
    const t = document.getElementById('top'); top = t.getBoundingClientRect().height; const safe = parseFloat(getComputedStyle(t).paddingTop) || 0; R.soraY = safe;
    const bottom = H - Math.max(8, safe ? 26 : 8), g = 6, tw = (W - 16 - g) / 2, th = Math.min((bottom - top - 4 - g) / 2, tw * 1.45);
    const y0 = top + 4 + Math.max(0, (bottom - top - 4 - g - th * 2) / 2);
    R.ki = { x: 8, y: y0, w: tw, h: th }; R.nabe = { x: 8 + tw + g, y: y0, w: tw, h: th }; R.mizu = { x: 8, y: y0 + th + g, w: tw, h: th }; R.hata = { x: 8 + tw + g, y: y0 + th + g, w: tw, h: th };
  }
  const masu = i => { const r = R.hata, s = Math.min((r.w - 8) / 3, (r.h - 26) / 3), ox = r.x + (r.w - s * 3) / 2, oy = r.y + 22 + (r.h - 26 - s * 3) / 2; return { x: ox + (i % 3) * s, y: oy + Math.floor(i / 3) * s, s }; };
  const miki = k => { const r = R.ki, n = w.nTree() || 1, ww = r.w / n; return { x: r.x + ww * (k + 0.5), y: r.y + 22, h: r.h - 34, w: n > 1 ? 30 : 44, half: ww / 2 }; };
  const ana = k => { const r = R.nabe, n = w.nPot() || 1, hh = (r.h - 20) / n; return { x: r.x + r.w / 2, y: r.y + 20 + hh * k, w: Math.min(r.w * 0.56, 100), h: hh }; };
  const sen = k => { const t = w.m.trees[k], m = miki(k), a = ((t.n * 37) % 23 - 11) * 2.4 * Math.PI / 180; return { x: m.x, y: m.y + m.h * (0.42 + ((t.n * 29) % 17) / 17 * 0.34), a: a + (t.n % 2 ? 0.12 : -0.12) }; };
  const box = (r, c, l, lw) => { x.fillStyle = c; x.strokeStyle = l; x.lineWidth = lw || 2; x.beginPath(); if (x.roundRect) x.roundRect(r.x, r.y, r.w, r.h, 10); else x.rect(r.x, r.y, r.w, r.h); x.fill(); x.stroke(); };
  const cir = (a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, Math.max(0, r), 0, 7); x.fill(); };
  const ring = (a, b, r, p, c) => { x.lineWidth = 5; x.strokeStyle = '#0002'; x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); x.strokeStyle = c || C.ink; x.beginPath(); x.arc(a, b, r, -1.57, -1.57 + 6.283 * p); x.stroke(); };
  const mark = (k, a, b, s) => { if (k === 'ki') { x.fillStyle = C.ki; x.fillRect(a - s, b - s / 2, s * 2, s); } else if (k === 'ryo') { x.fillStyle = C.ryo; x.beginPath(); x.arc(a, b - s * 0.3, s, 0, 3.15); x.fill(); } else cir(a, b, s * 0.8, C[k] || k); };
  function tile(k, na, done, off) {
    const r = R[k], s = shake[k] || 0; x.save(); if (s > 0) x.translate(Math.sin(w.t * 90) * s * 5, 0);
    box(r, off ? '#ddd7ca' : '#faf7f0', done ? '#8ab51c' : C.gray, done ? 4 : 2); x.fillStyle = C.ink; x.globalAlpha = off ? 0.3 : 1; x.font = '700 13px sans-serif'; x.textAlign = 'left'; x.fillText(na, r.x + 8, r.y + 17);
    if (done) cir(r.x + r.w - 14, r.y + 14 - Math.abs(Math.sin(w.t * 2.6)) * 5, 7, '#9bc91f');
  }
  function hata() {
    const m = w.m, rs = m.cells.slice(0, w.cells()); tile('hata', '畑', rs.some(c => c.s === 'ripe'));
    m.cells.forEach((c, i) => {
      const r = masu(i), s = r.s - 4, a = r.x + 2, b = r.y + 2, X = r.x + r.s / 2, Y = r.y + r.s / 2;
      if (i >= w.cells()) { cir(X, Y, s * 0.3, '#b5b0a6'); return; }
      x.fillStyle = { hard: '#a39a8a', dry: '#dcb67c', wet: '#70492c', ripe: '#70492c' }[c.s]; x.fillRect(a, b, s, s);
      if (c.s === 'hard') { const n = KIMARI.hoe.need[m.lv.hoe] / 3; for (let k = 0; k < n; k++) { const full = Math.min(1, Math.max(0, c.p / 3 - k)); x.fillStyle = '#857b6b'; x.fillRect(a + 5 + k * (s - 8) / n, b + s - 10, (s - 8) / n - 3, 5); x.fillStyle = '#dcb67c'; x.fillRect(a + 5 + k * (s - 8) / n, b + s - 10, ((s - 8) / n - 3) * full, 5); } }
      if (c.s === 'dry') cir(X, Y, 3, '#7a5a30');
      if (c.s === 'wet') { const p = 1 - c.t / c.all; cir(X, Y, 3 + p * s * 0.27, m.akari > 0 ? '#86b94f' : '#6f8a58'); }
      if (c.s === 'ripe') cir(X, Y + Math.sin(w.t * 3 + i) * 2, s * (c.big ? 0.43 : 0.36), '#b4dc3c');
    });
    if (rs.some(c => c.s === 'hard')) kuwa.kaku(x); x.restore();
  }
  function mizu() {
    const r = R.mizu, m = w.m, cap = w.cap(), l = w.level(); tile('mizu', '水', false);
    const bw = r.w * 0.44, bx = r.x + r.w * 0.33, bh = r.h * 0.52, by = r.y + r.h - 14 - bh, band = KIMARI.oke.band, hh = v => by + bh - Math.min(1.25, v) * bh * 0.78;
    x.fillStyle = '#d9dee2'; x.fillRect(bx - bw / 2, by, bw, bh); x.fillStyle = C.mizu; const v = w.drawT === null ? 0 : l; x.fillRect(bx - bw / 2, hh(v), bw, by + bh - hh(v));
    x.fillStyle = '#b4dc3ccc'; x.fillRect(bx - bw / 2 - 6, hh(band[1]), bw + 12, hh(band[0]) - hh(band[1])); x.strokeStyle = '#777'; x.lineWidth = 4; x.beginPath(); x.moveTo(bx - bw / 2, by); x.lineTo(bx - bw / 2, by + bh); x.lineTo(bx + bw / 2, by + bh); x.lineTo(bx + bw / 2, by); x.stroke();
    x.fillStyle = '#777'; x.fillRect(bx - 2, r.y + 22, 4, by - r.y - 22); cir(bx, r.y + 24, 7, '#777');
    const gx = r.x + r.w * 0.72, n = Math.ceil(cap / 2), gs = Math.min(r.w * 0.13, (r.h - 50) / 4);
    for (let i = 0; i < cap; i++) { const a = gx + (i % 2) * gs * 1.15, b = r.y + r.h - 20 - Math.floor(i / 2) * gs * 1.25 - gs / 2 + n * 0; x.globalAlpha = i < m.mizu ? 1 : 0.18; cir(a, b, gs * 0.46, C.mizu); } x.globalAlpha = 1; x.restore();
  }
  function ki() {
    const m = w.m; tile('ki', '木', false, !w.open); if (!w.open) { x.fillStyle = C.ink; x.globalAlpha = 0.12; const q = miki(0); x.fillRect(q.x - 20, q.y, 40, q.h); x.globalAlpha = 1; x.restore(); return; }
    for (let k = 0; k < w.nTree(); k++) {
      const t = m.trees[k], q = miki(k);
      if (t.t > 0) { const p = 1 - t.t / t.all; x.fillStyle = C.ki; x.fillRect(q.x - q.w / 2, q.y + q.h - 12, q.w, 12); ring(q.x, q.y + q.h * 0.5, 15, p, C.ki); continue; }
      const g = w.treeNeed(), big = w.day === 'taiboku' ? 1.35 : 1, ww = q.w * big; x.fillStyle = C.ki; x.fillRect(q.x - ww / 2, q.y, ww, q.h); cir(q.x, q.y + 6, Math.min(ww * 0.8, q.half - 4), '#7d9c5a');
      const s = sen(k); x.fillStyle = '#e3bd8d'; x.fillRect(q.x - ww / 2, q.y + q.h - 10, ww * t.p / g, 7);
      x.save(); x.translate(s.x, s.y); x.rotate(s.a); x.strokeStyle = '#fff'; x.lineWidth = 7; x.setLineDash([9, 7]); x.lineDashOffset = -w.t * 22 * (t.n % 2 ? 1 : -1); x.beginPath(); x.moveTo(-ww / 2 - 20, 0); x.lineTo(ww / 2 + 20, 0); x.stroke(); x.strokeStyle = C.ink; x.lineWidth = 2; x.stroke(); x.restore();
    }
    x.restore();
  }
  function nabe() {
    const m = w.m, ps = m.pots.slice(0, w.nPot()); tile('nabe', '鍋', ps.some(p => p.s === 'dekita'), !w.open);
    for (let k = 0; k < (w.nPot() || 1); k++) {
      const p = m.pots[k], r = ana(k), ph = Math.min(r.h * 0.36, 56), py = r.y + r.h - ph - (w.open ? 32 : 14), f = w.foam(p), L = py - 26 * KIMARI.nabe.high - 3;
      if (p.s !== 'kara') { const fh = f * 26; for (let i = 0; i < 5; i++) cir(r.x + (i - 2) * r.w * 0.19, py - fh + 7, r.w * 0.13, p.s === 'dekita' ? '#f2c68f' : '#e8e1d0'); }
      x.fillStyle = w.open ? '#555' : '#5552'; x.fillRect(r.x - r.w / 2, py, r.w, ph); x.fillRect(r.x - r.w / 2 - 8, py, r.w + 16, 5);
      if (!w.open) break;
      if (p.s === 'dekita') { const hi = f >= KIMARI.nabe.high; x.strokeStyle = hi ? '#8ab51c' : C.ink; x.lineWidth = hi ? 6 : 2; x.beginPath(); x.moveTo(r.x - r.w / 2 - 14, L); x.lineTo(r.x + r.w / 2 + 14, L); x.stroke(); mark('ryo', r.x, py + ph * 0.55, 12); }
      if (p.s === 'niru') { ring(r.x, py + ph * 0.55, Math.min(13, ph * 0.32), 1 - p.t / p.all, m.akari > 0 ? C.ryo : '#aaa'); x.fillStyle = m.akari > 0 ? '#e4572e' : '#999'; for (let i = -1; i < 2; i++) x.fillRect(r.x + i * 16 - 4, py + ph + 4, 8, 7 + Math.sin(w.t * 9 + i * 2) * 3); }
      if (p.s === 'kara') { const have = [m.mono.mi > 0, m.mono.mi > 1, m.mizu > 0, m.mono.ki > 0]; ['mi', 'mi', 'mizu', 'ki'].forEach((n, i) => { const a = r.x + (i - 1.5) * 25, b = py + ph + 17; x.globalAlpha = have[i] ? 1 : 0.22; mark(n, a, b, 9); x.globalAlpha = 1; if (!have[i]) { x.strokeStyle = '#999'; x.lineWidth = 1.5; x.setLineDash([3, 3]); x.beginPath(); x.arc(a, b, 11, 0, 7); x.stroke(); x.setLineDash([]); } }); if (p.hi) cir(r.x, py + ph + 2, 4, '#e4572e'); }
    }
    x.restore();
  }
  function sora() { // 上の帯：空・村の窓（動いた分でともる）・建った物・今日の空
    const y = R.soraY, h = 56, m = w.m, mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p)), day = [196, 222, 236], eve = [232, 150, 96], night = [38, 46, 84];
    const c = dusk < 0.5 ? mix(day, eve, dusk * 2) : mix(eve, night, dusk * 2 - 1); x.fillStyle = `rgb(${asa > 0 ? mix(day, night, asa) : c})`; x.fillRect(0, 0, W, y + h);
    const p = Math.min(1, w.t / sec); cir(44 + (W - 110) * p, y + 30 - Math.sin(p * 3.14) * 18, 7, '#f7d254');
    x.fillStyle = '#8b8577'; x.fillRect(0, y + h - 5, W, 5); const n = Math.min(24, Math.floor(m.min / KIMARI.lamp)), num = Math.max(3, Math.min(8, 3 + Math.floor(m.made / 3))), ww = (W - 70) / 8;
    for (let i = 0; i < num; i++) { const a = 16 + i * ww, hh = 17 + (i * 7) % 9; x.fillStyle = '#6d675c'; x.fillRect(a, y + h - 5 - hh, ww * 0.72, hh); for (let k = 0; k < 3; k++) { x.fillStyle = i + k * 8 < n || (k * num + i < n) ? '#ffd84d' : '#4b463d'; x.fillRect(a + 4 + k * ww * 0.21, y + h - hh, ww * 0.14, 7); } }
    const kz = [].concat(...['hana', 'isu', 'hi'].map(k => Array(Math.min(6, m.kz[k])).fill(k))); kz.forEach((k, i) => { const a = 10 + (i * 41) % (W - 80), b = y + h - 4; if (k === 'hana') { x.fillStyle = '#5a7d3c'; x.fillRect(a - 1, b - 8, 2, 8); cir(a, b - 9, 4, '#e77'); } else if (k === 'isu') { x.fillStyle = C.ki; x.fillRect(a - 5, b - 6, 10, 3); x.fillRect(a - 5, b - 12, 2, 12); x.fillRect(a + 3, b - 6, 2, 6); } else { x.fillStyle = '#666'; x.fillRect(a - 1, b - 16, 2, 16); cir(a, b - 18, 5, '#ffd84d'); } });
  }
  function tenki() { // 今日の空が畑や鍋にどう効くか
    if (w.day === 'ame') { const r = R.hata; x.strokeStyle = '#4a90c8aa'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 14; i++) { const a = r.x + 6 + (i * 53) % (r.w - 12), b = r.y + 4 + ((i * 71 + w.t * 130) % (r.h - 16)); x.moveTo(a, b); x.lineTo(a - 2, b + 8); } x.stroke(); }
    if (w.day === 'hi') { const r = R.hata; x.save(); x.translate(r.x + 40, r.y + 12); x.rotate(w.t * 0.5); x.fillStyle = '#f0a52c'; for (let i = 0; i < 4; i++) { x.rotate(0.785); x.fillRect(-10, -2, 20, 4); } cir(0, 0, 6, '#f0a52c'); x.restore(); }
    if (w.day === 'kaze' && w.open) { const r = R.nabe; x.strokeStyle = '#8aa'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 4; i++) { const a = r.x + ((w.t * 70 + i * 47) % (r.w - 30)), b = r.y + r.h - 46 + i * 9; x.moveTo(a, b); x.lineTo(a + 22, b); } x.stroke(); }
  }
  const centre = { ki: k => [miki(k).x, R.ki.y + R.ki.h * 0.6], nabe: k => [ana(k).x, ana(k).y + ana(k).h * 0.6], hata: i => [masu(i).x + masu(i).s / 2, masu(i).y + masu(i).s / 2], mizu: () => [R.mizu.x + R.mizu.w * 0.33, R.mizu.y + R.mizu.h * 0.5] };
  function burst(a, b, c, n, v) { for (let i = 0; i < n; i++) { const g = Math.random() * 6.28, s = v * (0.4 + Math.random()); fx.push({ x: a, y: b, vx: Math.cos(g) * s, vy: Math.sin(g) * s - v * 0.6, c, t: 0.45 }); } }
  function send(k, n, a, b) { const to = document.querySelector(`#mono [data-k=${k}]`).getBoundingClientRect(); for (let i = 0; i < Math.min(n, 6); i++) fly.push({ k, x0: a, y0: b, x1: to.left + 8, y1: to.top + 12, t: -i * 0.06 }); }
  function draw(dt) {
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); sora(); ki(); nabe(); mizu(); hata(); tenki();
    if (w.m.lv.naka && w.nakaAt) { const g = Math.min(1, w.t - w.nakaAt.t), c = w.nakaAt; cir(c.x - 16, c.y + 12 - Math.sin(g * 3.14) * 14, 11, '#d98aa5'); cir(c.x - 20, c.y + 10 - Math.sin(g * 3.14) * 14, 2, '#333'); cir(c.x - 12, c.y + 10 - Math.sin(g * 3.14) * 14, 2, '#333'); }
    for (const k in shake) shake[k] = Math.max(0, shake[k] - dt * 5);
    fx = fx.filter(p => (p.t -= dt) > 0); for (const p of fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; x.fillStyle = p.c; x.fillRect(p.x - 3, p.y - 3, 6, 6); }
    fly = fly.filter(p => { p.t += dt * 2.4; if (p.t >= 1) { Ue.pon(p.k); return false; } return true; }); for (const p of fly) { if (p.t < 0) continue; const e = p.t * p.t; mark(p.k, p.x0 + (p.x1 - p.x0) * e, p.y0 + (p.y1 - p.y0) * e - Math.sin(p.t * 3.14) * 30, 9); }
    if (dusk > 0 || asa > 0) { x.fillStyle = `rgba(30,36,74,${Math.max(dusk * 0.4, asa * 0.75)})`; x.fillRect(0, top, W, H - top); }
    if (asa > 0) { // 用事をした分：明かりが増え、仕込んだ物が出来ている
      const y = (R.ki.y + R.hata.y + R.hata.h) / 2 - 20, l = [['akari', '+' + w.yoru.min]]; if (w.yoru.ripe) l.push(['mi', w.yoru.ripe]); if (w.yoru.pot) l.push(['ryo', w.yoru.pot]); x.globalAlpha = Math.min(1, asa * 2); x.font = '700 26px sans-serif'; x.textAlign = 'left';
      l.forEach((q, i) => { const g = Math.min(110, (W - 16) / l.length), a = W / 2 - l.length * g / 2 + i * g + 18; if (q[0] === 'akari') { x.fillStyle = '#8b8577'; x.fillRect(a - 14, y - 14, 28, 28); x.fillStyle = '#ffd84d'; x.fillRect(a - 9, y - 9, 18, 18); } else mark(q[0], a, y, 14); x.fillStyle = '#fff'; x.fillText(q[1], a + 22, y + 11); }); x.globalAlpha = 1;
    }
  }
  addEventListener('resize', size);
  return { R, masu, miki, ana, sen, centre, size, draw, burst, send, cir, x, shake: (k, v) => { shake[k] = v; }, set(nw, s) { w = nw; sec = s; kuwa = Kuwa({ w, masu }); fx = []; fly = []; size(); }, kuwa: () => kuwa, dusk: v => { dusk = v; }, asa: v => { asa = v; } };
})();
