// くわが当たった時に、土がどうなるか。穴のふち・ひび・石の横・根の上で、結果が変わる
'use strict';
(() => {
  const S = H.soil, D = H.dig = {}; const px = (u, v) => [H.bed.x + u * H.s, H.bed.y + v * H.s];
  const near = (u, v, e) => Math.min(Math.hypot(e.x - u, e.y - v), Math.hypot(e.a.x - u, e.a.y - v), Math.hypot(e.b.x - u, e.b.y - v));
  const open = (p) => { let o = 0, n = 0; for (const e of p.E) if (e.n >= 0) { n++; if (S.P[e.n].gone) o++; } return o / n; };
  /** 1枚に力を入れる。割れたら true */
  const hurt = (p, d, u, v, pw) => {
    if (p.gone || S.phase !== 'dig') return false; p.hp -= d; S.dirty = true; const a = Math.atan2(p.y - v, p.x - u);
    for (const e of p.E) { if (e.n < 0) continue; e.crack = Math.max(e.crack, H.clamp(d * 1.5, 0, 1)); const o = S.P[e.n].E.find((x) => x.n === p.i); if (o) o.crack = e.crack; }
    if (p.hp > 0) { p.dx += Math.cos(a) * d * 5; p.dy += Math.sin(a) * d * 4; p.vu = Math.max(p.vu, 50 + 110 * d * pw); p.up = Math.max(p.up, 0.5); return false; }
    p.gone = true; const sp = H.rnd(50, 120) * pw, shape = p.E.flatMap((e) => [[e.a.x - p.x, e.a.y - p.y], [e.x - p.x, e.y - p.y]]).map(([x, y]) => [x * 0.5, y * 0.46]);
    S.toss(p.x, p.y, 11, false, Math.cos(a) * sp, Math.sin(a) * sp * 0.8, H.rnd(190, 300) * (0.55 + pw * 0.45), shape);
    for (let i = 0; i < 2; i++) S.toss(p.x + H.rnd(-9, 9), p.y + H.rnd(-7, 7), H.rnd(4, 7.5), true, Math.cos(a) * sp * 1.5 + H.rnd(-50, 50), Math.sin(a) * sp + H.rnd(-40, 40), H.rnd(200, 420) * (0.5 + pw * 0.5));
    return true;
  };
  /** 支えの無くなった板は、少し遅れて、ほろっと落ちる */
  const settle = () => {
    const c = S.P.filter((p) => !p.gone && !p.going && open(p) >= 0.6);
    c.forEach((p, i) => { p.going = true; H.after(0.16 + i * 0.07, () => { if (hurt(p, 9, p.x, p.y - 8, 0.3)) { H.snd.crumble(); settle(); } D.check(); }); });
  };
  D.check = () => {
    if (S.phase !== 'dig' || S.share() < 0.73) return false; S.phase = 'rise'; S.t = 0; const k = S.stone; if (k) popStone(0.6);
    for (const p of S.P) if (!p.gone) { p.gone = true; S.toss(p.x, p.y, 9, false, H.rnd(-40, 40), H.rnd(-30, 30), H.rnd(160, 240)); }
    for (const c of S.clods) { if (c.rest) { c.rest = false; c.dz = H.rnd(150, 290); c.du = H.rnd(-22, 22); c.dv = H.rnd(-16, 16); c.va = H.rnd(-5, 5); } c.gone = true; }
    H.game.done(); return true;
  };
  const popStone = (pw) => {
    const k = S.stone, [x, y] = px(k.x, k.y); S.stone = null; S.dirty = true; H.snd.pop(); H.fx.puff(x, y, 3, 1.1); H.fx.sink(-1.4);
    for (const p of S.P) { const d = Math.hypot(p.x - k.x, p.y - k.y); if (d < 72) H.after(0.03 + d / 700, () => { hurt(p, d < 36 ? 2 : 0.85, k.x, k.y, 0.9); }); } H.after(0.16, () => { settle(); D.check(); });
    H.game.flyStone(x, y, k.r * 2.5 * H.s, pw);
  };
  /** (x,y) を強さ p（0.4 軽く〜1.25 うまく）で打つ。返り値＝何に当たったか */
  D.hit = (x, y, p, well) => {
    const u = (x - H.bed.x) / H.s, v = (y - H.bed.y) / H.s; if (S.phase !== 'dig') return { kind: 'soft', broke: 0 }; if (u < -6 || v < -6 || u > S.CW + 6 || v > S.CH + 6) return { kind: 'out', broke: 0 };
    const k = S.stone, kd = k ? Math.hypot(k.x - u, (k.y - v) * 1.1) : 999; let kind = S.at(u, v).gone ? 'soft' : 'crust', f = 1;
    for (const c of S.clods) { const d = Math.hypot(c.u - u, c.v - v); if (c.rest && d < 52 + 20 * p) { const w = (1 - d / 80) * p; c.rest = false; c.n = 1; c.z = 1; c.dz = H.rnd(150, 260) * w; c.du = (c.u - u) * 2.4 * w; c.dv = (c.v - v) * 2 * w; c.va = H.rnd(-6, 6); } }
    if (kd < k?.r * 0.85) { k.loose = Math.min(0.9, k.loose + p * 0.25); k.vt += (u < k.x ? 1 : -1) * 6 * p; S.dirty = true; return { kind: 'stone', broke: 0 }; }
    if (kd < k?.r + 32) { k.loose += p * (well ? 1.1 : 0.62); k.vt += (u < k.x ? 1 : -1) * 5 * p; if (k.loose >= 1) { H.after(0.05, () => { if (S.stone) popStone(1); }); return { kind: 'lever', broke: 1 }; } }
    const r = S.root; if (r && !r.cut) {
      let m = 99; for (let i = 0; i < 5; i++) { const a = r.p[i], b = r.p[i + 1], t = H.clamp(((u - a[0]) * (b[0] - a[0]) + (v - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2), 0, 1); m = Math.min(m, Math.hypot(a[0] + (b[0] - a[0]) * t - u, a[1] + (b[1] - a[1]) * t - v)); }
      if (m < 15) { // 切れると、はねた根が、上の土を左右へめくっていく
        r.hp -= p; r.tw = 1; S.dirty = true; if (r.hp > 0) { kind = 'root'; f = 0.35; } else { kind = 'cut'; f = 0.8; r.cut = H.clamp(u, 20, S.CW - 20); r.t = 0; for (const q of S.P) { const ry = r.p[H.clamp(Math.round(q.x / S.CW * 5), 0, 5)][1]; if (Math.abs(q.y - ry) < 26) H.after(0.05 + Math.abs(q.x - u) / 620, () => { if (hurt(q, 0.95, q.x, q.y + 12, 0.8)) H.snd.crumble(); D.check(); }); } }
      }
    }
    // まわりの板へ。穴のふち（となりが空いている板）は、よく割れる
    const R = 30 + 34 * p; let broke = 0, edge = 0; const list = S.P.filter((q) => !q.gone).map((q) => [q, Math.max(0, Math.hypot(q.x - u, q.y - v) - 8), open(q)]);
    for (const [q, d, o] of list) { if (d > R) continue; if (o > 0) edge++; if (hurt(q, p * f * (0.34 + 0.9 * (1 - d / R)) * (1 + o * 1.3), u, v, p)) broke++; }
    // ひびの上をうまく打つと、ひびが走って、先の方までゆるむ
    let ran = 0; if (well && kind === 'crust' && S.P.some((q) => q.E.some((e) => e.old && near(u, v, e) < 16))) for (const q of S.P) { const e = q.E.find((z) => z.old); if (e && !q.gone) { ran++; const d = Math.hypot(q.x - u, q.y - v); H.after(0.04 + d / 900, () => { if (hurt(q, 0.44, u, v, 0.7)) D.check(); }); } }
    settle(); H.after(0.1, D.check); return { kind: ran > 2 ? 'run' : kind, broke, edge };
  };
  /** 次に打つとよい所（リズムの時は、くわが自分で動く）＝近くて、穴のとなりの板 */
  D.next = (x, y) => { const u = (x - H.bed.x) / H.s, v = (y - H.bed.y) / H.s, k = S.stone; let m = null, b = 1e9; for (const p of S.P) { if (p.gone) continue; let d = Math.hypot(p.x - u, p.y - v) - open(p) * 34; if (k && Math.hypot(k.x - p.x, k.y - p.y) < k.r * 0.9) d += 60; if (d < b) { b = d; m = p; } } return m ? px(m.x, m.y) : [x, y]; };
})();
