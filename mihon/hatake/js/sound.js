// 音：全部ここで作る（ファイルなし・外から取らない）。最初に触った時に鳴らせるようにする
'use strict';
(() => {
  let ctx, out, nz, wet; let on = true; let pour = null;
  const S = H.snd = {};
  S.wake = () => {
    try {
      if (!ctx) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* 無い端末 */ }
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.attack.value = 0.002; c.release.value = 0.12;
        out = ctx.createGain(); out.gain.value = on ? 0.8 : 0; out.connect(c); c.connect(ctx.destination);
        const n = ctx.sampleRate * 1.5; nz = ctx.createBuffer(1, n, ctx.sampleRate); const d = nz.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        // 木の部屋の短いひびき
        const r = ctx.createBuffer(2, ctx.sampleRate * 0.5, ctx.sampleRate);
        for (let k = 0; k < 2; k++) { const e = r.getChannelData(k); for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / e.length, 5); }
        const cv = ctx.createConvolver(); cv.buffer = r; wet = ctx.createGain(); wet.gain.value = 0.16; wet.connect(cv); cv.connect(out);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch { ctx = null; }
  };
  S.set = (v) => { on = v; if (out) out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.02); };
  S.on = () => on;
  S.state = () => (ctx ? ctx.state : 'none');
  const ok = () => ctx && on && (ctx.state === 'running' || ctx.currentTime === 0);
  const env = (v, t, a, d) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); g.connect(wet); return g; };
  /** 音の高さが f0→f1 と動く音 */
  const tone = (f0, f1, d, v, type = 'sine', at = 0, a = 0.004) => {
    if (!ok()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d * 0.8); o.connect(env(v, t, a, d)); o.start(t); o.stop(t + a + d + 0.05);
  };
  /** ざらっとした音（土・水・布） */
  const hiss = (f, qv, d, v, at = 0, type = 'bandpass', f1 = 0, a = 0.003) => {
    if (!ok()) return; const t = ctx.currentTime + at, b = ctx.createBufferSource(), fl = ctx.createBiquadFilter(); b.buffer = nz; fl.type = type; fl.Q.value = qv;
    fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + d); b.connect(fl); fl.connect(env(v, t, a, d)); b.start(t, Math.random()); b.stop(t + a + d + 0.05);
  };
  const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; const nt = (i, base = 392) => base * Math.pow(2, SC[H.clamp(i, 0, 10)] / 12);
  const r = H.rnd; S.tone = tone; S.hiss = hiss; // 1打の見本（utsu_*.js）も使う
  S.float = () => { tone(260, 620, 0.7, 0.13, 'sine', 0, 0.2); tone(390, 930, 0.7, 0.08, 'sine', 0.06, 0.2); hiss(1800, 1, 0.6, 0.03, 0, 'bandpass', 4200, 0.2); };
  /** 固い土に、がつっ */
  S.thud = (k) => { tone(r(118, 128) - k * 5, 46, 0.17, 0.75); hiss(900 - k * 90, 1.1, 0.09, 0.55); hiss(r(2600, 3400), 2.4, 0.045, 0.24); for (let i = 0; i < 3; i++) hiss(r(1500, 3000), 5, 0.03, 0.12, 0.05 + i * r(0.03, 0.05)); };
  S.pull = () => { hiss(420, 2.5, 0.13, 0.22, 0, 'bandpass', 1100, 0.03); tone(r(200, 240), r(300, 340), 0.12, 0.035, 'sawtooth'); };
  S.rattle = (k) => { for (let i = 0; i < 2 + k * 2; i++) tone(r(1350, 1900), 900, 0.035, 0.05 + k * 0.05, 'triangle', i * 0.05); };
  /** ふかっ：1マスできた */
  S.fuka = (i, big) => { tone(170, 74, 0.2, 0.5); hiss(560, 0.8, 0.2, 0.42, 0, 'lowpass', 240, 0.01); tone(nt(i), nt(i) * 1.01, 0.26, big ? 0.16 : 0.1, 'triangle', 0.03); if (big) tone(nt(i) * 2, nt(i) * 2, 0.2, 0.05, 'sine', 0.05); };
  /** 直したくわ：さくっ */
  S.saku = (v) => { hiss(r(1900, 2500), 1.3, 0.055, 0.3 * v, 0, 'bandpass', 900); tone(r(190, 220), 92, 0.07, 0.3 * v); };
  /** 頭が抜ける：すぽっ → ひゅー */
  S.pon = () => { tone(210, 860, 0.085, 0.5); hiss(900, 1, 0.06, 0.25); tone(900, 420, 0.5, 0.07, 'sine', 0.1, 0.05); };
  S.koro = (v) => { tone(r(300, 360), 190, 0.06, 0.28 * v, 'triangle'); hiss(700, 1.4, 0.06, 0.2 * v); };
  /** はまる：ぽこっ、ちん */
  S.poko = () => { tone(300, 88, 0.12, 0.8); tone(620, 300, 0.05, 0.25, 'triangle'); hiss(1300, 1, 0.04, 0.3); tone(1318, 1310, 0.5, 0.1, 'sine', 0.07); tone(2637, 2630, 0.3, 0.04, 'sine', 0.07); };
  S.pechi = () => { hiss(1500, 1.5, 0.05, 0.2); tone(240, 170, 0.06, 0.18, 'triangle'); };
  S.clack = () => { tone(940, 600, 0.06, 0.3, 'triangle'); tone(2100, 1500, 0.04, 0.12, 'triangle'); };
  S.snap = () => { hiss(2400, 1.6, 0.05, 0.5); hiss(1500, 2, 0.05, 0.35, 0.05); tone(420, 160, 0.08, 0.25, 'triangle'); hiss(3800, 1, 0.25, 0.07, 0.08); };
  /** かーん：打って直す */
  S.kan = (i) => { const f = [880, 988, 1319][i]; tone(f, f * 0.995, i === 2 ? 1.1 : 0.4, 0.22, 'triangle', 0, 0.001); tone(f * 2.76, f * 2.75, i === 2 ? 0.7 : 0.25, 0.1, 'sine', 0, 0.001); tone(f * 5.4, f * 5.3, 0.14, 0.05, 'sine', 0, 0.001); hiss(4200, 1, 0.04, 0.3); };
  S.kira = () => [7, 8, 9, 10].forEach((n, i) => tone(nt(n, 523), nt(n, 523), 0.4, 0.07, 'sine', i * 0.055));
  S.roll = () => { hiss(190, 1, 1, 0.3, 0, 'lowpass', 150, 0.15); for (let i = 0; i < 9; i++) tone(110, 72, 0.06, 0.22, 'triangle', 0.05 + i * 0.12); };
  S.stop = () => { tone(140, 52, 0.14, 0.6); hiss(500, 1, 0.1, 0.3); };
  S.open = () => { tone(420, 700, 0.1, 0.1, 'triangle'); hiss(2600, 1.2, 0.09, 0.08); };
  S.tick = () => tone(1250, 1100, 0.03, 0.12, 'triangle');
  S.take = () => { tone(620, 620, 0.05, 0.2, 'triangle'); tone(930, 930, 0.14, 0.16, 'triangle', 0.055); };
  S.seed = (i) => { tone(nt(i, 440) * 0.8, nt(i, 440), 0.07, 0.24, 'sine'); hiss(900, 1, 0.07, 0.16, 0.05); };
  S.scoop = () => { [0, 0.09, 0.17, 0.26].forEach((a, i) => tone(190 + i * 60, 420 + i * 95, 0.11, 0.24, 'sine', a)); hiss(900, 0.8, 0.35, 0.2, 0, 'bandpass', 2000, 0.05); };
  S.shimi = (i) => { tone(nt(i, 330), nt(i, 330) * 1.5, 0.12, 0.12, 'sine'); hiss(700, 1, 0.16, 0.13, 0, 'lowpass', 300); };
  S.empty = () => { tone(700, 1100, 0.05, 0.1); tone(620, 980, 0.05, 0.07, 'sine', 0.12); };
  /** 水を出している間だけ、さーっ */
  S.pour = (v) => {
    if (!ok()) return;
    if (v && !pour) {
      const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = nz; b.loop = true; f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 0.6;
      g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.06); b.connect(f); f.connect(g); g.connect(out); b.start(); pour = { b, g };
    } else if (!v && pour) { pour.g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); pour.b.stop(ctx.currentTime + 0.3); pour = null; }
  };
  S.sprout = (i) => { tone(nt(i, 523) * 0.6, nt(i, 523) * 1.2, 0.08, 0.26); hiss(1400, 1.5, 0.03, 0.1); };
  S.grow = () => { hiss(1200, 1, 0.4, 0.09, 0, 'bandpass', 2600, 0.1); tone(300, 520, 0.3, 0.07, 'triangle', 0, 0.08); };
  /** 採る：1つごとに上がる */
  S.pick = (i) => { tone(150, 470, 0.075, 0.5); hiss(800, 1, 0.07, 0.3); tone(nt(i, 523), nt(i, 523), 0.34, 0.2, 'triangle', 0.045); tone(nt(i, 1046), nt(i, 1046), 0.2, 0.05, 'sine', 0.05); };
  S.land = (i) => { tone(230, 120, 0.08, 0.3, 'triangle'); hiss(1500, 1, 0.05, 0.13); tone(nt(i, 392), nt(i, 392), 0.12, 0.05, 'sine'); };
  S.yatta = () => [0, 2, 3, 5].forEach((n, i) => { tone(nt(n, 523), nt(n, 523), i === 3 ? 0.7 : 0.18, 0.15, 'triangle', i * 0.11); tone(nt(n, 262), nt(n, 262), i === 3 ? 0.7 : 0.18, 0.08, 'sine', i * 0.11); });
  S.pi = () => tone(880, 880, 0.06, 0.12, 'triangle');
})();
