// つなぐ口と、時間の流れ。外から使うのは Asobi.hajime(…) と Asobi.yameru() だけ（つなぎ方.md）
window.Asobi = (function () {
  let w = null, o = null, state = '', speed = 1, last = 0, stop = 0, saveT = 0, asa = 0, endT = 0;
  const P = { hoe: 'hata', till: 'hata', pour: 'hata', ripe: 'hata' };
  function ev(e) {
    const at = (k, i) => E.centre[k](i || 0);
    if (e.k === 'hoe') { Oto.play('hoe', e.q); E.shake('hata', e.q === 3 ? 0.7 : 0.25); if (e.q === 3) stop = 0.045; E.burst(...at('hata', e.i), '#857b6b', e.q * 2, 90); }
    else if (e.k === 'till') { Oto.play('till'); E.burst(...at('hata', e.i), '#dcb67c', 7, 130); }
    else if (e.k === 'pour') { Oto.play('pour'); E.burst(...at('hata', e.i), S.C.mizu, 5, 90); }
    else if (e.k === 'get') { Oto.play(e.what === 'mi' ? 'mi' : ''); E.send(e.what, e.n, ...at({ mi: 'hata', ki: 'ki', ryo: 'nabe' }[e.what], e.i)); }
    else if (e.k === 'draw') { Oto.play('draw', e.q); E.burst(...at('mizu'), S.C.mizu, e.q * 3, 120); if (e.q === 3) stop = 0.04; }
    else if (e.k === 'cut') { Oto.play('cut', e.q); E.shake('ki', e.q * 0.25); const s = E.sen(e.i); E.burst(s.x, s.y, '#e3bd8d', e.q * 3, 130); if (e.q === 3) stop = 0.045; }
    else if (e.k === 'fall') { Oto.play('fall'); E.shake('ki', 1.2); }
    else if (e.k === 'load') Oto.play('load'); else if (e.k === 'lift') { Oto.play('lift', e.q); if (e.q === 3) { stop = 0.05; E.burst(...at('nabe', e.i), '#f2c68f', 10, 150); } }
    else if (e.k === 'cooked') Oto.play('cooked'); else if (e.k === 'nofood') { Oto.play('no'); E.shake('nabe', 0.6); } else if (e.k === 'nomizu') { Oto.play('no'); E.shake('mizu', 0.8); }
    else if (e.k === 'build') { Oto.play('build'); w.nakaAt = null; } else if (e.k === 'fixed') { Oto.play('fixed'); Ue.fixed(e.line); const k = { hoe: 'hata', oke: 'mizu', ono: 'ki', nabe: 'nabe', hata: 'hata' }[e.line]; if (k) { E.shake(k, 1); E.burst(E.R[k].x + E.R[k].w / 2, E.R[k].y + E.R[k].h / 2, '#b4dc3c', 18, 220); } }
    else if (e.k === 'naka') { const c = at(e.at === 'p' ? 'nabe' : 'hata', e.i); w.nakaAt = { x: c[0], y: c[1], t: w.t }; }
    if (o.kiku) o.kiku(e, w);
  }
  function flush() { const l = w.ev; w.ev = []; l.forEach(ev); }
  function end(how) {
    if (state === 'owari') return; state = 'owari'; if (w.drawT !== null) w.drawEnd(); flush(); Te.stop(); Oto.play('yoru');
    const r = { mura: JSON.parse(JSON.stringify(w.m)), owari: how, nokori: Math.max(0, o.byou - w.t) }; if (o.owari) o.owari(r, w);
  }
  function tick(dt) { // 1こま。試す台本からも呼ぶ
    if (state === 'asa') { asa -= dt; E.asa(Math.max(0, Math.min(1, asa / 1.3))); if (asa <= 0) { state = 'asobu'; E.asa(0); } }
    if (state !== 'asobu' && state !== 'asa') return;
    if (stop > 0) { stop -= dt; return; }
    w.step(dt); Te.tick(); flush(); Ue.tick(dt); if ((saveT += dt) > 1) { saveT = 0; if (o.nokosu) o.nokosu(w.m, Math.max(0, o.byou - w.t)); }
    const d0 = o.byou * (1 - KIMARI.dusk), p = Math.max(0, (w.t - d0) / (o.byou - d0)); E.dusk(Math.min(1, p));
    if (w.t >= o.byou) { endT += dt; if (!Te.busy() || endT > 6) end('jikan'); } // 今の手は最後まで
  }
  function loop(n) { const dt = Math.min(0.05, (n - last) / 1000 || 0); last = n; if (w) { if (!Asobi.te) for (let i = 0; i < speed; i++) tick(dt); E.draw(dt); if (state === 'asobu') Te.kage(w.t); } requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  return {
    hajime(op) { // op: { byou, kai, ugoita, mura, owari(結果), nokosu(村, 残り秒) }
      o = Object.assign({ byou: 300, kai: 1, ugoita: 25, mura: null }, op); w = Sekai(o.kai, o.mura, o.ugoita); state = o.ugoita > 0 ? 'asa' : 'asobu'; asa = 2.4; stop = 0; document.body.classList.toggle('hajimete', o.kai === 1); endT = 0;
      E.set(w, o.byou); E.dusk(0); E.asa(0); Te.set(w); Ue.set(w); if (w.yoru.fix) Ue.fixed(w.yoru.fix); if (o.nokosu) o.nokosu(w.m, o.byou); return w;
    },
    yameru() { end('tochu'); }, tick, w: () => w, jotai: () => state, hayasa(v) { speed = v; }, te: false
  };
})();
