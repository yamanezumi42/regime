// 小さな音。最初に触った時に始まる
(function () {
  let ac = null, on = true;
  function tone(f, d, v, type, to) {
    if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  }
  let up = 0, upT = 0;
  const N = {
    hoe: q => tone(q === 3 ? 150 : 110, 0.12, q === 3 ? 0.35 : 0.2, 'triangle', 50), till: () => tone(260, 0.16, 0.14, 'triangle', 390), pour: () => tone(700, 0.12, 0.08, 'sine', 420),
    mi: () => { const n = performance.now(); up = n - upT < 900 ? Math.min(up + 1, 9) : 0; upT = n; tone(440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][up] / 12), 0.14, 0.13); },
    draw: q => tone(q === 3 ? 330 : 200, 0.2, 0.16, 'sine', q === 3 ? 660 : 170), cut: q => tone(q === 3 ? 900 : 480, 0.07, 0.13, 'square', 130), fall: () => tone(120, 0.4, 0.35, 'triangle', 40),
    load: () => tone(240, 0.15, 0.14, 'sine', 180), lift: q => { tone(520, 0.2, 0.13); if (q === 3) setTimeout(() => tone(780, 0.3, 0.13), 90); }, cooked: () => tone(620, 0.25, 0.07),
    no: () => tone(170, 0.08, 0.1), fixed: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 0.13), i * 90)), build: () => tone(392, 0.3, 0.13, 'sine', 523), yoru: () => tone(330, 1.2, 0.08, 'sine', 220)
  };
  window.Oto = { start() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { /* 音なしで続ける */ } }, play(k, q) { if (N[k]) N[k](q); }, set(v) { on = v; }, on: () => on };
})();
