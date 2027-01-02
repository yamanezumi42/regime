// くわの1打の入口。見本/畑 の作り込んだ1打に差し替える時は、この1つの関数を置き換える
//   Kuwa({ w, masu }) → { utsu(i), kaku(x, k) }
//   w.hoe(i) を1打につき1回呼ぶ（返り値＝1 早すぎ・2 遅い・3 ぴったり・0 まだ振り下ろせない）。masu(i)＝マスの {x, y, s}
window.Kuwa = function ({ w, masu }) {
  const K = KIMARI.hoe; let at = 0, last = 0, t0 = -9;
  return {
    utsu(i) { const q = w.hoe(i); if (q) { at = i; last = q; t0 = w.t; } else E.shake('hata', 0.12); return q; },
    kaku(x) {
      const r = masu(at), d = w.t - t0; if (!r || w.m.cells[at].s !== 'hard') return;
      const up = d < 0.09 ? 0 : Math.min(1, (d - 0.09) / (K.good[0] - 0.09)), just = d >= K.good[0] && d <= K.good[1];
      const cx = r.x + r.s * 0.5, cy = r.y + r.s * 0.5;
      x.save(); x.translate(cx + r.s * 0.34, cy - r.s * 0.1); x.rotate(0.15 - up * 1.15);
      x.fillStyle = '#a9743f'; x.fillRect(-2, -r.s * 0.62, 5, r.s * 0.66); x.fillStyle = just ? '#fff' : '#777'; x.fillRect(-r.s * 0.3, -r.s * 0.64, r.s * 0.34, 8); x.strokeStyle = '#3b362e'; x.lineWidth = 1; x.strokeRect(-r.s * 0.3, -r.s * 0.64, r.s * 0.34, 8); x.restore();
      if (t0 > 0) { x.strokeStyle = just ? '#fff' : '#fff8'; x.lineWidth = just ? 5 : 2; x.beginPath(); x.arc(cx, cy, r.s * (0.16 + 0.3 * (1 - up)) + (just ? 2 : 0), 0, 7); x.stroke(); }
      if (d < 0.3 && last === 3) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.globalAlpha = 1 - d / 0.3; x.beginPath(); x.arc(cx, cy, r.s * (0.3 + d * 1.2), 0, 7); x.stroke(); x.globalAlpha = 1; }
    }
  };
};
