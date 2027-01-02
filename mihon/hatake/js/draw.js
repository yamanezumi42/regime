// 道具の絵。くわは柄を細く切ってつなぎ、本当にしならせる。小さい canvas を指の所へ動かす
'use strict';
(() => {
  const Z = 290, AX = 118, AY = 246, K = 0.8; let g, cv, q = 2, shown = '';
  const D = H.draw = {};
  D.init = () => { cv = H.$('tool'); q = Math.min(H.q, 2.5); cv.width = cv.height = Z * q; cv.style.width = cv.style.height = `${Z}px`; g = cv.getContext('2d'); };
  const hoe = (T) => {
    const old = T.kind === 'hoe0', sh = H.img[old ? 'shaft_old' : 'shaft_new'], hd = H.img[old ? 'head_old' : 'head_new'];
    const a = -(0.92 + 0.5 * H.clamp((T.x / H.W - 0.45) * 1.6, 0, 1)); // 右の端では立てる（画面から出さない）
    const L = 172 * K, sx = AX - 2, sy = AY - 66 * K - T.lift, gx = sx + Math.cos(a) * L, gy = sy + Math.sin(a) * L, rot = T.rho + T.lean;
    const nx = -Math.sin(a), ny = Math.cos(a), at = (t) => { const b = T.bend * t * t; return [sx + Math.cos(a) * L * t + nx * b, sy + Math.sin(a) * L * t + ny * b]; };
    const e = at(1); // にぎりを中心に回し、先が横へ逃げた分は戻す（当たる所の真上に浮く）
    const vx = AX - e[0], vy = AY - e[1], dx = vx - (vx * Math.cos(rot) - vy * Math.sin(rot)); g.translate(e[0] + dx * 0.9, e[1]); g.rotate(rot); g.translate(-e[0], -e[1]);
    const n = 14, w = 216 / n; // 絵は 216 幅・柄の付け根＝24
    for (let i = n - 1; i >= 0; i--) {
      const t0 = (i * w - 30) / 172, t1 = ((i + 1) * w - 30) / 172, p = at(t0), r = at(t1); g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(r[1] - p[1], r[0] - p[0]));
      g.drawImage(sh, i * w * 3, 0, w * 3, 204, 0, -34 * K, Math.hypot(r[0] - p[0], r[1] - p[1]) + 0.6, 68 * K); g.restore();
    }
    if (!T.bare) { g.save(); g.translate(sx, sy); g.rotate(T.head + (T.bend * 0.006)); g.translate(Math.abs(T.head) * 6, Math.abs(T.head) * 14); g.drawImage(hd, -48 * K, -34 * K, 98 * K, 126 * K); g.restore(); }
    return [gx, gy, a];
  };
  const SH = [0, 0];
  D.step = () => {
    const T = H.tool; const vis = T.kind ? '1' : '0'; if (vis !== shown) { shown = vis; cv.style.opacity = vis; } if (!T.kind) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(q, 0, 0, q, 0, 0); g.globalAlpha = T.al;
    // 影：浮いている分だけ、下に離れて薄い
    const up = T.kind.startsWith('hoe') ? T.lift : 30; g.fillStyle = `rgba(40,20,10,${(0.34 - Math.min(0.2, up * 0.006)).toFixed(3)})`; g.beginPath(); g.ellipse(AX + up * 0.25, AY + 3, 21 - up * 0.15, 7, 0, 0, 7); g.fill();
    if (T.scale !== 1) { g.translate(AX, AY); g.scale(T.scale, T.scale); g.translate(-AX, -AY); }
    SH[0] = AX + 70; SH[1] = AY - 150;
    if (T.kind.startsWith('hoe')) { const e = hoe(T); SH[0] = e[0]; SH[1] = e[1]; }
    else if (T.kind === 'bag') { const w = 140 * 0.66, h = 144 * 0.66; g.translate(AX + 8, AY - 62 + T.lift); g.rotate(-1.75 * T.tilt + T.lean + T.bend * 0.01); g.drawImage(H.img.bag, -w / 2, -h / 2, w, h); }
    else if (T.kind === 'can') { // 口の先を指の上に合わせてかたむける
      const k = 0.74; g.translate(AX - 62 * T.dock, AY - 40 + T.lift - 16 * T.dock); g.rotate(-0.42 * T.tilt + T.lean); g.drawImage(H.img.can, -33 * k, -61 * k, 182 * k, 150 * k);
      { const f = T.fill > 0 && T.water < T.CAP ? T.fill : T.water / T.CAP; const x = 61 * k, y = 31 * k; g.fillStyle = '#3a2418'; g.beginPath(); g.roundRect(x - 8, y - 19, 16, 38, 8); g.fill(); g.fillStyle = '#f6efdd'; g.beginPath(); g.roundRect(x - 5, y - 16, 10, 32, 5); g.fill(); g.fillStyle = '#4fb9dc'; g.beginPath(); g.roundRect(x - 5, y + 16 - 32 * f, 10, 32 * f, 5); g.fill(); }
    }
    cv.style.transform = `translate3d(${(T.x - AX).toFixed(1)}px,${(T.y - AY).toFixed(1)}px,0)`;
  };
  /** 光の粒が集まる所（柄のにぎり） */
  D.grip = () => [H.tool.x - AX + SH[0], H.tool.y - AY + SH[1]];
})();
