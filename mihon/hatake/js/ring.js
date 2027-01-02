// 道具のリング：長押しで上向きの扇が開く → 向きを選んで離す。軽く押すと1つ前の道具。待たずに弾いてもよい
'use strict';
(() => {
  const R = H.ring = { open: false, have: {}, miss: 0, need: null }; const RAD = 112;
  // 左から右へ。同じ道具は、いつも同じ向き
  const IT = [['can', 'i_can'], ['hoe', 'i_hoe'], ['bag', 'i_bag'], ['scoop', 'i_scoop'], ['axe', 'i_axe'], ['pick', 'i_pick']];
  const els = []; let hit = -1, t0 = 0, press = false, prev = null, cur = null;
  const pos = R.pos = (i) => { const a = Math.PI - i * Math.PI / 5; return [Math.cos(a) * RAD, -Math.sin(a) * RAD * 0.98 - 6]; };
  R.init = () => { const f = H.$('fan'); IT.forEach(([, im]) => { const d = document.createElement('div'), m = new Image(); m.src = `img/${im}.webp`; m.alt = ''; d.append(m); f.append(d); els.push(d); }); };
  R.reset = () => { R.have = { hoe: true }; R.miss = 0; R.need = null; prev = cur = null; R.close(); R.face('hoe0'); R.call(false); };
  R.face = (k) => { const c = k.startsWith('hoe') ? 'hoe' : k; H.$('ring').firstElementChild.src = `img/${{ hoe0: 'i_hoe_old', hoe1: 'i_hoe', bag: 'i_bag', can: 'i_can' }[k]}.webp`; if (cur !== c) { prev = cur; cur = c; } };
  R.call = (on) => H.$('ring').classList.toggle('call', on);
  const draw = (k) => { els.forEach((d, i) => { const [x, y] = pos(i), e = H.back(H.clamp(k * 1.5 - Math.abs(i - 2.5) * 0.1, 0, 1)); d.style.transform = `translate3d(${(x * e).toFixed(1)}px,${(y * e).toFixed(1)}px,0) scale(${((i === hit ? 1.24 : 1) * (0.3 + 0.7 * e)).toFixed(3)})`; }); };
  R.show = () => { if (R.open) return; R.open = true; hit = -1; const f = H.$('fan'); f.style.left = `${H.ringP.x}px`; f.style.top = `${H.ringP.y}px`; els[1].firstElementChild.src = `img/${H.flow.fixed ? 'i_hoe' : 'i_hoe_old'}.webp`; els.forEach((d, i) => { d.className = R.have[IT[i][0]] ? '' : 'no'; }); f.className = 'on'; H.tween(0.17, draw); };
  R.close = () => { R.open = false; H.$('fan').className = ''; };
  R.point = (dx, dy) => { // 向きだけで決める
    let n = -1; if (Math.hypot(dx, dy) > 26) { const a = Math.atan2(-dy, dx); n = Math.round(H.clamp((Math.PI - (a < -1.57 ? a + 6.283 : Math.max(0, a))) / (Math.PI / 5), 0, 5)); }
    if (n === hit) return; if (hit >= 0) els[hit].classList.remove('hit'); hit = n; if (n >= 0) { els[n].classList.add('hit'); if (press) H.snd.tick(); } if (R.open) draw(1);
  };
  R.press = () => { press = true; t0 = H.t; hit = -1; H.$('ring').classList.add('down'); };
  R.step = () => { if (press && !R.open && H.t - t0 > 0.2) { R.show(); H.snd.open(); } };
  R.move = (p) => R.point(p.x - H.ringP.x, p.y - H.ringP.y);
  R.release = (cancel) => {
    if (!press) return; press = false; H.$('ring').classList.remove('down'); const quick = H.t - t0 < 0.25 && hit < 0, n = hit; R.close(); if (cancel) return;
    let k = null; if (n >= 0) k = IT[n][0]; else if (quick) k = prev && R.have[prev] ? prev : null; // 軽く押す＝1つ前
    if (n >= 0 && (!R.have[k] || (R.need && k !== R.need))) R.miss++;
    if (!k || !R.have[k]) { H.snd.pechi(); H.$('ring').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(9deg)' }, { transform: 'rotate(0)' }], { duration: 220 }); return; }
    H.flow.take(k);
  };
  R.index = (k) => IT.findIndex((x) => x[0] === k);
})();
