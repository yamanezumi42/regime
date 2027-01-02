// 1マスの見本：場所決め・指・音・記録。1マス耕し終わると、次の新しいマスが来る（ふつう → 石 → 根 のくり返し）
'use strict';
(() => {
  const G = H.game = { n: 0, hits: 0, t0: 0, busy: false }, T = H.tool, S = H.soil; H.stop = 0; H.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KIND = ['plain', 'stone', 'root']; let recs = []; const KEY = 'mihon-utsu';
  try { recs = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* 読めない時は空から */ }
  const calm = H.fx.sink; H.fx.sink = (p) => { if (!H.calm) calm(p); };

  /* ---- 音：打った所・強さで変える。同じ高さを続けて鳴らさない ---- */
  const N = H.snd, tone = N.tone, hiss = N.hiss, r = H.rnd; let lastV = 1; const vary = () => { let v; do v = r(0.88, 1.13); while (Math.abs(v - lastV) < 0.06); lastV = v; return v; };
  const SC = [0, 3, 5, 7, 10, 12];
  N.grab = () => tone(320, 380, 0.03, 0.04, 'triangle');
  N.lift = () => { hiss(300, 1.2, 0.3, 0.05, 0, 'bandpass', 700, 0.12); tone(r(150, 170), r(190, 215), 0.16, 0.025, 'sawtooth', 0.08); };
  N.clack2 = (v = 1) => { tone(1150 * vary(), 820, 0.035, 0.2 * v, 'triangle'); tone(2300, 1900, 0.02, 0.07 * v, 'triangle'); };
  N.swing = (p) => hiss(500, 0.9, 0.1, 0.1 + 0.12 * p, 0, 'bandpass', 1900, 0.06);
  N.pull2 = (p) => { hiss(520, 2, 0.09, 0.13 + 0.08 * p, 0, 'bandpass', 1300, 0.015); tone(r(180, 220), r(290, 340), 0.07, 0.05, 'sine'); };
  N.hit = (k, p, lv, broke) => {
    const v = vary(); if (k === 'demo') { tone(150 * v, 70, 0.1, 0.25); return; }
    if (k === 'stone') { tone(1480 * v, 1440 * v, 0.28, 0.26, 'triangle', 0, 0.001); tone(3900 * v, 3800 * v, 0.14, 0.1, 'sine', 0, 0.001); hiss(4200, 1, 0.03, 0.3); tone(190, 90, 0.07, 0.3); return; }
    if (k === 'root') { [0, 0.045, 0.1, 0.17].forEach((a, i) => tone(165 * v * (1 - i * 0.03), 140 * v, 0.1, 0.34 - i * 0.07, 'triangle', a)); hiss(700, 1, 0.05, 0.2); return; }
    const b = k === 'soft' ? 96 : 122; tone(b * v * (1.12 - p * 0.14), 40, 0.1 + 0.13 * p, 0.35 + 0.5 * p); hiss(k === 'soft' ? 620 * v : 1000 * v, 1, 0.06 + 0.06 * p, 0.28 + 0.3 * p); if (k !== 'soft') hiss(2900 * v, 2.2, 0.035, 0.1 + 0.16 * p);
    for (let i = 0; i < Math.min(5, broke + (k === 'run' ? 2 : 0)); i++) hiss(r(1300, 3000), 5, 0.03, 0.15, 0.025 + i * r(0.018, 0.036)); // 割れた枚数だけ、ぱらっ
    if (k === 'cut') { hiss(3000, 1.4, 0.05, 0.4); tone(520, 190, 0.07, 0.3, 'triangle'); } if (k === 'run') [0, 0.05, 0.09, 0.15].forEach((a) => hiss(r(2200, 3600), 3.5, 0.025, 0.24, 0.03 + a));
    if (T.mode === 'beat' && lv) { const f = 196 * 2 ** (SC[lv] / 12); tone(f, f, 0.2, 0.05 + lv * 0.018, 'triangle', 0.01); }
  };
  N.drop = (size, v) => { const k = H.clamp(size / 12, 0.4, 1.2); tone((330 - 170 * k) * vary(), 90, 0.05, 0.16 * k * H.clamp(v, 0.3, 1)); hiss(1900 - 900 * k, 1.5, 0.03, 0.1 * k); };
  N.crumble = () => { for (let i = 0; i < 3; i++) hiss(r(900, 2000), 3, 0.035, 0.13, i * r(0.02, 0.04)); };
  N.pop = () => { tone(170, 620, 0.08, 0.5); hiss(800, 1, 0.07, 0.35); tone(90, 50, 0.16, 0.4, 'sine', 0.03); };
  N.rise3 = () => [0.07, 0.18, 0.29].forEach((a, i) => { tone(150 + i * 26, 64, 0.16, 0.5, 'sine', a); hiss(520, 0.8, 0.14, 0.34, a, 'lowpass', 230, 0.01); const f = 262 * 2 ** ([0, 4, 7][i] / 12); tone(f, f, i === 2 ? 0.45 : 0.16, 0.1, 'triangle', a + 0.02); });

  /* ---- 場所 ---- */
  const layout = () => {
    const st = H.$('st'), W = H.W = st.clientWidth, h = H.Hh = st.clientHeight; H.q = Math.min(window.devicePixelRatio || 1, 3); H.fq = Math.min(H.q, 2);
    const s = H.s = Math.min((W - 76) / S.CW, (h - 380) / S.CH, 1.5), w = S.CW * s, bh = S.CH * s, y = Math.min(h - 156 - bh, h * 0.5 + 40 - bh * 0.3); H.bed = { x: (W - w) / 2, y, w, h: bh };
    const b = H.$('bed').style; b.left = `${H.bed.x - 12}px`; b.top = `${y - 12}px`; b.width = `${w + 24}px`; b.height = `${bh + 24}px`; const Y = y - 44, sc = Math.max(W / 430, (h - Y) / 500, Y / 400), c = H.$('scene').style; c.width = `${430 * sc}px`; c.marginLeft = `${-215 * sc}px`; c.top = `${Y - 400 * sc}px`;
    Object.assign(H.$('cat').style, { left: '10px', width: '86px', height: '128px', top: `${h - 146}px` }); H.catN = { x: 62, y: h - 96 }; const f = H.$('fx'); f.width = Math.round(W * H.fq); f.height = Math.round(h * H.fq); S.fit(); const e = H.$('soil').style; e.left = '8px'; e.top = '8px';
  };

  /* ---- 流れ ---- */
  G.next = (first) => {
    const bed = H.$('bed'), W = H.W; S.fresh(KIND[G.n % 3]); G.hits = 0; G.t0 = 0; if (first) { G.busy = false; hint(0.4); return; }
    H.tween(0.34, (k) => { bed.style.transform = `translate3d(${((1 - H.ease(k)) * W).toFixed(1)}px,0,0)`; }, () => { bed.style.transform = ''; G.busy = false; H.snd.stop(); H.fx.sink(1); hint(5); });
  };
  G.struck = (res, p, well) => { if (!G.t0) G.t0 = H.t; G.hits++; G.last = res; if (well || p > 0.9) hop(6); H.hint.touch(); };
  G.done = () => {
    G.busy = true; H.snd.rise3(); H.fx.sink(1.5); H.after(0.34, () => H.fx.sink(2)); [0.2, 0.5, 0.8].forEach((u, i) => H.after(0.08 + i * 0.11, () => H.fx.puff(H.bed.x + H.bed.w * (0.3 + i * 0.2), H.bed.y + H.bed.h * u, 3, 1.3)));
    H.$('cat').classList.add('joy'); hop(16); recs.push({ m: T.mode, k: KIND[G.n % 3], n: G.hits, s: +(H.t - G.t0).toFixed(1) }); recs = recs.slice(-60); try { localStorage.setItem(KEY, JSON.stringify(recs)); } catch { /* 覚えない設定の端末 */ }
    const id = G.id = (G.id || 0) + 1; H.after(1.35, () => { if (id !== G.id) return; H.$('cat').classList.remove('joy'); G.n++; H.snd.whoosh(); H.tween(0.3, (k) => { H.$('bed').style.transform = `translate3d(${(-k * k * H.W).toFixed(1)}px,0,0)`; }, () => { S.clods = []; G.next(); }); });
  };
  N.whoosh = () => hiss(300, 1, 0.3, 0.12, 0, 'bandpass', 900, 0.15);
  /** 抜けた石は、弧をえがいて、土の外へ転がる */
  G.flyStone = (x, y, w) => {
    const im = new Image(); im.src = 'img/stone.webp'; im.alt = ''; im.style.cssText = `position:absolute;left:0;top:0;width:${w}px;will-change:transform`; H.$('world').append(im); const tx = x < H.W / 2 ? H.rnd(20, 90) : H.rnd(H.W - 90, H.W - 20), ty = H.bed.y - H.rnd(26, 36), d = tx < x ? -1 : 1;
    H.tween(0.56, (k) => { im.style.transform = `translate3d(${(H.lerp(x, tx, k) - w / 2).toFixed(1)}px,${(H.lerp(y, ty, k) - Math.sin(k * 3.14) * 130 - w * 0.4).toFixed(1)}px,0) rotate(${(d * 330 * k).toFixed(0)}deg)`; }, () => { H.snd.drop(16, 1); H.fx.puff(tx, ty + 8, 2, 0.8); H.fx.sink(0.9); const x1 = tx + d * 12; H.tween(0.25, (k) => { im.style.transform = `translate3d(${(H.lerp(tx, x1, k) - w / 2).toFixed(1)}px,${(ty - Math.sin(k * 3.14) * 9 - w * 0.4).toFixed(1)}px,0) rotate(${(d * (330 + 30 * k)).toFixed(0)}deg)`; }); G.stones.push(im); if (G.stones.length > 4) G.stones.shift().remove(); });
  }; G.stones = [];
  let hp = null; const hop = (h) => { hp = { t: 0, h }; };
  const cat = (dt) => { let y = 0; if (hp) { hp.t += dt / 0.28; if (hp.t >= 1) hp = null; else y = -Math.sin(hp.t * 3.14) * hp.h; } H.$('cat').style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; H.$('cat').lastElementChild.style.opacity = T.down ? 0.9 : 0.35; };
  /** 光る指が1回だけ演じる（くわも動く）。触ったら消える */
  const hint = (w) => {
    const b = H.bed, x = b.x + b.w * 0.5, y = b.y + b.h * 0.5; let was = false;
    const pts = T.mode === 'aim' ? [{ t: 0, x: x + 40, y: y + 90 }, { t: 0.45, x, y }, { t: 0.5, x, y, d: 1 }, { t: 1.28, x, y, d: 1 }, { t: 1.3, x, y }, { t: 1.9, x: x + 6, y: y + 14 }] : [{ t: 0, x: x + 40, y: y + 90 }, { t: 0.45, x, y }, ...[0, 1, 2, 3].flatMap((i) => { const t = 0.5 + i * (i ? 0.555 : 0) + (i ? 0.1 : 0); return [{ t, x, y, d: 1 }, { t: t + 0.12, x, y, d: 1 }, { t: t + 0.14, x: x + 3, y: y + 7 }]; }), { t: 2.9, x: x + 6, y: y + 14 }];
    H.hint.set(() => { T.x = x; T.y = y; was = false; return pts; }, w, { step: (t, hx, hy, d) => { if (!!d === was) return; was = !!d; if (was) { T.press({ x, y }); T.demo = true; } else if (T.demo) T.release(); }, end: () => { if (T.demo) { T.demo = false; T.reset(); } } });
  };
  G.mode = (m, first) => { T.mode = m; G.n = 0; G.id = (G.id || 0) + 1; H.later = []; H.tweens.length = 0; H.$('bed').style.transform = ''; H.$('cat').classList.remove('joy'); H.fx.reset(); G.stones.splice(0).forEach((x) => x.remove()); document.querySelectorAll('#world > img:not(#scene)').forEach((x) => x.remove()); T.reset(); T.x = H.bed.x + H.bed.w / 2; T.y = H.bed.y + H.bed.h / 2; document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.m === m)); G.next(true); if (!first) H.snd.pi(); };

  /* ---- 指 ---- */
  const st = H.$('st'); let pid = null; const at = (e) => ({ x: e.clientX, y: e.clientY }), skip = (e) => e.target.closest('button,#rec');
  st.addEventListener('pointerdown', (e) => { H.snd.wake(); if (skip(e)) return; e.preventDefault(); if (pid !== null || !H.ready) return; const p = at(e), b = H.bed; H.hint.touch(); if (G.busy || p.x < b.x - 30 || p.x > b.x + b.w + 30 || p.y < b.y - 30 || p.y > b.y + b.h + 60) return; pid = e.pointerId; try { st.setPointerCapture(pid); } catch { /* もう離れている */ } T.press(p); });
  st.addEventListener('pointermove', (e) => { if (e.pointerId === pid) T.move(at(e)); });
  const up = (e) => { if (e.pointerId !== pid) return; pid = null; T.release(); }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  ['touchstart', 'touchmove'].forEach((k) => st.addEventListener(k, (e) => { if (!skip(e)) e.preventDefault(); }, { passive: false })); ['touchend', 'click'].forEach((k) => document.addEventListener(k, () => H.snd.wake(), true));
  ['gesturestart', 'contextmenu', 'dblclick', 'selectstart', 'dragstart'].forEach((k) => document.addEventListener(k, (e) => e.preventDefault()));
  document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => G.mode(b.dataset.m)));
  H.$('snd').addEventListener('click', () => { const v = !H.snd.on(); H.snd.set(v); H.$('snd').classList.toggle('off', !v); if (v) H.snd.pi(); });
  { let id = 0; const m = H.$('mark'), box = H.$('rec'); m.addEventListener('pointerdown', () => { if (box.classList.toggle('on', false)) return; id = setTimeout(() => { const t = document.createElement('table'); const row = (tag, a) => { const tr = document.createElement('tr'); a.forEach((x) => { const c = document.createElement(tag); c.textContent = x; tr.append(c); }); t.append(tr); }; row('th', ['打ち方', '土', '打った数', '秒']); recs.slice(-12).forEach((x) => row('td', [x.m === 'aim' ? 'ねらう' : 'リズム', { plain: 'ふつう', stone: '石', root: '根' }[x.k], x.n, x.s])); box.replaceChildren(t); box.classList.add('on'); }, 600); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((k) => m.addEventListener(k, () => clearTimeout(id))); box.addEventListener('pointerdown', () => box.classList.remove('on')); }

  /* ---- 毎こま。当たった瞬間だけ、くわ・土・粉の時間を止める（指の受け取りは止めない） ---- */
  let last = 0; G.tick = (dt) => { let d = dt; if (H.stop > 0) { H.stop -= dt; d = dt * 0.04; } H.t += d; H.runLater(); H.runTweens(d); T.step(d); S.step(d); H.hint.step(dt); cat(dt); H.fx.step(d); };
  const frame = (now) => { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (!document.hidden && !G.hold) G.tick(dt); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && pid !== null) { pid = null; T.release(); } });
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!H.ready) return; const u = (T.x - H.bed.x) / H.s, v = (T.y - H.bed.y) / H.s; layout(); T.x = H.bed.x + u * H.s; T.y = H.bed.y + v * H.s; }, 120); });
  H.load(['shaft_old', 'head_old', 'stone', 'finger', 'scene', 'cat', 'cat_joy']).then(() => { layout(); T.init(); H.fx.init(); H.ready = true; G.mode('aim', true); requestAnimationFrame(frame); });
})();
