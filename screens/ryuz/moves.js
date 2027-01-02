// @ts-check
// リュズの動きの表（見本\リュズ\動き.js の3回目と同じ数字）。t＝コマA・コマBの長さ（ミリ秒）、A・B＝そのコマで出す物（n＝何回目か）、
// ok・ng＝成功・失敗の絵の［左, 幅］（512の枠）、bad＝失敗の時の体の動き（痛そうにしない・小さく。shake＝ぶるぶる）、puff＝失敗で出る物。

export const HOP = [{ transform: 'none' }, { transform: 'translateY(-1.4%)', offset: 0.35 }, { transform: 'none' }];
export const PRESS = [{ transform: 'scale(1.02,.975)' }, { transform: 'scale(.99,1.018)', offset: 0.4 }, { transform: 'none' }];
const WIND = [[58, 214], [34, 300], [70, 372]];

/** @type {Record<string, { t: [number, number], A: (fx: any, n: number, pose: (k: Keyframe[]) => void) => void, B: (fx: any, n: number, pose: (k: Keyframe[]) => void) => void,
 *   ok: [number, number], ng: [number, number], bad: string[]|'shake', badMs?: number, puff: 'awa'|'kemuri', puffN?: number, puffAt?: 'head', sweat?: number, still?: boolean }>} */
export const MOVES = {
  laundry: {
    t: [900, 820], ok: [-24.2, 530.1], ng: [0, 512], puff: 'kemuri', sweat: 0,
    bad: ['rotate(-5deg)', 'rotate(4deg)', 'rotate(-3deg)', 'none'],
    A: (fx) => fx.put('mizu', 345, 352, { w: 118, sq: 0.82, tr: 250, a: 0.85, c: 1.02, d: 1150, e: 'ease-in-out' }),
    B: (fx) => { fx.put('awa', 372, 262, { w: 56, dx: 24, dy: -112, d: 1600 }); fx.put('awa', 326, 256, { w: 36, dx: -4, dy: -88, d: 1350, w8: 200 }); },
  },
  dishes: {
    t: [720, 720], ok: [0, 512], ng: [0, 512], puff: 'awa', puffAt: 'head',
    bad: ['scale(1.03,.96)', 'scale(.98,1.02)', 'rotate(3deg)', 'none'],
    A: (fx) => fx.put('awa', 372, 176, { w: 36, dx: 30, dy: -96, d: 1400 }),
    B: (fx, n) => { fx.put('awa', 382, 184, { w: 54, dx: 54, dy: -112, d: 1600 }); if (n % 3 === 2) fx.put('hosi', 318, 226, { w: 58, tr: 30, d: 800, w8: 120 }); },
  },
  clean: {
    t: [800, 820], ok: [1.9, 531.6], ng: [0, 512], puff: 'awa', sweat: 78,
    bad: ['translate(-7%,-3%) rotate(-7deg)', 'translateY(0) scale(1.05,.93)', 'scale(.99,1.02)', 'none'],
    A: (fx, n) => { fx.put('hosi', 468, 206, { w: 62, tr: 35, d: 850 }); if (n % 2) fx.put('hosi', 350, 236, { w: 42, tr: -30, d: 750, w8: 160 }); },
    B: (fx) => fx.put('tuya', 262, 330, { w: 118, dx: 130, dy: -6, a: 0.45, b: 1, c: 0.7, d: 700, w8: 60 }),
  },
  move: {
    t: [620, 620], ok: [39.3, 522.8], ng: [10.5, 514.4], puff: 'kemuri', sweat: 0, badMs: 1700,
    bad: ['rotate(4deg) translateX(3%)', 'rotate(4deg) translateX(3%)', 'rotate(-4deg) translateX(-3%)', 'none'],
    A: (fx, n) => {
      fx.put('kemuri', 122, 480, { w: 72, dx: -46, dy: -16, c: 1.25, d: 850 });
      WIND.forEach((p, i) => { if ((i + n) % 3) fx.put('kaze', p[0], p[1], { w: 64, dx: -58, o: 0.55, a: 0.5, b: 1, c: 0.6, d: 620, w8: i * 70 }); });
    },
    B: (fx, n, pose) => { fx.put('kemuri', 214, 488, { w: 50, dx: -40, dy: -10, c: 1.25, d: 750 }); pose(HOP); },
  },
  teeth: {
    t: [640, 640], ok: [0, 512], ng: [0, 512], puff: 'awa', puffAt: 'head',
    bad: ['scale(1.02,.97)', 'rotate(-4deg)', 'rotate(2deg)', 'none'],
    A: (fx) => fx.put('awa', 372, 168, { w: 36, dx: 40, dy: -66, d: 1250 }),
    B: (fx, n) => { if (n % 2) fx.put('awa', 376, 188, { w: 54, dx: 52, dy: -50, d: 1400 }); else fx.ray(190, 206, [150, 180, 210], 50, { w: 42 }); },
  },
  train: {
    t: [950, 850], ok: [5, 530.3], ng: [0, 512], puff: 'kemuri', sweat: 104, bad: 'shake', still: true,
    A: (fx, n) => { if (n % 2) fx.put('ase', 352, 112, { w: 46, dx: 40, dy: -8, fall: 60, d: 900 }); },
    B: (fx, n, pose) => {
      fx.ray(184, 196, [-155, -112], 62);
      fx.ray(366, 196, [-25, -68], 62);
      fx.put('ase', 356, 96, { w: 42, dx: 42, dy: -22, fall: 50, d: 850, w8: 60 });
      pose(PRESS);
    },
  },
  study: {
    t: [950, 950], ok: [15.1, 512.3], ng: [40.4, 535.7], puff: 'kemuri', puffN: 1, sweat: 0,
    bad: ['rotate(-3deg)', 'rotate(3deg)', 'scale(1.01,.985)', 'none'],
    A: (fx, n) => fx.put(`ji${n % 3 + 1}`, 398, 232, { w: 44, dx: 26, dy: -112, tr: -20, d: 1500 }),
    B: (fx, n) => {
      if (n % 3 !== 1) { fx.put(`ji${(n + 1) % 3 + 1}`, 444, 240, { w: 44, dx: 30, dy: -120, tr: 20, d: 1500 }); return; }
      fx.put('denkyu', 418, 74, { w: 104, dy: -10, a: 0.3, b: 1, c: 0.9, d: 1500 });
      fx.ray(418, 68, [-145, -35, 0], 78, { w8: 140 });
    },
  },
  furo: { // おけは傾けない（体だけ小さく弾む）
    t: [950, 850], ok: [0, 512], ng: [-22, 540], puff: 'awa', still: true,
    bad: ['scale(1.02,.975)', 'scale(.99,1.015)', 'scale(1.01,.985)', 'none'],
    A: (fx) => fx.put('awa', 120, 300, { w: 40, dx: -22, dy: -104, d: 1600 }),
    B: (fx, n) => { fx.put('awa', 392, 296, { w: 50, dx: 26, dy: -96, d: 1600 }); if (n % 2) fx.put('awa', 346, 300, { w: 32, dx: 8, dy: -120, d: 1400, w8: 180 }); },
  },
  kao: {
    t: [800, 760], ok: [0, 512], ng: [-3, 522], puff: 'awa', puffAt: 'head', sweat: 40,
    bad: ['rotate(-4deg)', 'rotate(4deg)', 'rotate(-2deg)', 'none'],
    A: (fx) => fx.put('awa', 368, 196, { w: 36, dx: 34, dy: -84, d: 1350 }),
    B: (fx, n) => { fx.put('awa', 382, 168, { w: 50, dx: 48, dy: -66, d: 1450 }); if (n % 2) fx.put('awa', 166, 180, { w: 34, dx: -36, dy: -62, d: 1300, w8: 140 }); },
  },
  kigae: {
    t: [950, 850], ok: [-4, 522], ng: [-4, 522], puff: 'kemuri', sweat: 40,
    bad: ['rotate(3deg)', 'rotate(-3deg)', 'scale(1.02,.97)', 'none'],
    A: (fx, n) => { if (n % 3 === 2) fx.put('hosi', 424, 96, { w: 56, tr: 30, d: 850 }); },
    B: (fx, n, pose) => { fx.ray(256, 130, [-150, -90, -30], 92, { w: 46 }); pose(HOP); },
  },
  taberu: {
    t: [900, 900], ok: [0, 512], ng: [0, 512], puff: 'kemuri', puffN: 1, sweat: 20,
    bad: ['rotate(-3deg)', 'rotate(2deg)', 'scale(1.01,.985)', 'none'],
    A: (fx) => fx.put('kaze', 384, 268, { w: 40, dy: -62, r: 90, o: 0.6, a: 0.5, b: 1, c: 0.7, d: 1300 }),
    B: (fx, n) => { if (n % 2) fx.put('hosi', 318, 150, { w: 50, tr: 30, d: 850, w8: 120 }); },
  },
  kusuri: {
    t: [950, 900], ok: [0, 512], ng: [0, 512], puff: 'kemuri', puffN: 1, sweat: 20,
    bad: ['rotate(-4deg)', 'rotate(3deg)', 'rotate(-2deg)', 'none'],
    A: (fx, n) => { if (n % 3 === 2) fx.put('hosi', 404, 210, { w: 50, tr: 30, d: 850 }); },
    B: (fx) => fx.ray(366, 130, [-70, -25, 20], 74, { w: 44 }),
  },
  common: {
    t: [850, 750], ok: [19.2, 525.8], ng: [0, 512], puff: 'kemuri', sweat: 0,
    bad: ['translate(4%,0) rotate(7deg)', 'translate(-3%,0) rotate(-5deg)', 'scale(1.03,.96)', 'none'],
    A: (fx, n) => { if (n % 3 === 2) fx.put('hosi', 392, 110, { w: 60, tr: 30, d: 850 }); },
    B: (fx) => fx.ray(170, 160, [-170, -125, -80], 66),
  },
};

const HEAD = [[150, 130, -50, -40, 40], [392, 120, 46, -46, 46], [408, 190, 40, -20, 26]];
const FOOT = [[96, 452, -44, -22, 56], [420, 448, 46, -26, 60], [448, 392, 30, -34, 36]];

/** 成功の演出：光と紙ふぶき */
export function cheer(fx) {
  const R = (a, b) => a + Math.random() * (b - a);
  fx.put('hikari', 250, 230, { w: 760, back: 1, tr: 16, a: 0.55, b: 1, c: 1.06, o: 0.2, d: 2500 });
  for (let j = 0; j < 14; j++) {
    const g = (-165 + j * 150 / 13 + R(-5, 5)) * Math.PI / 180;
    const f = R(90, 170);
    fx.put(`kami${j % 4}`, 250 + Math.cos(g) * 120, 190 + Math.sin(g) * 120, { w: R(40, 54), back: Math.abs(Math.cos(g)) < 0.85,
      dx: Math.cos(g) * f, dy: Math.sin(g) * f * 0.6, fall: R(150, 230), r: R(0, 90), tr: R(160, 380), b: 1, c: 0.9, a: 0.4, d: R(1500, 2000) });
  }
}

/** 失敗の演出：泡か煙・汗 */
export function oops(fx, m) {
  (m.puffAt === 'head' ? HEAD : FOOT).slice(0, m.puffN || 3).forEach((p, j) => fx.put(m.puff, p[0], p[1],
    { back: m.puff === 'kemuri', w: p[4] * 1.3, dx: p[2], dy: p[3], c: 1.15, d: 1200, w8: j * 90 }));
  if (m.sweat == null) return;
  fx.put('ase', 374, 92 + m.sweat, { w: 50, dx: 44, dy: -30, fall: 70, d: 1000, w8: 180 });
  fx.put('ase', 396, 138 + m.sweat, { w: 36, dx: 46, dy: -10, fall: 56, d: 950, w8: 320 });
}
