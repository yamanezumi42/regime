// 流れ：起こす → 壊れかけで9マス → リュズが直す → 直したくわで9マス → 種 → 水 → 育つ → 採る → 秒が2つ
'use strict';
(() => {
  const W = H.flow = { step: '', fixed: false }; let t0 = 0, headWait = false, miss = 0, lastCell = 4;
  const C = (i) => H.cellBox(i), T = H.tool; const F = H.field;
  const todo = (st) => F.cells().findIndex((c) => c.st === st);
  W.start = () => {
    H.later = []; H.tweens.length = 0; W.step = 'wake'; W.fixed = false; t0 = 0; headWait = false; miss = 0; lastCell = 4;
    F.reset(); H.fx.reset(); H.ring.reset(); H.act.resetPile(); H.act.hideHead(); H.act.props(); H.log.begin(); F.mark(-1);
    H.$('ryuz').style.transform = 'translate3d(190px,0,0)'; H.$('say').className = ''; H.$('end').className = ''; H.$('cat').classList.remove('joy'); H.$('bed').style.transform = '';
    ['tub', 'basket'].forEach((k) => { H.$(k).style.transform = 'translate3d(0,190px,0)'; H.$(k).classList.remove('call'); }); H.$('pot').style.opacity = 1;
    T.set('hoe0'); Object.assign(T, { bare: false, loose: 0.1, water: 0, fill: 0, scale: 1, al: 1, phase: 'lie', rho: 0.86, lift: 6, bend: 0, bv: 0, lean: 0 }); const b = C(4); T.x = b.cx - 34; T.y = b.cy + 12;
    H.$('night').style.opacity = 0.42; H.hint.set(() => { const x = T.x + 34, y = T.y - 34; return [{ t: 0, x: x + 46, y: y + 90 }, { t: 0.6, x, y }, { t: 0.85, x, y, d: 1 }, { t: 1.2, x, y }, { t: 1.45, x, y, d: 1 }, { t: 1.8, x: x + 12, y: y + 22 }]; }, 0.6);
  };
  /** 最初に触った：首輪が光って、くわが浮く */
  W.wake = () => {
    if (W.step !== 'wake') return; W.step = 'rise'; H.hint.clear(); H.snd.float(); H.act.start(); H.fx.flash(H.catN.x, H.catN.y, 1.3); const x = T.x, y = T.y, b = C(4);
    for (let i = 0; i < 14; i++) H.after(i * 0.03, () => H.fx.mote(H.catN.x, H.catN.y, T.x + H.rnd(0, 90), T.y - H.rnd(10, 60)));
    H.tween(0.75, (k) => { const e = H.back(k); T.rho = H.lerp(0.86, 0.28, e); T.lift = H.lerp(6, 17, e) + Math.sin(k * 3.14) * 34; T.x = H.lerp(x, b.cx, e); T.y = H.lerp(y, b.cy, e); H.$('night').style.opacity = 0.42 * (1 - k); }, () => {
      T.phase = 'up'; T.down = H.held(); W.step = 'till0'; H.hint.set(() => tap(next()), 0.25); });
  };
  /** 次に打つとよいマス＝やりかけの所、無ければ始めから */
  const next = () => { const c = F.cells()[lastCell]; return c && c.st === 0 ? lastCell : todo(0); };
  const tap = (i) => { const b = C(Math.max(0, i)), x = b.cx, y = b.cy + 24; const a = [{ t: 0, x: x + 50, y: y + 80 }, { t: 0.5, x, y }]; for (let k = 0; k < 3; k++) a.push({ t: 0.65 + k * 0.5, x, y, d: 1 }, { t: 0.9 + k * 0.5, x: x + 3, y: y + 8 }); return a; };
  const swipe = (i0, i1, back) => { const a = C(i0), b = C(i1), y = a.cy + 30; const p = [{ t: 0, x: a.cx - 20, y: y + 60 }, { t: 0.4, x: a.cx - 20, y }, { t: 0.5, x: a.cx - 20, y, d: 1 }, { t: 1.15, x: b.cx + 20, y, d: 1 }]; if (back) p.push({ t: 1.75, x: a.cx - 20, y: y - 26, d: 1 }); return p; };
  const ringTo = (k) => () => { const c = H.ringP, q = H.ring.pos(H.ring.index(k)), y = c.y + 4; return [{ t: 0, x: c.x + 40, y: c.y + 70 }, { t: 0.45, x: c.x, y }, { t: 0.55, x: c.x, y, d: 1 }, { t: 1.1, x: c.x, y, d: 1 }, { t: 1.55, x: c.x + q[0], y: c.y + q[1] + 8, d: 1 }, { t: 1.9, x: c.x + q[0], y: c.y + q[1] + 8, d: 1 }, { t: 2.05, x: c.x + q[0] + 8, y: c.y + q[1] + 22 }]; };
  const ringHook = { step: (t, x, y) => { if (t > 0.75 && t < 2) H.ring.show(); if (t >= 2) H.ring.close(); else if (t > 1.1) H.ring.point(x - H.ringP.x, y - H.ringP.y); }, end: () => H.ring.close() };

  W.struck = (n) => { if (!t0) t0 = H.t; lastCell = H.cellAt(T.x, T.y); T.loose = Math.min(1, T.loose + 0.1); if (n === 1) H.act.nod(); };
  W.poke = () => { if (H.act.head.rest) { miss++; const h = H.act.head; if (Math.hypot(h.x - T.x, h.y - T.y) < 74 || miss >= 3) fit(); else H.act.hopHead(); } };
  W.outside = (x, y) => { H.act.touch(x, y, 0, 0); };
  const pop = (i) => { // 頭が抜ける：一瞬止まる → すぽっ → 隣へ転がる
    headWait = true; miss = 0; T.bare = true; T.down = false; T.phase = 'up'; T.t = 0; T.loose = 0; H.snd.pon(); H.act.start(); H.fx.sink(-1.2); H.fx.puff(T.x, T.y - 40, 2); T.bv = -900;
    const c = i % 3, r = Math.floor(i / 3), nx = c === 0 ? 1 : c === 2 ? 1 : (i % 2 ? 2 : 0), ny = H.clamp(r + (r === 0 ? 1 : r === 2 ? -1 : 0), 0, 2), b = C(ny * 3 + nx); H.act.pop(T.x, T.y, b.cx, b.cy + 8);
    H.hint.set(() => { const h = H.act.head; return [{ t: 0, x: h.x + 40, y: h.y + 80 }, { t: 0.45, x: h.x, y: h.y + 12 }, { t: 0.6, x: h.x, y: h.y + 12, d: 1 }, { t: 0.95, x: h.x + 8, y: h.y + 26 }]; }, W.popped ? 3 : 1.1); W.popped = true;
  };
  /** 頭の所へ柄が飛んで、ぽこっ */
  const fit = () => {
    if (!headWait || !H.act.head.rest) return; headWait = false; H.hint.clear(); const h = H.act.head, x = T.x, y = T.y, hx = h.x, hy = h.y + 26; T.down = false; T.phase = 'fit'; h.rest = false; const a = h.a;
    H.tween(0.15, (k) => { const e = H.ease(k); T.x = H.lerp(x, hx, e); T.y = H.lerp(y, hy, e) - Math.sin(k * 3.14) * 14; T.lift = 24 * Math.sin(k * 3.14); T.rho = 0.1; h.a = H.lerp(a % 6.283, 0, e); H.$('head').style.transform = `translate3d(${hx - 39}px,${hy - 76}px,0) rotate(${h.a}rad)`; }, () => {
      H.act.hideHead(); T.bare = false; T.loose = 0.1; T.bv = 700; H.snd.poko(); H.fx.flash(hx, hy - 50, 0.8); H.fx.sparks(hx, hy - 52, 6, 0.7); H.fx.puff(hx, hy, 2); H.fx.sink(1.3); H.act.nod();
      H.tween(0.2, (k) => { T.rho = H.lerp(0.02, 0.28, H.back(k)); T.lift = H.lerp(0, 17, H.back(k)); }, () => { T.phase = 'up'; T.t = 0; T.down = H.held(); H.hint.set(() => tap(next()), 6); });
    });
  };
  W.fitNear = (p) => { const h = H.act.head; if (headWait && h.rest && Math.hypot(h.x - p.x, h.y - p.y) < 52) { fit(); return true; } return headWait && !h.rest; };

  W.tilled = (i) => {
    const n = F.count(1); H.snd.fuka(W.fixed ? n : Math.min(4, n >> 1), W.fixed); H.act.nod(); H.hint.touch();
    if (W.step === 'till0') { if (n === 9) { H.log.half('a', H.t - t0); repair(); } else if (n % 2 === 0) { T.phase = 'hold'; H.after(0.16, () => pop(i)); } }
    else if (W.step === 'till1' && n === 9) { H.log.half('b', H.t - t0); W.step = 'ring1'; H.act.joy(1.3); H.snd.yatta(); H.after(0.7, () => { T.down = false; need('bag'); H.hint.set(ringTo('bag'), 0.2, ringHook); }); }
  };
  const need = (k) => { H.ring.have[k] = true; H.ring.need = k; H.ring.call(true); F.mark(-1); };
  const KAN = [0.95, 1.4, 1.95];
  const repair = () => { // 5秒弱。壊れる → リュズが来る → かん、かん、かーん → 飛んで来る
    W.step = 'fix'; H.hint.clear(); F.mark(-1); T.down = false; T.phase = 'hold'; const q = H.ryuzP, hx = q.x - 84, hy = q.y + q.h * 0.62;
    H.after(0.15, () => { H.snd.pon(); T.bare = true; T.bv = -900; H.act.start(); H.act.pop(T.x, T.y, hx, hy - 30); });
    H.after(0.3, () => H.act.come());
    H.after(0.4, () => { const x = T.x, y = T.y; H.tween(0.5, (k) => { const e = H.ease(k); T.x = H.lerp(x, hx, e); T.y = H.lerp(y, hy, e) - Math.sin(k * 3.14) * 30; T.rho = H.lerp(0.34, 0, e); T.lift = 0; T.scale = H.lerp(1, 0.8, e); }); });
    H.after(0.55, () => { H.snd.roll(); H.tween(0.5, (k) => { H.$('bed').style.transform = `translate3d(${(-k * k * (H.W + 30)).toFixed(1)}px,0,0)`; }, () => { F.reset(); H.tween(0.55, (k) => { H.$('bed').style.transform = `translate3d(${((1 - H.ease(k)) * (H.W + 30)).toFixed(1)}px,0,0)`; }, () => { H.$('bed').style.transform = ''; H.snd.stop(); H.fx.sink(1); [0.15, 0.5, 0.85].forEach((u) => H.fx.puff(H.W * u, H.bed.y + H.bed.h - 4, 2)); }); }); });
    KAN.forEach((s, i) => H.after(s, () => {
      if (!i) { H.act.hideHead(); T.bare = false; } H.snd.kan(i); H.fx.sparks(hx, hy - 50, i === 2 ? 16 : 8, i === 2 ? 1.3 : 1); H.fx.flash(hx, hy - 50, i === 2 ? 2.2 : 1); H.fx.sink(i === 2 ? 1.2 : 0.6); H.act.bump(); T.bv += 500;
      if (i === 2) { T.kind = 'hoe1'; T.head = 0; W.fixed = true; H.ring.face('hoe1'); H.act.pose(2); H.act.bump(20); H.snd.kira(); H.act.joy(1.4); H.act.say('できた！　もう、頭は取れないよ。|……たぶんね。', 4); }
    }));
    H.after(2.55, () => { const x = T.x, y = T.y, b = C(4); H.snd.float(); H.tween(0.55, (k) => { const e = H.ease(k); T.x = H.lerp(x, b.cx, e); T.y = H.lerp(y, b.cy, e) - Math.sin(k * 3.14) * 50; T.scale = H.lerp(0.8, 1, e); T.lift = 24 * e; T.rho = 0.3 * e - Math.sin(k * 3.14) * 0.5; }, () => { T.phase = 'up'; T.t = 0; T.down = H.held(); W.step = 'till1'; t0 = 0; H.hint.set(() => swipe(0, 2, true), 0.15); }); });
    H.after(3.2, () => H.act.pose(0)); H.after(6.1, () => H.act.leave());
  };
  W.take = (k) => { // リングで選んだ
    const kind = k === 'hoe' ? (W.fixed ? 'hoe1' : 'hoe0') : k; if (T.kind === kind && !T.bare) return; if (headWait || ['fix', 'grow', 'pick', 'end'].includes(W.step)) { H.snd.pechi(); return; }
    const b = C(7), c = H.ringP; T.set(kind); H.snd.take(); H.ring.face(kind); H.hint.clear(); H.fx.flash(c.x, c.y - 40, 0.8); T.rho = 0.3;
    H.tween(0.26, (e) => { if (T.down) return; const u = H.ease(e); T.x = H.lerp(c.x, b.cx, u); T.y = H.lerp(c.y - 20, b.cy, u) - Math.sin(e * 3.14) * 26; T.scale = H.lerp(0.4, 1, H.back(e)); }, () => { T.scale = 1; });
    if (H.ring.need !== k) return; H.ring.need = null; H.ring.call(false);
    if (k === 'bag') { W.step = 'seed'; H.hint.set(() => swipe(0, 2), 2.2); }
    if (k === 'can') { W.step = 'water'; H.$('pot').style.opacity = 0; H.act.slide('tub', true); H.$('tub').classList.add('call'); H.hint.set(() => { const o = H.box, a = C(8); return [{ t: 0, x: o.x + 20, y: o.y + 110 }, { t: 0.45, x: o.x + 50, y: o.y + 48 }, { t: 0.55, x: o.x + 50, y: o.y + 48, d: 1 }, { t: 1.1, x: o.x + 50, y: o.y + 48, d: 1 }, { t: 1.7, x: a.cx, y: a.cy + 26, d: 1 }, { t: 2.2, x: C(6).cx, y: a.cy + 26, d: 1 }]; }, 0.7); }
  };
  W.seeded = () => { H.hint.touch(); if (F.count(2) === 9) { W.step = 'ring2'; H.act.joy(1); H.after(0.45, () => { T.down = false; need('can'); H.hint.set(ringTo('can'), 3.5, ringHook); }); } };
  W.scooped = () => { H.$('tub').classList.remove('call'); H.act.nod(); };
  W.watered = () => {
    const n = F.count(3); H.snd.shimi(n); if (n === 9) grow(); else if (T.water <= 0) { H.$('tub').classList.add('call'); H.after(0.2, () => H.act.nod()); }
  };
  const grow = () => { // 早送り：部屋の明かりが2回ゆれて、芽 → 葉 → 実
    W.step = 'grow'; H.hint.clear(); F.mark(-1); H.snd.pour(false); H.act.joy(1.2); H.$('tub').classList.remove('call'); H.after(0.35, () => H.act.slide('tub', false)); T.down = false; const y = T.y; H.tween(0.5, (k) => { T.y = y - k * k * 260; T.al = 1 - k; }, () => { T.kind = null; T.al = 1; });
    H.tween(3.2, (k) => { H.$('night').style.opacity = (0.34 * Math.pow(Math.sin(k * 6.283), 2)).toFixed(3); });
    const od = [4, 0, 8, 2, 6, 1, 7, 3, 5]; od.forEach((c, i) => { H.after(0.7 + i * 0.07, () => { F.grow(c, 'sprout'); H.snd.sprout(i); const b = C(c); H.fx.clods(b.cx, b.cy + 10, 3, 'dark', 0.6); }); H.after(1.85 + i * 0.05, () => { F.grow(c, 'young'); if (i % 3 === 0) H.snd.grow(); }); H.after(2.9 + i * 0.07, () => { F.grow(c, 'grown'); H.snd.sprout(i + 1); const b = C(c); H.fx.clods(b.cx, b.cy + 14, 3, 'dark', 0.7); }); });
    H.after(2.6, () => H.act.slide('basket', true)); H.after(3.7, () => { W.step = 'pick'; H.act.nod(); H.hint.set(() => swipe(6, 8), 1.1); });
  };
  W.pick = () => { const i = H.cellAt(T.x, T.y + 12); if (F.pull(i)) { const b = C(i), n = F.count(5); H.snd.pick(n - 1); H.act.carry(b.cx, b.cy); H.fx.sink(0.5); H.hint.touch(); if (n === 9) W.drop(); } };
  W.drop = () => { if (!H.act.carried()) return; H.after(0.12, () => H.act.toBasket((n) => { if (n === 9) finish(); })); };
  const finish = () => { W.step = 'end'; H.act.joy(99); H.snd.yatta(); H.fx.sparks(H.box.x + 52, H.box.y, 12); H.log.end(); const c = H.log.cur; H.$('n1').textContent = c.a.toFixed(1); H.$('n2').textContent = c.b.toFixed(1); H.after(1.1, () => { H.$('end').className = 'on'; }); };
  let wig = 0;
  W.stepFrame = (dt) => {
    if (W.step === 'till1' && !t0 && T.down && H.cellAt(T.x, T.y) >= 0) t0 = H.t;
    if (W.step === 'pick' && (wig += dt) > 1.3) { wig = 0; F.cells().forEach((c, i) => H.after(i * 0.05, () => F.wiggle(i))); }
    const want = { till0: 0, till1: 0, seed: 1, water: 2 }[W.step]; if (want === undefined || headWait) { F.mark(-1); return; }
    if (T.down) F.mark(H.cellAt(T.x, T.y), false); else if (W.step === 'water' && T.water <= 0) F.mark(-1); else F.mark(W.step === 'till0' ? next() : todo(want), true);
  };
})();
