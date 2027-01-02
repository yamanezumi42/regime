// 見本だけの物：端末に残す・終わりの画面・試す板（左上の点を長押し）。本物につなぐ時は、このファイルを外す
(function () {
  const $ = id => document.getElementById(id), KEY = 'asobi5'; let D = { kai: 1, mura: null, nokori: 0, byou: 300, hayasa: 1, kiroku: [] }, lastW = null;
  try { D = Object.assign(D, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 残せない時は、その場だけ */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* 同じ */ } };
  function start(ugoita, sec) {
    $('owari').hidden = true; $('ita').hidden = true;
    lastW = Asobi.hajime({ byou: sec || D.byou, kai: D.kai, ugoita, mura: D.mura, nokosu(m, n) { D.mura = m; D.nokori = n; save(); }, owari });
    Asobi.hayasa(D.hayasa);
  }
  const log = w => { const L = w.log, t = Math.max(1, w.t); return { kai: w.kai, byou: Math.round(w.t), aki: Math.round(L.aki), akiMax: Math.round(L.akiMax), dou: (L.dou / t).toFixed(1), douMax: L.douMax, miss: L.miss, good: L.good, hit: L.hit, made: L.made.map(l => S.NA[l]).join('・') }; };
  function owari(r, w) {
    D.mura = r.mura; D.nokori = 0; D.kai = w.kai + 1; D.kiroku = [log(w)].concat(D.kiroku).slice(0, 12); save();
    const m = r.mura, wet = m.cells.filter(c => c.s === 'wet').length, pot = m.pots.filter(p => p.s === 'niru').length, one = (k, n) => `<span>${S.ic(k, 30)}${n > 1 ? n : ''}</span>`;
    $('owari').innerHTML = `<div class="narabu">${(wet ? one('mi', wet) : '') + (pot ? one('ryo', pot) : '') + (m.fix ? one(m.fix.line, 1) : '') || S.ic('tsuki', 40)}</div><div>用事</div><div class="narabu">${[10, 25, 50].map(n => `<button data-n="${n}">${n}分</button>`).join('')}</div>`;
    $('owari').hidden = false;
  }
  $('owari').addEventListener('click', e => { const b = e.target.closest('button'); if (b) start(+b.dataset.n); });
  $('tsuki').innerHTML = S.ic('tsuki', 22); $('tsuki').addEventListener('click', () => Asobi.yameru());

  // 回を選んで始める時は、ふつうの人が前の回まで遊んだ村を作る
  function muraOf(kai) {
    let m = null, s = kai * 31 + 7; const rng = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let k = 1; k < kai; k++) { const w = Sekai(k, m, 25), t = Auto(w, 'futsu', 'naka', rng, w); while (w.t < 300) { w.step(0.05); t(); w.ev.length = 0; } m = w.m; } return m;
  }
  function open() {
    const row = (n, a, f, on) => `<p>${n}</p><div class="r">${a.map(v => `<button data-f="${f}" data-v="${v}" class="${on === v ? 'on' : ''}">${v}</button>`).join('')}</div>`, now = lastW && Asobi.jotai() !== 'owari' ? [log(lastW)] : [];
    const rows = now.concat(D.kiroku), t = (n, k) => `<tr><td>${n}</td>${rows.slice(0, 4).map(r => `<td>${r[k]}</td>`).join('')}</tr>`;
    $('ita').innerHTML = '<button data-f="tojiru">とじる</button>' + row('この回から始める', [1, 2, 3, 4, 5, 6, 7, 8, 10, 12], 'kai', D.kai) + row('休憩の長さ（分）', [1, 3, 5, 10], 'byou', D.byou / 60) + row('速さ（倍）', [1, 2, 4], 'hayasa', D.hayasa) + `<p>音</p><div class="r"><button data-f="oto">${Oto.on() ? 'あり' : 'なし'}</button></div>` +
      `<p>記録（左が新しい）</p><table>${t('回', 'kai') + t('秒', 'byou') + t('手が空いた秒', 'aki') + t('いちばん長い空き', 'akiMax') + t('同時に回した数（平均）', 'dou') + t('同時（最大）', 'douMax') + t('ぴったり', 'good') + t('やり直し', 'miss') + t('動かした数', 'hit') + t('選んだ物', 'made')}</table><p>　</p><button data-f="saisho">最初から</button>`;
    $('ita').hidden = false;
  }
  $('ita').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const f = b.dataset.f, v = +b.dataset.v;
    if (f === 'tojiru') { $('ita').hidden = true; return; } if (f === 'oto') { Oto.set(!Oto.on()); open(); return; }
    if (f === 'hayasa') { D.hayasa = v; Asobi.hayasa(v); save(); open(); return; } if (f === 'byou') { D.byou = v * 60; save(); open(); return; }
    if (f === 'kai') { D.kai = v; D.mura = muraOf(v); start(25); } if (f === 'saisho') { D.kai = 1; D.mura = null; D.kiroku = []; start(25); }
  });
  let tm = 0; $('dot').addEventListener('pointerdown', () => { tm = setTimeout(open, 600); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('dot').addEventListener(n, () => clearTimeout(tm));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.Mihon = { muraOf, start, D, open };
  // 途中で閉じていたら、その続きから。終わっていたら、用事を1回済ませた朝から
  if (D.nokori > 5) start(0, D.nokori); else start(25);
})();
