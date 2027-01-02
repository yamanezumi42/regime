// 土台：大きさの決め方・時間・絵の読みこみ。全部の部品は H に付ける（ほかに頼らない・そのまま開ける）
'use strict';
const H = window.H = { t: 0, W: 390, Hh: 844, q: 2, later: [], img: {}, $: (id) => document.getElementById(id) };
H.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
H.lerp = (a, b, k) => a + (b - a) * k;
H.rnd = (a, b) => a + Math.random() * (b - a);
H.ease = (k) => 1 - Math.pow(1 - H.clamp(k, 0, 1), 3);
H.back = (k) => { k = H.clamp(k, 0, 1) - 1; return 1 + k * k * (2.7 * k + 1.7); };
/** 遊びの時計で sec 後に fn（画面を離れている間は進まない） */
H.after = (sec, fn) => { H.later.push({ at: H.t + sec, fn }); };
H.runLater = () => {
  const now = H.later.filter((x) => x.at <= H.t);
  if (!now.length) return;
  H.later = H.later.filter((x) => x.at > H.t);
  now.sort((a, b) => a.at - b.at).forEach((x) => x.fn());
};
/** dur 秒かけて fn(0〜1) */
H.tweens = [];
H.tween = (dur, fn, end) => { H.tweens.push({ t: 0, dur, fn, end }); fn(0); };
H.runTweens = (dt) => {
  for (const w of H.tweens.slice()) {
    w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(k);
    if (k >= 1) { H.tweens.splice(H.tweens.indexOf(w), 1); if (w.end) w.end(); }
  }
};
H.load = (names) => Promise.all(names.map((n) => new Promise((ok) => {
  const im = new Image(); im.onload = im.onerror = () => ok(); im.src = `img/${n}.webp`; H.img[n] = im;
})));

/** 画面の大きさから、畑・猫・リングの場所を決める。畑の画面は動かさない */
H.layout = () => {
  const st = H.$('st'); const W = H.W = st.clientWidth; const h = H.Hh = st.clientHeight;
  H.q = Math.min(window.devicePixelRatio || 1, 3);
  const sb = parseFloat(getComputedStyle(H.$('probe') || document.body).paddingBottom) || 0;
  const foot = 148 + sb;
  const s = H.s = Math.min((W - 28) / 368, (h - foot - 172) / 342, 1.14);
  const bw = 368 * s, bh = 342 * s;
  const b = H.bed = { x: (W - bw) / 2, y: h - foot - bh, w: bw, h: bh };
  const Y = H.floor = b.y - 52;
  const set = (id, o) => { const e = H.$(id).style; for (const k in o) e[k] = typeof o[k] === 'number' ? `${o[k]}px` : o[k]; };
  const sc = Math.max(W / 430, (h - Y) / 500, Y / 400);
  set('scene', { width: 430 * sc, marginLeft: -215 * sc, top: Y - 400 * sc });
  set('bed', { left: b.x, top: b.y, width: bw, height: bh });
  set('soil', { left: 22 * s, top: 22 * s, width: 324 * s, height: 282 * s });
  set('cell', { width: 104 * s, height: 90 * s });
  set('shelf', { width: 96, left: 14, top: Y - 238 });
  set('lamp', { width: 52, left: W - 66, top: Y - 84 }); set('lampglow', { width: 210, height: 210, left: W - 145, top: Y - 145 });
  set('pot', { width: 74, left: W - 78, top: h - sb - 104 });
  set('cat', { left: 10, width: 86, height: 128, top: h - sb - 142 });
  H.catN = { x: 62, y: h - sb - 92 };
  H.ringP = { x: W / 2, y: h - sb - 82 };
  set('ring', { left: W / 2 - 36, top: H.ringP.y - 36 });
  const bx = H.box = { x: W - 112, y: h - sb - 104, w: 104, h: 81 };
  set('tub', { left: bx.x, top: bx.y }); set('basket', { left: bx.x, top: bx.y });
  const rh = Math.min(196, b.y - 20); H.ryuzP = { x: W - 92, y: b.y + 4 - rh, h: rh };
  set('ryuz', { left: W - 92 - rh * 0.32, top: H.ryuzP.y, width: rh * 0.64, height: rh });
  set('say', H.ryuzP.y > 124 ? { top: H.ryuzP.y - 84, maxWidth: W - 44, left: '50%' } : { top: 62, maxWidth: W - 196, left: (W - 160) / 2 });
  const fx = H.$('fx'); const fq = H.fq = Math.min(H.q, 2);
  fx.width = Math.round(W * fq); fx.height = Math.round(h * fq);
  const so = H.$('soil'); H.sq = H.q * s; so.width = Math.round(324 * H.sq); so.height = Math.round(282 * H.sq);
};
/** マス i のまん中と角（画面の点） */
H.cellBox = (i) => {
  const s = H.s, x = H.bed.x + (22 + i % 3 * 108) * s, y = H.bed.y + (22 + Math.floor(i / 3) * 94) * s;
  return { x, y, w: 108 * s, h: 94 * s, cx: x + 54 * s, cy: y + 47 * s };
};
H.cellAt = (x, y) => {
  const u = (x - H.bed.x) / H.s - 22, v = (y - H.bed.y) / H.s - 22;
  return u < 0 || v < 0 || u >= 324 || v >= 282 ? -1 : Math.floor(u / 108) + Math.floor(v / 94) * 3;
};
