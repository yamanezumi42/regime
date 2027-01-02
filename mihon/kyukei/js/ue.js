// 上の帯の下：困り事の札・持っている物
window.Ue = (function () {
  const $ = id => document.getElementById(id), J = ['ki', 'mi', 'ryo']; let w = null, key = '', pick = false, shown = {}, neu = '', neuT = 0;
  const cost = (c) => J.filter(k => c[k]).map(k => `<span class="${w.m.mono[k] >= c[k] ? 'ok' : ''}">${S.ic(k, 15)}${c[k]}</span>`).join('');
  function fuda() {
    const m = w.m, f = m.fix, k = JSON.stringify([m.goal, m.opts, pick, f && f.line, f && m.akari > 0, w.ready(), J.map(q => m.mono[q]), neu]);
    if (f) { const e = $('fuda').querySelector('.naoshi b i'); if (e) e.style.width = (1 - f.t / f.all) * 100 + '%'; }
    if (k === key) return; key = k; let h = '';
    if (!m.goal || pick) h = m.opts.map(l => `<button class="fuda" data-l="${l}"><span class="na">${S.NA[l]}</span><span class="kawaru">${S.kawaru(l, m.lv[l])}</span><span class="nedan">${cost(w.cost(l))}</span></button>`).join('');
    else {
      const c = w.cost(m.goal), r = w.ready();
      h = `<button class="fuda hitotsu${r ? ' dekita' : ''}" data-go="1"><span class="na">${S.NA[m.goal]}</span><span class="kawaru">${S.kawaru(m.goal, m.lv[m.goal])}</span><span class="bo">${J.filter(q => c[q]).map(q => `<span>${S.ic(q, 16)}<b><i style="width:${Math.min(100, m.mono[q] / c[q] * 100)}%;background:${S.C[q]}"></i></b>${Math.min(m.mono[q], c[q])}/${c[q]}</span>`).join('')}</span></button>`;
    }
    if (neu) h += `<div class="naoshi atarashi">${S.ic(neu, 34)}</div>`;
    else if (f && !(pick || !m.goal)) h += `<div class="naoshi${m.akari > 0 ? '' : ' tomari'}">${S.ic(f.line, 26)}<span class="bo" style="width:80%;display:flex"><b><i style="width:${(1 - f.t / f.all) * 100}%;background:${S.C.akari}"></i></b></span></div>`;
    $('fuda').innerHTML = h;
  }
  function mono() {
    for (const k of ['ki', 'mi', 'ryo', 'akari']) { const v = Math.ceil(k === 'akari' ? w.m.akari : w.m.mono[k]); if (shown[k] === v) continue; shown[k] = v; $('mono').querySelector(`[data-k=${k}] u`).textContent = v; if (k === 'akari') $('mono').querySelector('[data-k=akari]').style.opacity = v ? 1 : 0.35; }
  }
  $('fuda').addEventListener('pointerdown', e => {
    const b = e.target.closest('button'); if (!b || !w) return; Oto.start();
    if (b.dataset.l) { w.choose(b.dataset.l); pick = false; Oto.play('load'); } else if (!w.build()) { if (w.ready() || w.m.fix && ['ki', 'mi', 'ryo'].every(k => !w.lack(k))) return; pick = true; } fuda();
  });
  return {
    set(nw) { w = nw; key = ''; pick = false; neu = ''; shown = {}; $('mono').innerHTML = ['ki', 'mi', 'ryo', 'akari'].map(k => `<span data-k="${k}">${S.ic(k, 20)}<u style="text-decoration:none">0</u></span>`).join(''); mono(); fuda(); },
    tick(dt) { if (neu && (neuT -= dt) <= 0) neu = ''; fuda(); mono(); }, fixed(l) { neu = l; neuT = 2.2; },
    pon(k) { const e = $('mono').querySelector(`[data-k=${k}]`); e.classList.add('pon'); setTimeout(() => e.classList.remove('pon'), 120); }
  };
})();
