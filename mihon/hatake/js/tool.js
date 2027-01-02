// 道具の動き。T.x,T.y＝道具の先が当たる所（指の少し上）。指には1こまも遅れず付き、遅さは「打つ・刺さる・引き抜く」の動きで出す
'use strict';
(() => {
  const T = H.tool = { kind: null, x: 0, y: 0, rho: 0.3, lift: 22, bend: 0, bv: 0, lean: 0, lv: 0, head: 0, loose: 0, phase: 'up', t: 0, off: 32, down: false, water: 0, fill: 0, tilt: 0, dock: 0, scale: 1, al: 1, off2: 0, bare: false, flash: 0 };
  const LIM = 24; let queue = false, moved = 0, dist = 0, last = null, seedLock = -1, fillHold = 0;
  T.home = () => { const b = H.cellBox(4); T.x = b.cx; T.y = b.cy; T.phase = 'up'; T.t = 0; T.down = false; queue = false; };
  T.set = (k) => { T.kind = k; T.tilt = 0; T.down = false; queue = false; T.phase = 'up'; T.t = 0; T.flash = 1; H.snd.pour(false); };
  const aim = (p) => { T.x = H.clamp(p.x, 12, H.W - 12); T.y = p.y - T.off; };
  T.press = (p) => {
    // 押したマスに当たるように、始めだけ浮かせる幅を縮める。動かすと 34 まで広がる
    const i = H.cellAt(p.x, p.y); T.off = i < 0 ? 32 : H.clamp(p.y - H.cellBox(i).y - 12, 4, 32);
    T.down = true; moved = 0; dist = 0; aim(p); last = { x: T.x, y: T.y }; seedLock = -1;
    if (T.kind === 'hoe0') { if (T.phase === 'up') strike(); else queue = true; }
    if (T.kind === 'hoe1') chop(1, 24);
    act();
  };
  T.move = (p) => {
    const ox = T.x, oy = T.y; T.off = Math.min(34, T.off + Math.hypot(p.x - (T.px ?? p.x), p.y - (T.py ?? p.y)) * 0.25); T.px = p.x; T.py = p.y; aim(p);
    const d = Math.hypot(T.x - ox, T.y - oy); moved += d; T.lv -= (T.x - ox) * 0.05;
    if (T.kind === 'hoe1' && T.down) {
      if (!last) last = { x: T.x, y: T.y }; dist += d; const any = H.field.sweep(last.x, last.y, T.x, T.y, 19); last = { x: T.x, y: T.y };
      if (dist > 27) { dist = 0; chop(any ? 1 : 0.35, 0, T.x - ox); }
    }
    act();
  };
  T.release = () => { T.down = false; last = null; T.px = T.py = undefined; H.snd.pour(false); };
  /** 種・水は、通った所で起きる */
  const act = () => {
    if (!T.down || T.kind !== 'bag') return; const i = H.cellAt(T.x, T.y); if (i === seedLock) return; seedLock = i;
    if (H.field.seed(i)) { const b = H.cellBox(i), n = H.field.count(2) - 1; H.snd.seed(n); H.fx.add('seed', T.x - 4, T.y - 30, (b.cx - T.x) * 3, 40, { g: 700, life: 0.24, end: () => { H.field.cover(i); H.fx.puff(b.cx, b.cy + 6, 1, 0.9); H.fx.clods(b.cx, b.cy + 4, 3, 'dark', 0.5); } }); H.flow.seeded(i); T.bv += 3; }
  };
  /** 直したくわ：さくっと刻む */
  const chop = (v, r, dir = 0) => {
    const inside = H.cellAt(T.x, T.y) >= 0; if (r && inside) H.field.sweep(T.x, T.y, T.x, T.y, r);
    T.phase = 'chop'; T.t = 0; T.bv += (dir < 0 ? -1 : 1) * 130 * v; if (!inside) return;
    H.snd.saku(v); if (v > 0.5) { H.fx.clods(T.x, T.y, 4, 'dark', 0.85, dir > 0 ? -1 : dir < 0 ? 1 : 0); H.fx.sink(0.4); if (Math.random() < 0.4) H.fx.puff(T.x, T.y, 1, 0.8); }
  };
  const strike = () => { queue = false; moved = 0; T.phase = 'down'; T.t = 0; };
  const impact = () => {
    T.phase = 'stuck'; T.t = 0; T.rho = -0.05; T.lift = 0;
    if (T.bare) { H.snd.pechi(); H.fx.puff(T.x, T.y, 1, 0.5); T.bv += 260; H.flow.poke(); return; }
    const n = H.field.hit(T.x, T.y);
    if (n > 0) { H.snd.thud(n); H.fx.clods(T.x, T.y, 5 + n, 'dry', 1.05); H.fx.puff(T.x, T.y, 2); H.fx.sink(1.5); T.bv += 420; if (T.loose > 0.25) H.snd.rattle(T.loose); H.flow.struck(n); return; }
    const i = H.cellAt(T.x, T.y); T.bv += 300; if (i >= 0) { H.snd.pechi(); H.fx.clods(T.x, T.y, 2, 'dark', 0.5); } else H.flow.outside(T.x, T.y);
  };
  T.step = (dt) => {
    T.t += dt; T.flash = Math.max(0, T.flash - dt * 4);
    T.bv += (-T.bend * 900 - T.bv * 13) * dt; T.bend = H.clamp(T.bend + T.bv * dt, -26, 26);
    T.lv += (-T.lean * 160 - T.lv * 14) * dt; T.lean = H.clamp(T.lean + T.lv * dt, -0.4, 0.4);
    const k = T.kind; if (!k) return; const bob = T.down ? 0 : Math.sin(H.t * 2.4) * 3;
    if (k === 'hoe0') {
      const sh = Math.max(0, 1 - T.t * 2.2); T.head = T.bare ? 0 : T.loose * (0.16 + Math.sin(H.t * 31) * 0.2 * sh + Math.sin(H.t * 3) * 0.05);
      if (T.phase === 'down') { const e = Math.min(1, T.t / 0.085); T.rho = H.lerp(0.28, -0.05, e * e); T.lift = H.lerp(17, 0, e * e); if (e >= 1) impact(); }
      else if (T.phase === 'stuck') { T.rho = -0.05; T.lift = 0; if (T.t > 0.1) { T.phase = 'pull'; T.t = 0; } }
      else if (T.phase === 'pull') { // 土に食いこんで、しなってから、すぽっと抜ける
        const e = T.t / 0.4;
        if (e < 0.5) { T.bv += 950 * dt * (e < 0.42 ? 9 : 0); T.rho = -0.05 + e * 0.1; T.lift = 0; T.got = false; }
        else { if (!T.got) { T.got = true; H.snd.pull(); H.fx.clods(T.x, T.y, 2, 'dry', 0.7); T.bv -= 260; } const f = H.back((e - 0.5) * 2); T.rho = H.lerp(0, 0.28, f); T.lift = H.lerp(0, 17, f); }
        if (e >= 1) { T.phase = 'up'; T.t = 0; }
      } else if (T.phase === 'up') { T.rho = 0.28 + Math.sin(H.t * 2.4) * 0.02; T.lift = 17 + bob; if (queue || (T.down && moved > 15)) strike(); }
    } else if (k === 'hoe1') {
      T.head = 0;
      if (T.phase === 'chop' && T.t < 0.16) { const a = Math.sin(Math.min(1, T.t / 0.16) * Math.PI); T.rho = a * 0.15 - 0.03; T.lift = a * 9; }
      else if (T.down) { T.rho = H.lerp(T.rho, 0, 0.3); T.lift = H.lerp(T.lift, 2, 0.3); } else { const e = 1 - Math.exp(-dt * 16); T.rho = H.lerp(T.rho, 0.26, e); T.lift = H.lerp(T.lift, 17 + bob, e); }
    } else {
      const pour = T.down && (k === 'bag' || T.water > 0) && H.cellAt(T.x, T.y) >= 0; T.tilt = H.lerp(T.tilt, pour ? 1 : 0, 1 - Math.exp(-dt * 22)); T.lift = bob;
      if (k === 'can') water(dt, pour);
    }
  };
  T.CAP = 5;
  const water = (dt, pour) => {
    const b = H.box, near = T.down && T.x > b.x - 26 && T.y > b.y - 44; // 水おけの上
    T.dock = H.lerp(T.dock, near ? 1 : 0, 1 - Math.exp(-dt * 14));
    if (near && T.water < T.CAP) { fillHold += dt; T.fill = Math.min(1, fillHold / 0.3); if (fillHold > 0.3) { T.water = T.CAP; H.snd.scoop(); for (let i = 0; i < 16; i++) H.fx.add('drop', b.x + 52 + H.rnd(-22, 22), b.y + 26, H.rnd(-110, 110), H.rnd(-260, -110), { s: H.rnd(0.9, 1.5), life: 0.55 }); H.flow.scooped(); } } else if (!near) { fillHold = 0; T.fill = 0; }
    H.snd.pour(pour && T.tilt > 0.4); if (!pour || T.tilt < 0.4) return;
    for (let i = 0; i < 2; i++) H.fx.add('drop', T.x + H.rnd(-9, 9), T.y - 34, H.rnd(-26, 26), H.rnd(150, 230), { g: 700, life: H.rnd(0.12, 0.19), va: 0, s: H.rnd(0.8, 1.2), end: (p) => { if (Math.random() < 0.55) H.fx.add('drop', p.x, p.y, H.rnd(-90, 90), H.rnd(-150, -60), { life: 0.26, s: 0.62 }); if (Math.random() < 0.1) H.fx.add('ring', p.x, p.y, 0, 0, { g: 0, life: 0.3, grow: 1, s: 0.6, va: 0 }); } });
    const r = H.field.water(T.x, T.y, dt); if (r === 2) { T.water--; H.flow.watered(H.cellAt(T.x, T.y)); if (T.water <= 0) { H.snd.pour(false); H.snd.empty(); } }
  };
  T.LIM = LIM;
})();
