// 数字の表。遊びの重さを直す時は、ここだけを直す
(function (g) {
  g.KIMARI = {
    // 道具5つと手伝い。lv 0＝壊れかけ
    hoe: { need: [12, 6, 3, 3], lock: 0.42, good: [0.5, 0.76], pt: [1, 3, 2] }, // pt＝早すぎ・ぴったり・遅い。lv3 は横の列も
    oke: { cap: [2, 4, 6, 8], rise: 1.15, band: [0.84, 1.06], drip: 5 },        // lv3 はひとりでにたまる
    ono: { need: [12, 9, 6, 6], lock: 0.34, wood: [3, 5, 7, 7], grow: 16 },                // lv3 は2本
    nabe: { cook: [36, 36, 24, 24], out: [1, 2, 2, 2], wave: 1.7, high: 0.6 },  // lv3 は2つ
    hata: { cells: [6, 9, 9, 9], grow: [32, 32, 22, 22], out: [1, 1, 1, 2] },
    naka: { each: [0, 7, 7, 7] },                                               // 手伝い：lv1 採る・lv2 水をやる・lv3 鍋を下ろす
    eat: { mi: 2, mizu: 1, ki: 1 },
    pour: 0.16,
    // 用事を1分＝明かり1つ。育つ・煮える・直るは、明かりを使ってだけ進む（無くなったら、次の用事の間に進む）
    use: { cell: 0.16, pot: 0.4, fix: 4 }, omake: 15,
    fix: 25,      // 直るまでの秒
    night: 3,     // 用事1分で、仕込んだ物が進む秒（明かりは使わない）
    big: 100,     // 夜の間にこれだけ進むと、実が1つ多い
    lamp: 25,     // 動いた分がこれだけたまるごとに、村の窓が1つともる
    dusk: 0.16,   // 終わりの何割から暮れ始めるか
    cost: {
      hoe: [{ ki: 9, ryo: 4 }, { ki: 21, ryo: 9 }, { ki: 39, ryo: 19 }],
      oke: [{ ki: 12, mi: 9 }, { ki: 27, mi: 24 }, { ki: 54, ryo: 14 }],
      ono: [{ mi: 14, ryo: 4 }, { mi: 30, ryo: 9 }, { mi: 52, ryo: 17 }],
      nabe: [{ ki: 12, mi: 12 }, { ki: 24, mi: 32 }, { ki: 42, mi: 56 }],
      hata: [{ ki: 9, ryo: 5 }, { mi: 22, ryo: 11 }, { ki: 30, ryo: 22 }],
      naka: [{ mi: 18, ryo: 8 }, { ki: 24, ryo: 14 }, { mi: 42, ryo: 22 }],
      hana: [{ mi: 90, ryo: 18 }], isu: [{ ki: 90, mi: 40 }], hi: [{ ki: 45, ryo: 30 }]
    },
    first: { hoe: { mi: 12 }, oke: { mi: 12 }, hata: { mi: 14 }, hana: { mi: 18 } }, firstGrow: 0.75, // 1回目は畑と水だけ
    kazari: ['hana', 'isu', 'hi'], // 何度でも作れる村の物。はな＝育つのが少し早い・いす＝手伝いが少し早い・ひ＝明かりが少し長もち
    lines: ['hoe', 'oke', 'ono', 'nabe', 'hata', 'naka'],
    days: ['ame', 'hi', 'kaze', 'taiboku'] // 3回目から、回の番号で決まる
  };
})(typeof window === 'undefined' ? globalThis : window);
