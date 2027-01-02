// 入口：指・毎こまの進み・音の入切
'use strict';
(() => {
  let pid = null, mode = '', last = 0, lp = null; const st = H.$('st');
  const probe = document.createElement('i'); probe.id = 'probe'; probe.style.cssText = 'position:absolute;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)'; st.append(probe);
  const at = (e) => ({ x: e.clientX, y: e.clientY });
  /** 指を置いたまま（頭がはまった後・くわが直った後に、そのまま続けられる） */
  H.held = () => pid !== null && mode === 'tool';
  const free = () => !['wake', 'rise', 'fix', 'grow', 'end'].includes(H.flow.step);
  st.addEventListener('pointerdown', (e) => {
    H.snd.wake(); if (e.target.closest('button,#rec')) return; e.preventDefault(); if (pid !== null || !H.ready) return;
    const p = at(e); if (p.x < 20 || p.x > H.W - 20) return; // 端は、端末の「戻る」とぶつかるので始めない
    pid = e.pointerId; mode = 'tool'; try { st.setPointerCapture(pid); } catch { /* もう離れている */ } lp = p; H.hint.touch();
    if (H.flow.step === 'wake') { H.flow.wake(); return; } if (!free()) return;
    if (Math.hypot(p.x - H.ringP.x, p.y - H.ringP.y) < 46) { mode = 'ring'; H.ring.press(); return; }
    if (H.flow.step === 'pick') { mode = 'pick'; Object.assign(H.tool, { x: p.x, y: p.y - 12 }); H.flow.pick(); return; }
    if (H.flow.fitNear(p)) { mode = 'tool'; H.tool.off = 32; return; } if (H.act.touch(p.x, p.y, 0, 0)) { mode = 'prop'; return; }
    mode = 'tool'; H.tool.press(p);
  });
  const moved = (e) => {
    if (e.pointerId !== pid) return; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const c of ev.length ? ev : [e]) { const p = at(c); if (mode === 'ring') H.ring.move(p); else if (mode === 'pick') { const ox = H.tool.x, oy = H.tool.y, n = Math.ceil(Math.hypot(p.x - ox, p.y - 12 - oy) / 30) || 1; for (let i = 1; i <= n; i++) { H.tool.x = H.lerp(ox, p.x, i / n); H.tool.y = H.lerp(oy, p.y - 12, i / n); H.flow.pick(); } } else if (mode === 'prop' || mode === 'tool') { if (lp && p.y < H.bed.y + 16) H.act.touch(p.x, p.y, p.x - lp.x, p.y - lp.y); if (mode === 'tool' && !H.flow.fitNear(p) && free()) { if (H.tool.phase !== 'fit') H.tool.move(p); } } lp = p; }
  };
  st.addEventListener('pointermove', moved);
  const up = (e) => { if (e.pointerId !== pid) return; pid = null; H.snd.wake(); if (mode === 'ring') H.ring.release(e.type === 'pointercancel'); else if (mode === 'tool') H.tool.release(); else if (mode === 'pick') H.flow.drop(); mode = ''; };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  // iPhone：2本指の拡大・長押しの窓・引っぱりを止める。音は指を離した時に鳴り始められる端末がある
  ['touchstart', 'touchmove'].forEach((k) => st.addEventListener(k, (e) => { if (!e.target.closest('button,#rec')) e.preventDefault(); }, { passive: false }));
  ['touchend', 'click'].forEach((k) => document.addEventListener(k, () => H.snd.wake(), true));
  ['gesturestart', 'contextmenu', 'dblclick', 'selectstart', 'dragstart'].forEach((k) => document.addEventListener(k, (e) => e.preventDefault()));
  H.$('snd').addEventListener('click', () => { const v = !H.snd.on(); H.snd.set(v); H.$('snd').classList.toggle('off', !v); if (v) H.snd.pi(); });
  H.$('again').addEventListener('click', () => { H.snd.pi(); H.log.more(); H.flow.start(); });

  const frame = (now) => {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (document.hidden) return; H.t += dt; H.log.frame(now);
    H.runLater(); H.runTweens(dt); H.ring.step(); H.tool.step(dt); H.flow.stepFrame(dt); H.field.step(dt); H.act.step(dt); H.act.headStep(dt); H.act.carryStep(dt); H.hint.step(dt); H.draw.step(); H.fx.step(dt);
  };
  document.addEventListener('visibilitychange', () => { H.log.breakFrames(); H.snd.pour(false); if (pid !== null && document.hidden) { H.tool.release(); pid = null; mode = ''; } });
  let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!H.ready) return; const k = [(H.tool.x - H.bed.x) / H.s, (H.tool.y - H.bed.y) / H.s]; H.layout(); H.tool.x = H.bed.x + k[0] * H.s; H.tool.y = H.bed.y + k[1] * H.s; H.act.props(); H.field.redraw(); }, 120); });
  H.load(['soil0', 'soil1', 'soil2', 'shaft_old', 'shaft_new', 'head_old', 'head_new', 'can', 'bag', 'stone', 'branch', 'stump', 'sprout', 'young', 'grown', 'radish', 'finger', 'scene', 'frame', 'cat', 'cat_joy', 'ryuz', 'ryuz_fix', 'ryuz_ok', 'i_hoe', 'i_hoe_old', 'i_can', 'i_bag', 'i_axe', 'i_pick', 'i_scoop', 'tub_b', 'tub_f', 'basket_b', 'basket_f']).then(() => {
    H.catGlow = H.$('cat').lastElementChild; H.layout(); H.draw.init(); H.fx.init(); H.ring.init(); H.log.init(); H.flow.start(); H.ready = true; requestAnimationFrame(frame);
  });
})();
