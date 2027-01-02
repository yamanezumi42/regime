// 指。畑＝打つ・なぞる／水＝押して離す／鍋＝押す／木＝線にそって払う
window.Te = (function () {
  const cv = document.getElementById('cv'); let w = null, d = null, live = false, last = 0;
  const inn = (r, a, b) => a >= r.x && a <= r.x + r.w && b >= r.y && b <= r.y + r.h;
  const cellAt = (a, b) => { for (let i = 0; i < 9; i++) { const r = E.masu(i); if (inn({ x: r.x, y: r.y, w: r.s, h: r.s }, a, b)) return i; } return -1; };
  function cutTry(a, b, end) { // 始点から今までの線を、幹の上の線とくらべる
    const dx = a - d.x0, dy = b - d.y0, len = Math.hypot(dx, dy), k = w.nTree() > 1 ? (Math.abs(d.x0 + dx / 2 - E.miki(0).x) < Math.abs(d.x0 + dx / 2 - E.miki(1).x) ? 0 : 1) : 0;
    if (len < 34 || (!end && len < E.miki(k).w + 30) || w.m.trees[k].t > 0) return;
    const s = E.sen(k); let g = Math.atan2(dy, dx) - s.a; while (g > 1.571) g -= 3.1416; while (g < -1.571) g += 3.1416;
    const u = ((s.x - d.x0) * dx + (s.y - d.y0) * dy) / (len * len), px = d.x0 + dx * u, py = d.y0 + dy * u, off = Math.hypot(s.x - px, s.y - py), ang = Math.abs(g) * 57.3;
    if (off > 90) return;
    const q = off < 15 && ang < 15 ? 3 : off < 34 && ang < 32 ? 2 : 1;
    if (w.cut(k, q)) { d.x0 = a; d.y0 = b; d.cut = true; }
  }
  function down(e) {
    Oto.start(); if (!live || d) return; const a = e.clientX, b = e.clientY, R = E.R; d = { id: e.pointerId, x0: a, y0: b, k: '' }; last = performance.now();
    try { cv.setPointerCapture(e.pointerId); } catch (z) { /* 台本の指 */ }
    if (inn(R.hata, a, b)) { const i = cellAt(a, b), c = i >= 0 && i < w.cells() && w.m.cells[i]; if (c && c.s === 'hard') { d.k = 'hoe'; E.kuwa().utsu(i); } else { d.k = 'trace'; if (c) w.trace(i); } }
    else if (inn(R.mizu, a, b)) { d.k = 'draw'; if (!w.drawStart()) E.shake('mizu', 0.5); }
    else if (w.open && inn(R.nabe, a, b)) { const k = w.nPot() > 1 && b > E.ana(1).y ? 1 : 0; if (!w.pot(k) && w.m.pots[k].s === 'niru') E.shake('nabe', 0.3); d.k = 'pot'; }
    else if (w.open && inn(R.ki, a, b)) d.k = 'cut';
  }
  function move(e) {
    if (!d || e.pointerId !== d.id) return; const a = e.clientX, b = e.clientY;
    if (d.k === 'trace') { d.at = [a, b]; const i = cellAt(a, b); if (i >= 0) w.trace(i); } else if (d.k === 'cut') cutTry(a, b, false);
  }
  function up(e) { if (!d || e.pointerId !== d.id) return; if (d.k === 'draw') w.drawEnd(); if (d.k === 'cut' && !d.cut && e.type === 'pointerup') cutTry(e.clientX, e.clientY, true); d = null; last = performance.now(); }
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) document.addEventListener(n, e => { if (!e.target.closest || !e.target.closest('#ita,#owari,button')) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchend', () => Oto.start());

  // はじめての動きだけ、指の影が1回ずつ見せる（覚えたら出ない）
  function kage(t) {
    const ok = w.m.ok, c = w.can(), x = E.x, m = w.m; if (d || !m.goal || performance.now() - last < 1500) return;
    const find = s => m.cells.findIndex((q, i) => i < w.cells() && q.s === s), p = (t % 1.8) / 1.8; let a, b, down = p > 0.35 && p < 0.7;
    if (c.ripe && !ok.trace) { const i = find('ripe'), r = E.centre.hata(i); a = r[0] + p * 40 - 10; b = r[1]; down = true; }
    else if (c.pour && !ok.pour) { const r = E.centre.hata(find('dry')); a = r[0] + p * 40 - 10; b = r[1]; down = true; }
    else if (c.draw && !ok.draw) { [a, b] = E.centre.mizu(); down = p < 0.65; if (down) { x.strokeStyle = '#fffc'; x.lineWidth = 4; x.beginPath(); x.arc(a, b, 24, -1.57, -1.57 + p / 0.65 * 6.28); x.stroke(); } }
    else if (c.lift && !ok.lift) { const k = m.pots.findIndex(q => q.s === 'dekita'); [a, b] = E.centre.nabe(k); down = w.foam(m.pots[k]) > 0.6; }
    else if (c.load && !ok.load) [a, b] = E.centre.nabe(0);
    else if (c.cut && (ok.cut || 0) < 2) { const s = E.sen(0), v = (p - 0.5) * 110; a = s.x + Math.cos(s.a) * v; b = s.y + Math.sin(s.a) * v; down = true; }
    else if (c.hoe && (ok.hoe || 0) < 3) [a, b] = E.centre.hata(find('hard')); else return;
    x.globalAlpha = 0.75; E.cir(a, b + (down ? 0 : -14), down ? 13 : 17, '#fff'); x.strokeStyle = '#3b362e'; x.lineWidth = 2; x.beginPath(); x.arc(a, b + (down ? 0 : -14), down ? 13 : 17, 0, 7); x.stroke(); x.globalAlpha = 1;
  }
  return { set(nw) { w = nw; d = null; live = true; }, stop() { live = false; }, busy: () => !!d, kage,
    tick() { if (d && d.k === 'trace' && d.at) { const i = cellAt(d.at[0], d.at[1]); if (i >= 0) w.trace(i); } } };
})();
