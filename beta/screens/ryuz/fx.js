// @ts-check
// リュズの演出の小さな絵（泡・星・汗・紙ふぶきなど）を1つずつ出す。座標は絵の512の枠。動かすのは transform と opacity だけ。
// 色は親（theme/base.css の --c-rz-…）を指す。

const fill = (c) => `style="fill:var(--c-rz-${c})"`;
const line = (c) => `style="fill:none;stroke:var(--c-rz-${c})" stroke-linecap="round" stroke-linejoin="round"`;
const edge = (c) => `style="fill:var(--c-rz-${c});stroke:var(--c-rz-ink)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const ARC = 'M-17-5A18 18 0 0 1 9-15M17 5A18 18 0 0 1-9 15';
const paper = (c) => `<rect x="-7" y="-11" width="14" height="22" rx="3" ${fill(c)}/>`;

/** 1つ＝40×40・まん中が0 @type {Record<string, string>} */
const G = {
  awa: `<circle r="14" ${edge('foam')}/><path d="M-7-4a8 8 0 0 1 5-5" ${line('white')} stroke-width="4"/>`,
  hosi: `<path d="M0-18C2-5 5-2 16 0 5 2 2 5 0 18-2 5-5 2-16 0-5-2-2-5 0-18Z" ${edge('gold')}/>`,
  sen: `<path d="M-11 0H11" ${line('ink')} stroke-width="12"/><path d="M-11 0H11" ${line('gold')} stroke-width="5"/>`,
  kaze: `<path d="M-18 0H18" ${line('white')} stroke-width="6"/>`,
  kemuri: `<path d="M-15 9a8 8 0 0 1 1-15 10 10 0 0 1 18-4 9 9 0 0 1 12 10 7 7 0 0 1-3 11c-4 4-9 3-12 0-4 4-12 4-16-2Z" ${edge('cream')}/>`,
  ase: `<path d="M0-15C7-5 10 0 10 5a10 10 0 0 1-20 0C-10 0-7-5 0-15Z" ${edge('sweat')}/>`,
  mizu: `<path d="${ARC}" ${line('ink')} stroke-width="6.5"/><path d="${ARC}" ${line('water')} stroke-width="3.2"/>`,
  tuya: `<path d="M-18 1Q0 5 18-2" ${line('white')} stroke-width="4"/>`,
  denkyu: `<path d="M-6 10C-6 5-13 2-13-6a13 13 0 0 1 26 0C13 2 6 5 6 10Z" ${edge('lamp')}/><path d="M-5 15H5" ${line('ink')} stroke-width="4"/><path d="M-4-7l4 4 4-4" ${line('ink')} stroke-width="2.5"/>`,
  ji1: `<path d="M-9 0q4.500-9 9 0t9 0" ${line('white')} stroke-width="5"/>`,
  ji2: `<circle r="7" ${line('white')} stroke-width="5"/>`,
  ji3: `<path d="M-8 0H8M0-8V8" ${line('white')} stroke-width="5"/>`,
  kami0: paper('gold'),
  kami1: paper('coral'),
  kami2: paper('mint'),
  kami3: `<circle r="8" ${fill('cream')}/>`,
  hikari: `<g ${fill('white')}>${Array.from({ length: 14 }, (_, i) => `<path d="M0 0L-1.500-20 1.500-20Z" transform="rotate(${i * 360 / 14 + (i % 3) * 5})"/>`).join('')}</g>`,
};

/**
 * @param {HTMLElement} fig 絵の枠 @param {HTMLElement} front @param {HTMLElement} back
 * @param {(a: Animation) => void} keep 止める・再開のために覚える係
 */
export function makeFx(fig, front, back, keep) {
  /**
   * 1つ出す。x,y＝場所 w＝大きさ dx,dy＝動く先 fall＝落ちる分 r＝向き tr＝回る角度 a,b,c＝大きさの変化 sq＝横のつぶし d＝長さ w8＝待ち o＝濃さ
   * @param {string} s @param {number} x @param {number} y @param {any} [o]
   */
  function put(s, x, y, o = {}) {
    const u = fig.clientWidth / 512;
    const w = (o.w || 44) * u;
    const e = document.createElement('i');
    e.className = 'rz-fx';
    e.innerHTML = `<svg viewBox="-20 -20 40 40">${G[s]}</svg>`;
    e.style.cssText = `left:${x / 5.12}%;top:${y / 5.12}%;width:${w}px;height:${w}px;margin:${-w / 2}px 0 0 ${-w / 2}px`;
    (o.back ? back : front).append(e);
    const dx = (o.dx || 0) * u, dy = (o.dy || 0) * u, fall = (o.fall || 0) * u;
    const f = (k, z, p) => `translate(${dx * k}px,${dy * k + fall * p * p}px) scale(${o.sq || 1},1) rotate(${(o.r || 0) + (o.tr || 0) * p}deg) scale(${z})`;
    const big = o.b ?? 1, on = o.o || 1;
    const an = e.animate([
      { transform: f(0, o.a ?? 0.3, 0), opacity: 0 },
      { transform: f(0.45, big, 0.25), opacity: on, offset: 0.25 },
      { transform: f(0.85, big, 0.7), opacity: on, offset: 0.68 },
      { transform: f(1, o.c ?? 0.8, 1), opacity: 0 },
    ], { duration: o.d || 1100, delay: o.w8 || 0, easing: o.e || 'ease-out', fill: 'both' });
    an.addEventListener('finish', () => e.remove());
    an.addEventListener('cancel', () => e.remove());
    keep(an);
  }
  /** まん中から外へ出る短い線を、向きの数だけ */
  function ray(x, y, angles, far, o = {}) {
    for (const g of angles) {
      const q = g * Math.PI / 180;
      put('sen', x + Math.cos(q) * far * 0.75, y + Math.sin(q) * far * 0.75,
        { w: 50, dx: Math.cos(q) * far * 0.45, dy: Math.sin(q) * far * 0.45, r: g, a: 0.4, c: 0.5, d: 520, ...o });
    }
  }
  return { put, ray };
}
