// 遊びの規則。画面も音も時計も知らない（計算の台本と画面が同じ物を使う）
(function (g) {
  const K = g.KIMARI, copy = o => JSON.parse(JSON.stringify(o));
  function newMura() {
    return {
      v: 1, lv: { hoe: 0, oke: 0, ono: 0, nabe: 0, hata: 0, naka: 0 }, kz: { hana: 0, isu: 0, hi: 0 }, mono: { ki: 0, mi: 0, ryo: 0 }, mizu: 0, akari: 0, min: 0,
      cells: Array.from({ length: 9 }, () => ({ s: 'hard', p: 0, t: 0 })),
      trees: [{ p: 0, t: 0, n: 0 }, { p: 0, t: 0, n: 1 }], pots: [{ s: 'kara', t: 0 }, { s: 'kara', t: 0 }],
      goal: null, opts: null, fix: null, made: 0, ok: {}
    };
  }
  // kai＝何回目の休憩か・ugoita＝前の休憩から動いた分・mura＝前に渡した村
  function Sekai(kai, mura, ugoita) {
    const m = mura ? copy(mura) : newMura();
    const w = { kai, m, t: 0, ev: [], day: kai >= 3 ? K.days[(kai - 3) % 4] : '', hoeT: -9, cutT: -9, pourT: -9, drawT: null, drip: 0, nakaT: 0 };
    w.log = { aki: 0, akiMax: 0, akiNow: 0, dou: 0, douMax: 0, miss: 0, hit: 0, good: 0, made: [], got: { ki: 0, mi: 0, ryo: 0 }, kurai: 0 };
    const lv = m.lv, ev = (k, o) => w.ev.push(Object.assign({ k }, o));
    w.open = kai >= 2;
    w.cells = () => K.hata.cells[lv.hata];
    w.growSec = () => K.hata.grow[lv.hata] * (w.day === 'hi' ? 0.65 : 1) * (kai === 1 ? K.firstGrow : 1) * Math.pow(0.96, Math.min(10, m.kz.hana));
    w.cookSec = () => K.nabe.cook[lv.nabe] * (w.day === 'kaze' ? 0.6 : 1);
    w.treeNeed = () => K.ono.need[lv.ono] + (w.day === 'taiboku' ? 6 : 0);
    w.wood = () => K.ono.wood[lv.ono] + (w.day === 'taiboku' ? 3 : 0);
    w.nTree = () => (w.open ? (lv.ono >= 3 ? 2 : 1) : 0);
    w.nPot = () => (w.open ? (lv.nabe >= 3 ? 2 : 1) : 0);
    w.cap = () => K.oke.cap[lv.oke];
    w.pourUse = () => (w.day === 'hi' ? 2 : 1);
    w.cost = (l) => (kai === 1 && K.first[l]) || K.cost[l][l in m.kz ? 0 : Math.min(lv[l], 2)];
    const fixed = () => { const l = m.fix.line; if (l in m.kz) m.kz[l]++; else lv[l]++; m.fix = null; return l; };

    // 用事の間（夜）：仕込んだ物が進む。明かりがたまる
    w.yoru = { min: ugoita, ripe: 0, pot: 0, fix: null, lamp: 0 };
    if (ugoita > 0) {
      const s = ugoita * K.night, y = w.yoru;
      for (const c of m.cells) if (c.s === 'wet') { if ((c.t -= s) <= 0) { c.s = 'ripe'; c.t = 0; c.big = s >= K.big; y.ripe++; } }
      for (const p of m.pots) if (p.s === 'niru') { if ((p.t -= s) <= 0) { p.s = 'dekita'; p.t = 0; y.pot++; } }
      if (m.fix && (m.fix.t -= s) <= 0) y.fix = fixed();
      for (const t of m.trees) t.t = 0;
      y.lamp = Math.floor((m.min + ugoita) / K.lamp) - Math.floor(m.min / K.lamp);
      m.min += ugoita; m.akari += ugoita + (kai === 1 ? K.omake : 0); m.opts = null;
    }
    function roll() {
      const busy = m.fix && m.fix.line, pool = (kai === 1 ? ['hoe', 'oke', 'hata'].filter(l => lv[l] < 1) : K.lines.filter(l => lv[l] < 3)).filter(l => l !== busy);
      const out = [], h = kai * 7 + m.made * 5;
      if (m.goal && pool.includes(m.goal)) out.push(m.goal);
      // 段の低い物から先に出す。同じ段は回の番号で並びが替わる
      pool.map((l, i) => ({ l, s: lv[l] * 4 + ((i * 5 + h) % pool.length) })).sort((a, b) => a.s - b.s)
        .forEach(o => { if (out.length < 3 && !out.includes(o.l)) out.push(o.l); });
      for (let i = 0; i < 3 && out.length < (kai === 1 ? Math.max(1, Math.min(3, pool.length + 1)) : 3); i++) { const l = K.kazari[kai === 1 ? 0 : (i + h) % 3]; if ((l !== busy || !pool.length) && !out.includes(l)) out.push(l); }
      m.opts = out; if (!out.includes(m.goal)) m.goal = null;
    }
    if (!m.opts) roll();
    w.lack = (k) => { const c = m.goal ? w.cost(m.goal) : {}; return Math.max(0, (c[k] || 0) - m.mono[k]); };
    w.ready = () => !!m.goal && !m.fix && ['ki', 'mi', 'ryo'].every(k => !w.lack(k));
    w.canLoad = () => m.mono.mi >= K.eat.mi && m.mono.ki >= K.eat.ki && m.mizu >= K.eat.mizu;
    w.foam = (p) => (p.s === 'dekita' ? 0.5 - 0.5 * Math.cos(p.t / K.nabe.wave * Math.PI * 2) : p.s === 'niru' ? 0.3 * (1 - p.t / p.all) : 0); // 泡の高さ。いつまで待っても同じ
    w.level = () => (w.drawT === null ? 0 : Math.pow((w.t - w.drawT) / K.oke.rise, 1.25));
    const get = (k, n, o) => { m.mono[k] += n; w.log.got[k] += n; ev('get', Object.assign({ what: k, n }, o)); };
    const count = (q) => { w.log.hit++; if (q === 1) w.log.miss++; else if (q === 3) w.log.good++; };

    w.choose = (l) => { if (m.opts.includes(l)) { m.goal = l; ev('choose', { line: l }); } };
    w.build = () => { // 材料を渡す → 直り始める（明かりか、次の用事の間に直る）
      if (!w.ready()) return false;
      const l = m.goal, c = w.cost(l);
      for (const k in c) m.mono[k] -= c[k];
      m.fix = { line: l, t: K.fix, all: K.fix }; m.made++; m.goal = null; w.log.made.push(l); roll(); ev('build', { line: l }); return true;
    };
    w.hoe = (i) => { // くわの1打。早すぎ1・ぴったり3・遅い2
      const c = m.cells[i], dt = w.t - w.hoeT;
      if (i >= w.cells() || c.s !== 'hard' || dt < K.hoe.lock) return 0;
      const q = dt < K.hoe.good[0] ? 1 : dt <= K.hoe.good[1] ? 3 : 2;
      w.hoeT = w.t; count(q); m.ok.hoe = (m.ok.hoe || 0) + 1;
      for (const j of lv.hoe >= 3 ? [0, 1, 2].map(x => Math.floor(i / 3) * 3 + x) : [i]) {
        const d = m.cells[j]; if (j >= w.cells() || d.s !== 'hard') continue;
        d.p += q;
        if (d.p >= K.hoe.need[lv.hoe]) { d.p = 0; d.s = w.day === 'ame' ? 'wet' : 'dry'; d.t = d.all = w.growSec(); ev('till', { i: j }); }
      }
      ev('hoe', { i, q }); return q;
    };
    const reap = (i) => { const c = m.cells[i], n = K.hata.out[lv.hata] + (c.big ? 1 : 0); c.s = 'hard'; c.p = 0; c.big = false; get('mi', n, { i }); };
    const wet = (i) => { const c = m.cells[i]; m.mizu -= w.pourUse(); c.s = 'wet'; c.t = c.all = w.growSec(); ev('pour', { i }); };
    w.trace = (i) => { // なぞる：乾いた所には水、できた物は採る
      const c = m.cells[i]; if (i >= w.cells() || w.t - w.pourT < K.pour) return false;
      if (c.s === 'ripe') { w.pourT = w.t; m.ok.trace = 1; reap(i); return true; }
      if (c.s !== 'dry') return false;
      if (m.mizu < w.pourUse()) { ev('nomizu', { i }); w.pourT = w.t + 0.3; return false; }
      wet(i); w.pourT = w.t; m.ok.pour = 1; return true;
    };
    w.drawStart = () => { if (w.drawT === null && m.mizu < w.cap()) { w.drawT = w.t; ev('drawStart'); return true; } return false; };
    w.drawEnd = () => {
      if (w.drawT === null) return 0;
      const l = w.level(), b = K.oke.band, full = w.cap(); w.drawT = null;
      if (l < 0.15) return 0;
      const q = l >= b[0] && l <= b[1] ? 3 : 1, n = q === 3 ? full : Math.max(1, Math.floor(full * (l > b[1] ? 0.5 : l)));
      m.mizu = Math.min(full, m.mizu + n); count(q); m.ok.draw = 1; ev('draw', { q, n }); return n;
    };
    w.cut = (k, q) => { // q は払った線の正しさ（1〜3）。画面が決める
      const t = m.trees[k]; if (k >= w.nTree() || t.t > 0 || w.t - w.cutT < K.ono.lock) return 0;
      w.cutT = w.t; t.p += q; t.n++; count(q); m.ok.cut = (m.ok.cut || 0) + 1; ev('cut', { i: k, q });
      if (t.p >= w.treeNeed()) { t.p = 0; t.t = t.all = K.ono.grow; get('ki', w.wood(), { i: k }); ev('fall', { i: k }); }
      return q;
    };
    const lift = (k, q) => { const p = m.pots[k]; p.s = 'kara'; p.hi = q === 3; get('ryo', K.nabe.out[lv.nabe] + (q === 3 ? 1 : 0), { i: k, q }); ev('lift', { i: k, q }); };
    w.pot = (k) => { // 空なら材料を入れる。できていれば下ろす
      const p = m.pots[k]; if (k >= w.nPot()) return false;
      if (p.s === 'kara') {
        if (!w.canLoad()) { ev('nofood', { i: k }); return false; }
        m.mono.mi -= K.eat.mi; m.mono.ki -= K.eat.ki; m.mizu -= K.eat.mizu;
        p.s = 'niru'; p.t = p.all = w.cookSec() * (p.hi ? 0.7 : 1); p.hi = false; m.ok.load = 1; ev('load', { i: k }); return true;
      }
      if (p.s !== 'dekita') return false;
      const q = w.foam(p) >= K.nabe.high ? 3 : 1; // 泡が線の上なら1つ多く、火が残って次が早い
      count(q); m.ok.lift = 1; lift(k, q); return true;
    };
    w.can = () => { // 今できる事
      const cs = m.cells.slice(0, w.cells()), ps = m.pots.slice(0, w.nPot()), a = {};
      a.hoe = cs.some(c => c.s === 'hard'); a.ripe = cs.some(c => c.s === 'ripe'); const dry = cs.some(c => c.s === 'dry');
      a.pour = dry && m.mizu >= w.pourUse(); a.lift = ps.some(p => p.s === 'dekita');
      const food = ps.some(p => p.s === 'kara') && m.mono.mi >= K.eat.mi && m.mono.ki >= K.eat.ki;
      a.load = food && m.mizu >= 1; a.cut = m.trees.slice(0, w.nTree()).some(t => t.t <= 0);
      a.draw = m.mizu < w.cap() && ((dry && !a.pour) || (food && m.mizu < 1)); a.build = w.ready(); a.choose = !m.goal;
      return a;
    };
    w.waits = () => (m.cells.slice(0, w.cells()).some(c => c.s === 'wet') ? 1 : 0) + m.pots.slice(0, w.nPot()).filter(p => p.s === 'niru').length +
      m.trees.slice(0, w.nTree()).filter(t => t.t > 0).length + (m.fix ? 1 : 0);
    const burn = (o, dt, use) => { // 明かりを使って進む。無ければ止まって待つ
      const c = use * dt / o.all * Math.pow(0.95, Math.min(10, m.kz.hi)); if (m.akari < c) { m.akari = 0; return false; }
      m.akari -= c; return (o.t -= dt) <= 0;
    };
    function helper(dt) {
      if (!lv.naka || (w.nakaT += dt) < K.naka.each[lv.naka] - Math.min(4, m.kz.isu * 0.5)) return;
      const cs = m.cells.slice(0, w.cells()), r = cs.findIndex(c => c.s === 'ripe'), d = cs.findIndex(c => c.s === 'dry'), p = m.pots.slice(0, w.nPot()).findIndex(x => x.s === 'dekita');
      let what = '';
      if (r >= 0) { reap(r); what = 'f'; } else if (lv.naka > 1 && d >= 0 && m.mizu >= w.pourUse()) { wet(d); what = 'f'; } else if (lv.naka > 2 && p >= 0 && m.pots[p].t > 6) { lift(p, 1); what = 'p'; }
      if (what) { w.nakaT = 0; ev('naka', { at: what, i: r >= 0 ? r : d >= 0 && what === 'f' ? d : p }); }
    }
    w.step = (dt) => {
      w.t += dt;
      m.cells.forEach((c, i) => { if (c.s === 'wet' && burn(c, dt, K.use.cell)) { c.s = 'ripe'; c.t = 0; ev('ripe', { i }); } });
      m.pots.forEach((p, i) => { if (p.s === 'niru') { if (burn(p, dt, K.use.pot)) { p.s = 'dekita'; p.t = 0; ev('cooked', { i }); } } else if (p.s === 'dekita') p.t += dt; });
      if (m.fix && burn(m.fix, dt, K.use.fix)) { const line = fixed(); ev('fixed', { line }); }
      m.trees.forEach((t, i) => { if (t.t > 0 && (t.t -= dt) <= 0) { t.t = 0; if (i < w.nTree()) ev('tree', { i }); } });
      if (lv.oke >= 3 && m.mizu < w.cap() && (w.drip += dt) >= K.oke.drip) { w.drip = 0; m.mizu++; ev('drip'); }
      helper(dt);
      const L = w.log, n = w.waits();
      if (Object.values(w.can()).some(Boolean)) L.akiNow = 0; else { L.aki += dt; L.akiNow += dt; L.akiMax = Math.max(L.akiMax, L.akiNow); }
      if (m.akari <= 0) L.kurai += dt;
      L.dou += n * dt; L.douMax = Math.max(L.douMax, n);
    };
    return w;
  }
  g.newMura = newMura; g.Sekai = Sekai;
})(typeof window === 'undefined' ? globalThis : window);
