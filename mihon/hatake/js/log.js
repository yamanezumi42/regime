// 記録：9マスの秒・リングの選び間違い・もう1回の数。外へは送らない。左上の小さい印を長押しした時だけ出す
'use strict';
(() => {
  const L = H.log = { runs: [], again: 0, slow: 60 }; const KEY = 'mihon-hatake'; let fr = [], cur = null;
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) { L.runs = o.runs || []; L.again = o.again || 0; } } catch { /* 読めない時は空から */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ runs: L.runs.slice(-20), again: L.again })); } catch { /* 覚えない設定の端末 */ } };
  L.begin = () => { cur = { a: 0, b: 0, miss: 0, fps: 60 }; L.cur = cur; fr = []; };
  L.half = (k, s) => { cur[k] = s; };
  L.end = () => { cur.miss = H.ring.miss; L.runs.push(cur); save(); };
  L.more = () => { L.again++; save(); };
  /** 1秒ごとの、こまの数の一番少ない所 */
  L.frame = (now) => { fr.push(now); while (fr[0] < now - 1000) fr.shift(); if (cur && H.t > 1.5 && now - fr[0] > 950) cur.fps = Math.min(cur.fps, fr.length); };
  L.breakFrames = () => { fr = []; };
  const row = (tag, a) => { const tr = document.createElement('tr'); a.forEach((x) => { const c = document.createElement(tag); if (x instanceof Node) c.append(x); else c.textContent = x; tr.append(c); }); return tr; };
  const pic = (n) => { const i = new Image(); i.src = `img/${n}.webp`; i.alt = ''; return i; };
  L.init = () => {
    const m = H.$('mark'), r = H.$('rec'); let id = 0;
    m.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (r.classList.contains('on')) { r.classList.remove('on'); return; } id = setTimeout(() => { const t = document.createElement('table'); t.append(row('th', ['回', pic('i_hoe_old'), pic('i_hoe'), 'リング違い', 'こま/秒'])); L.runs.slice(-10).forEach((x, i, l) => t.append(row('td', [L.runs.length - l.length + i + 1, x.a.toFixed(1), x.b.toFixed(1), x.miss, x.fps]))); t.append(row('td', ['', '', '', 'もう1回', L.again])); r.textContent = ''; r.append(t); r.classList.add('on'); }, 600); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((k) => m.addEventListener(k, () => clearTimeout(id)));
    r.addEventListener('pointerdown', (e) => { e.stopPropagation(); r.classList.remove('on'); });
  };
})();
