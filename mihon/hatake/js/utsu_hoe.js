// 壊れかけのくわ1本。重さは「沈んでから上がる・頭が遅れてつく・落ちるほど速い・止まる・しなる・抜く」で出す
// aim＝指を置くとふりかぶり、離すと落ちる。beat＝押すとすぐ落ち、はね返って上がった頂点でまた押すと、勢いが続く
'use strict';
(() => {
  const T = H.tool = { mode: 'aim', x: 0, y: 0, phase: 'up', t: 0, rho: 0.3, lift: 0, bend: 0, bv: 0, head: 0, hv: 0, dig: 0, down: false, rise: 0, lv: 0, off: 0, demo: false, glint: 0, log: null };
  const Z = 400, AX = 150, AY = 318, K = 0.9; let g, cv, q = 2, queued = false, clack = false, from = 0, p0 = 0.4, last = 0, goal = null, ghosts = [], travel = 0;
  const TOP = 1.12, REST = 0.3, UP = 0.56; // 頂点・休みの角度、aim のふりかぶりの秒
  T.BEAT = { a: 0.2, b: 0.58, c: 0.37 }; // beat：はね返ってから、押すと勢いが続く間（秒）と、まん中
  T.init = () => { cv = H.$('hoe'); q = Math.min(H.q, 2); cv.width = cv.height = Z * q; cv.style.width = cv.style.height = `${Z}px`; g = cv.getContext('2d'); };
  T.reset = () => { Object.assign(T, { phase: 'up', t: 0, rho: REST, bend: 0, bv: 0, head: 0, hv: 0, dig: 0, down: false, rise: 0, lv: 0, demo: false, glint: 0 }); queued = false; clack = false; ghosts = []; };
  const go = (ph) => { T.phase = ph; T.t = 0; };

  /* ---- 指 ---- */
  const aim = (p) => { const b = H.bed; T.x = H.clamp(p.x, b.x + 6, b.x + b.w - 6); T.y = H.clamp(p.y - T.off, b.y + 6, b.y + b.h - 4); };
  T.press = (p) => {
    T.off = 0; travel = 0; T.px = p.x; T.py = p.y; T.demo = false; T.down = true; T.at = H.t; H.snd.grab();
    if (T.mode === 'aim') { aim(p); if (T.phase === 'up') raise(); else queued = true; return; }
    const k = T.BEAT, t = T.t; goal = { x: p.x, y: p.y };
    if (T.phase === 'bounce') { if (t >= k.a && t <= k.b) { const good = Math.abs(t - k.c) < 0.1; T.lv = Math.min(5, T.lv + 1); fall(0.62 + T.lv * 0.11 + (good ? 0.12 : 0), good); } else { T.lv = Math.max(0, T.lv - 2); if (t < k.a) queued = true; else fall(0.5, false); } }
    else if (T.phase === 'up') { T.lv = 0; go('quick'); from = T.rho; } else if (T.phase === 'stuck') { queued = true; T.lv = Math.max(0, T.lv - 1); }
  };
  T.move = (p) => { if (!T.down) return; const d = Math.hypot(p.x - T.px, p.y - T.py); T.px = p.x; T.py = p.y; travel += d; T.off = Math.min(36, T.off + d * 0.3); if (T.mode === 'aim' && T.phase !== 'stuck' && T.phase !== 'fall') aim(p); };
  T.release = () => { if (!T.down) return; T.down = false; if (T.mode === 'aim') { if (T.phase === 'raise') { if (T.t >= 0.12) drop(); } } };
  const raise = () => { queued = false; clack = false; T.rise = 0; from = T.rho; go('raise'); H.snd.lift(); };
  /** aim：上がった分だけ強い。頭が「かちっ」とおさまった直後が、いちばん入る */
  T.power = () => { if (T.phase !== 'raise') return 0; const t = T.t; return t < UP ? 0.48 + 0.4 * H.clamp(t / UP, 0, 1) : t < UP + 0.42 ? 1.16 : 0.92; };
  const drop = () => { const p = T.power(); fall(p, p > 1.1); };
  const fall = (p, well) => {
    if (T.demo) p = 0.3; p0 = p; T.well = well; from = T.rho; T.lift0 = T.lift; ghosts = []; go('fall'); H.snd.swing(p);
    if (T.mode === 'beat' && goal) { const n = T.demo ? [T.x, T.y] : H.dig.next(goal.x, goal.y); T.x0 = T.x; T.y0 = T.y; T.x1 = n[0]; T.y1 = n[1]; }
  };
  /* ---- 当たった瞬間 ---- */
  const impact = () => {
    const p = p0; T.rho = -0.05; T.lift = 0; go('stuck'); if (T.mode === 'beat' && goal) { T.x = T.x1; T.y = T.y1; }
    const r = T.demo ? { kind: 'demo', broke: 0 } : H.dig.hit(T.x, T.y, p, T.well); T.kind = r.kind; const hard = r.kind === 'stone' || r.kind === 'root';
    H.stop = T.demo ? 0 : r.kind === 'stone' ? 0.1 : 0.025 + 0.06 * p; T.dig = hard || r.kind === 'demo' ? 0 : (r.kind === 'soft' ? 13 : 6) + 9 * p; T.bv -= 420 + 620 * p; T.hv += (hard ? 14 : 6) * p;
    H.snd.hit(r.kind, p, T.lv, r.broke); if (T.demo) return; H.fx.sink(r.kind === 'stone' ? 1.2 : p * 2.9);
    H.fx.puff(T.x, T.y + 2, p > 1 ? 4 : p > 0.6 ? 2 : 1, 0.6 + p * 0.7); if (r.kind === 'stone') H.fx.sparks(T.x, T.y - 6, 7, 0.8);
    if (r.kind === 'crust' && r.broke === 0) H.fx.clods(T.x, T.y, 3, 'dry', 0.5 + p * 0.4); H.game.struck(r, p, T.well);
  };

  /* ---- 毎こま ---- */
  T.step = (dt) => {
    T.t += dt; const bob = Math.sin(H.t * 2.3); let rho = T.rho; const old = rho;
    if (T.phase === 'up') { const e = 1 - Math.exp(-dt * 9); rho = H.lerp(rho, REST + bob * 0.025, e); T.lift = H.lerp(T.lift, 14 + bob * 3, e); T.dig = 0; }
    else if (T.phase === 'raise') { // 一度ぐっと沈む → 重い頭が遅れて上がる → 頂点で頭がすべって、かちっ
      const k = T.t / UP; T.rise = H.clamp(k, 0, 1); const e = k < 0.13 ? -Math.sin(k / 0.13 * 1.57) * 0.06 : H.lerp(-0.06, 1, H.ease((k - 0.13) / 0.87) ** 0.9); rho = H.lerp(from, TOP, H.clamp(e, -0.1, 1)); T.lift = H.lerp(14, 30, Math.max(0, e)) - (k < 0.13 ? 6 : 0);
      if (k >= 1) { const o = T.t - UP; if (!clack) { clack = true; T.hv -= 9; T.glint = 1; H.snd.clack2(); } if (o > 0.42) { const s = Math.min(1, (o - 0.42) * 1.2); rho = TOP - 0.13 * s + Math.sin(H.t * 46) * 0.018 * s; T.lift = 30 - 6 * s; } }
      if (!T.down && T.t >= 0.12) drop(); else if (T.down && k >= 1 && travel > 150) { travel = 0; queued = true; drop(); } // こすり続けるだけでも、進む
    } else if (T.phase === 'quick') { const k = T.t / 0.13; rho = H.lerp(from, 0.78, H.ease(k)); T.lift = H.lerp(14, 26, k); if (k >= 1) fall(0.5, false); }
    else if (T.phase === 'fall') { // 落ち始めは遅く、当たる直前が一番速い
      const d = 0.085 + 0.035 * Math.min(1, p0), k = Math.min(1, T.t / d), e = k ** 2.6; rho = H.lerp(from, -0.05, e); T.lift = H.lerp(T.lift0, 0, e); if (T.mode === 'beat' && goal) { T.x = H.lerp(T.x0, T.x1, k); T.y = H.lerp(T.y0, T.y1, k); }
      ghosts.push([rho, T.lift]); if (ghosts.length > 4) ghosts.shift(); if (k >= 1) { impact(); rho = T.rho; }
    } else if (T.phase === 'stuck') {
      rho = -0.05; if (T.kind === 'stone') { go('kick'); } else if (T.mode === 'beat') { if (T.t > 0.035 + 0.02 * p0) { go('bounce'); H.snd.pull2(0.6); } } else if (T.t > 0.05 + 0.07 * p0) go('pull');
    } else if (T.phase === 'pull') { // 柄だけ先に起きて、しなって、すぽっと抜ける
      const L = 0.16 + 0.12 * Math.min(1, T.dig / 24), k = T.t / L; if (k < 0.55) { rho = -0.05 + k * 0.22; T.bv += 2300 * dt; } else { if (T.dig > 0) { T.bv -= 300; H.snd.pull2(p0); if (!T.demo) H.fx.clods(T.x, T.y, 2, 'dark', 0.55); } T.dig = 0; const f = H.back((k - 0.55) / 0.45); rho = H.lerp(0.07, REST + 0.1, f); T.lift = 14 * f; if (k > 0.75 && (queued || T.down)) { raise(); } }
      if (k >= 1 && T.phase === 'pull') go('up');
    } else if (T.phase === 'kick') { const k = T.t / 0.34; rho = -0.05 + Math.sin(Math.min(1, k) * 2.5) * 0.95; T.lift = Math.sin(Math.min(1, k) * 2.6) * 30; if (k >= 1) { if (T.mode === 'aim' && (queued || T.down)) raise(); else go('up'); } }
    else if (T.phase === 'bounce') { // はね返り：勢いよく上がって、頂点でふわっと止まり、押さなければ下りてくる
      const t = T.t, c = T.BEAT.c, h = 0.78 + T.lv * 0.07; T.dig = Math.max(0, T.dig - dt * 420); rho = t < c ? H.lerp(-0.05, h, 1 - (1 - t / c) ** 2) : H.lerp(h, REST, H.clamp((t - c - 0.07) / 0.42, 0, 1) ** 2); T.lift = H.clamp(rho / h, 0, 1) * 28;
      if (!clack && t >= c - 0.03) { clack = true; T.glint = 1; H.snd.clack2(0.55); } if (queued && t > 0.26) { queued = false; fall(0.5, false); } else if (t > 0.92) { T.lv = 0; go('up'); }
    }
    if (T.phase !== 'bounce' && T.phase !== 'raise') clack = false; T.rho = rho; T.glint = Math.max(0, T.glint - dt * 2.6);
    const w = H.clamp((rho - old) / Math.max(dt, 0.001), -22, 22); // 柄のしなり・ゆるい頭の遅れ
    T.bv += (-T.bend * 950 - T.bv * 15 + w * 60) * dt; T.bend = H.clamp(T.bend + T.bv * dt, -24, 24); T.hv += (-T.head * 420 - T.hv * 13 - w * 9) * dt; T.head = H.clamp(T.head + T.hv * dt, -0.34, 0.34); draw();
  };

  /* ---- 絵 ---- */
  const hoe = (rho, lift, ghost) => {
    const a = -(0.92 + 0.5 * H.clamp((T.x / H.W - 0.5) * 1.8, 0, 1)), L = 172 * K, sx = AX - 2, sy = AY - 74 * K - lift + (ghost ? 0 : T.dig);
    const nx = -Math.sin(a), ny = Math.cos(a), at = (t) => { const b = T.bend * t * t; return [sx + Math.cos(a) * L * t + nx * b, sy + Math.sin(a) * L * t + ny * b]; }, e = at(1);
    const vx = AX - e[0], vy = AY - e[1], dx = vx - (vx * Math.cos(rho) - vy * Math.sin(rho)), f = 0.9 - 0.45 * H.clamp(rho / 1.1, 0, 1); g.save(); g.translate(e[0] + dx * f, e[1]); g.rotate(rho); g.translate(-e[0], -e[1]);
    const n = 14, w = 216 / n; if (!ghost) for (let i = n - 1; i >= 0; i--) { const p = at((i * w - 30) / 172), r = at(((i + 1) * w - 30) / 172); g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(r[1] - p[1], r[0] - p[0])); g.drawImage(H.img.shaft_old, i * w * 3, 0, w * 3, 204, 0, -34 * K, Math.hypot(r[0] - p[0], r[1] - p[1]) + 0.6, 68 * K); g.restore(); }
    g.save(); g.translate(sx, sy); g.rotate(T.head + 0.06); g.translate(0, Math.abs(T.head) * 16 + 3); g.drawImage(H.img.head_old, -48 * K, -34 * K, 98 * K, 126 * K);
    if (!ghost && T.glint > 0) { const z = 22 * Math.sin(T.glint * 3.14); g.translate(-14, 66); g.fillStyle = '#fffbe6'; g.beginPath(); for (let i = 0; i < 8; i++) { const b = i * 0.785, r = i % 2 ? z * 0.16 : z; g[i ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } g.fill(); } g.restore(); g.restore();
  };
  const ring = (r, a, c, w) => { g.beginPath(); g.ellipse(AX, AY, r, r * 0.62, 0, 0, 7); g.lineWidth = w; g.globalAlpha = a; g.strokeStyle = c; g.stroke(); g.globalAlpha = 1; };
  const draw = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(q, 0, 0, q, 0, 0);
    // 当たる所の影：高いほど大きく薄い。力がたまるほど、輪が広がる（土が割れる広さ）
    const h = H.clamp(T.rho / TOP, 0, 1); g.fillStyle = `rgba(40,20,10,${(0.42 - h * 0.24).toFixed(2)})`; g.beginPath(); g.ellipse(AX, AY + 2, 24 + h * 15, 9 + h * 6, 0, 0, 7); g.fill();
    if (T.phase === 'raise') { const p = T.power(), good = p > 1.1; ring((16 + 20 * p) * H.s, good ? 1 : 0.55, good ? '#fff6c8' : '#d6fff6', good ? 5 : 2.5); }
    if (T.phase === 'bounce') { const k = T.BEAT.c - T.t, on = Math.abs(k) < 0.1; if (T.t < T.BEAT.b) { ring(30, on ? 1 : 0.5, on ? '#fff6c8' : '#d6fff6', on ? 5 : 2.5); if (k > 0) ring(30 + k * 130, 0.75, '#d6fff6', 2.5); } }
    if (T.phase === 'fall') ghosts.slice(0, -1).forEach((o, i) => { g.globalAlpha = 0.1 + i * 0.07; hoe(o[0], o[1], true); g.globalAlpha = 1; });
    const sh = H.stop > 0 && T.phase === 'stuck' ? Math.sin(H.stop * 300) * 1.6 : 0; g.save(); g.translate(sh, 0); if (T.dig > 0) { g.beginPath(); g.rect(0, 0, Z, AY + 1); g.clip(); } hoe(T.rho, T.lift); g.restore();
    if (T.dig > 0) for (const [x, y, r] of [[-25, 1, 8], [-12, 5, 9], [3, 6, 10], [18, 4, 8], [30, 0, 6]]) { g.beginPath(); g.ellipse(AX + x, AY + y - T.dig * 0.25, r, r * 0.8, 0, 0, 7); g.fillStyle = '#9a6138'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#3a2418'; g.stroke(); }
    cv.style.transform = `translate3d(${(T.x - AX).toFixed(1)}px,${(T.y - AY).toFixed(1)}px,0)`;
  };
})();
