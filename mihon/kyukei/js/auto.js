// 自動の遊び手。腕（te）と段取り（dan）を別々に変えられる。hand に渡した手で押す
(function (g) {
  const K = g.KIMARI;
  const TE = {
    jouzu: { sd: 0.05, hoe: 0.62, draw: 1.1, cut: 0.46, cutQ: [0.05, 0.2], move: 0.45, cell: 0.2, think: 2.5, foam: 0.1 },
    futsu: { sd: 0.13, hoe: 0.64, draw: 1.08, cut: 0.6, cutQ: [0.2, 0.55], move: 0.85, cell: 0.28, think: 4, foam: 0.3 },
    heta: { sd: 0.24, hoe: 0.6, draw: 1.0, cut: 0.75, cutQ: [0.5, 0.85], move: 1.5, cell: 0.4, think: 6, foam: 0.6 }
  };
  const place = { hoe: 'f', trace: 'f', draw: 'w', cut: 't', pot: 'p', build: 'g', choose: 'g' };
  function Auto(w, te, dan, rng, hand, pickGoal) {
    const S = TE[te], m = w.m; let at = 0.5, where = '', q = null, keep = null;
    const gauss = () => Math.sqrt(-2 * Math.log(rng() + 1e-9)) * Math.cos(6.283 * rng());
    const cells = s => m.cells.map((c, i) => [c, i]).filter(([c, i]) => i < w.cells() && c.s === s);
    const first = s => { const a = cells(s); if (s === 'hard') a.sort((x, y) => y[0].p - x[0].p); return a.length ? a[0][1] : -1; };
    const pot = s => m.pots.findIndex((p, i) => i < w.nPot() && p.s === s);
    const tree = () => m.trees.findIndex((t, i) => i < w.nTree() && t.t <= 0);
    const A = {
      hoe: () => first('hard') >= 0 && { k: 'hoe', i: first('hard') },
      pour: () => first('dry') >= 0 && m.mizu >= w.pourUse() && { k: 'trace', i: first('dry') },
      reap: () => first('ripe') >= 0 && { k: 'trace', i: first('ripe') },
      draw: () => m.mizu < w.cap() && { k: 'draw' },
      cut: () => tree() >= 0 && { k: 'cut', i: tree() },
      load: () => pot('kara') >= 0 && w.canLoad() && { k: 'pot', i: pot('kara') },
      lift: () => pot('dekita') >= 0 && { k: 'pot', i: pot('dekita'), lift: 1 }
    };
    const go = (...ks) => { for (const k of ks) { const a = A[k](); if (a) { a.n = k; return a; } } return null; };
    function good() { // 仕込みを先に。手は、いま足りない物へ
      const c = m.goal ? w.cost(m.goal) : {}, spare = k => m.mono[k] - (c[k] || 0), dry = first('dry') >= 0, cook = m.pots.some(p => p.s === 'niru');
      const wantPot = w.nPot() && pot('kara') >= 0 && ((w.lack('ryo') > 0 && !(cook && w.lack('ryo') < 3)) || (spare('mi') >= 2 && spare('ki') >= 1));
      const eatMi = wantPot && m.mono.mi < 2, eatKi = wantPot && m.mono.ki < 1;
      return go('lift') || (wantPot && go('load')) || go('pour') ||
        ((dry || (wantPot && !eatMi && !eatKi)) && m.mizu < 1 + (w.day === 'hi') && go('draw')) ||
        ((w.lack('mi') || eatMi || cells('ripe').length > 5) && go('reap')) || ((w.lack('ki') || eatKi) && go('cut')) ||
        go('hoe', 'reap', 'cut');
    }
    function bad() { // 1つずつ。仕込んだら、できるまで見ている
      if (m.akari <= 0) return go('reap', 'lift', 'hoe', 'pour', 'cut') || (first('dry') >= 0 && go('draw'));
      if (w.lack('ki')) return go('cut');
      const field = () => {
        if (first('dry') >= 0 && first('hard') < 0) return m.mizu >= w.pourUse() ? go('pour') : go('draw');
        if (first('ripe') >= 0 && first('wet') < 0) return go('reap');
        return go('hoe');
      };
      if (w.lack('ryo')) {
        if (pot('dekita') >= 0) return go('lift');
        if (pot('niru') >= 0) return null;
        if (m.mono.mi < 2) return field();
        if (m.mono.ki < 1) return go('cut');
        return m.mizu < 1 ? go('draw') : go('load');
      }
      return field();
    }
    function mid() {
      if (rng() < 0.5) return good();
      const c = w.can(), l = []; for (const [a, b] of [['hoe', 'hoe'], ['ripe', 'reap'], ['pour', 'pour'], ['draw', 'draw'], ['cut', 'cut'], ['lift', 'lift'], ['load', 'load']]) if (c[a]) l.push(b);
      return l.length ? go(l[Math.floor(rng() * l.length)]) : null;
    }
    return function tick() {
      if (w.t < at) return;
      if (q) { const f = q; q = null; f(); return; }
      let a;
      if (!m.goal && m.opts.length) a = { k: 'choose', line: pickGoal ? pickGoal(w, rng) : m.opts[Math.floor(rng() * m.opts.length)] };
      else if (w.ready()) a = { k: 'build' };
      else if (dan === 'yoi') a = good(); else if (dan === 'warui') a = bad();
      else { // ふつうの人は、始めた仕事をひと区切りまで続ける
        a = keep && keep.n-- > 0 ? go(keep.k) : null;
        if (!a) { a = mid(); keep = a && { k: a.n, n: 3 + rng() * 5 }; }
      }
      if (!a) { at = w.t + 0.3; return; }
      let wait = 0; if (where !== place[a.k]) { wait = S.move; where = place[a.k]; }
      const then = (d, f) => { at = w.t + Math.max(0, d); q = f; };
      if (a.k === 'choose') then(S.think, () => { hand.choose(a.line); at = w.t + 0.3; });
      else if (a.k === 'build') then(wait, () => { hand.build(); at = w.t + 0.6; });
      else if (a.k === 'hoe') then(Math.max(wait, w.hoeT + Math.max(K.hoe.lock + 0.01, S.hoe + gauss() * S.sd) - w.t), () => hand.hoe(a.i));
      else if (a.k === 'trace') then(wait + S.cell, () => hand.trace(a.i));
      else if (a.k === 'cut') then(Math.max(wait, S.cut), () => { const r = rng(); hand.cut(a.i, r < S.cutQ[0] ? 1 : r < S.cutQ[1] ? 2 : 3); });
      else if (a.k === 'draw') then(wait + 0.15, () => { hand.drawStart(); then(Math.max(0.5, S.draw + gauss() * S.sd), () => { hand.drawEnd(); at = w.t + 0.2; }); });
      else if (a.lift) { // 泡が上がるのを待って押す
        const p = m.pots[a.i], wv = K.nabe.wave, top = (Math.ceil((p.t + wait) / wv - 0.5) + 0.5) * wv;
        then(Math.max(wait, top - p.t + gauss() * S.foam), () => hand.pot(a.i));
      } else then(wait + 0.2, () => hand.pot(a.i));
    };
  }
  g.Auto = Auto;
})(typeof window === 'undefined' ? globalThis : window);
