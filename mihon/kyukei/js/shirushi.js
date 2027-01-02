// 短い印。丸と四角だけ（札・数・終わりの画面で使う）
(function () {
  const C = { mi: '#6fae3d', ki: '#a9743f', mizu: '#4a90c8', ryo: '#e08a3c', akari: '#e9b92f', ink: '#3b362e', tsuchi: '#c9a26b', gray: '#b9b1a2' };
  const P = {
    mi: `<circle cx="10" cy="11" r="7" fill="${C.mi}"/><rect x="9" y="1" width="2" height="5" fill="${C.ink}"/>`,
    ki: `<rect x="1" y="6" width="16" height="8" rx="2" fill="${C.ki}"/><circle cx="16" cy="10" r="4" fill="#e3bd8d"/>`,
    mizu: `<path d="M10 2C13 7 16 9 16 13a6 6 0 0 1-12 0C4 9 7 7 10 2z" fill="${C.mizu}"/>`,
    ryo: `<path d="M1 9h18a9 9 0 0 1-18 0z" fill="${C.ryo}"/><rect x="6" y="2" width="2" height="5" fill="${C.gray}"/><rect x="12" y="2" width="2" height="5" fill="${C.gray}"/>`,
    akari: `<rect x="2" y="2" width="16" height="16" rx="2" fill="#6d675c"/><rect x="5" y="5" width="10" height="10" fill="#ffd84d"/>`,
    hoe: `<rect x="9" y="3" width="3" height="16" fill="${C.ki}"/><rect x="2" y="2" width="10" height="5" fill="#777"/>`,
    oke: `<path d="M3 7h14l-2 11H5z" fill="#9aa7b0"/><path d="M4 7a6 6 0 0 1 12 0" fill="none" stroke="#777" stroke-width="2"/>`,
    ono: `<rect x="9" y="2" width="3" height="17" fill="${C.ki}"/><path d="M9 3L2 1v10l7-2z" fill="#777"/>`,
    nabe: `<rect x="3" y="8" width="14" height="9" rx="3" fill="#555"/><rect x="1" y="7" width="18" height="2" fill="#333"/>`,
    hata: `<rect x="2" y="2" width="7" height="7" fill="${C.tsuchi}"/><rect x="11" y="2" width="7" height="7" fill="${C.tsuchi}"/><rect x="2" y="11" width="7" height="7" fill="${C.tsuchi}"/><rect x="11" y="11" width="7" height="7" fill="${C.tsuchi}"/>`,
    naka: `<circle cx="10" cy="12" r="7" fill="#d98aa5"/><circle cx="7.5" cy="11" r="1.2" fill="#333"/><circle cx="12.5" cy="11" r="1.2" fill="#333"/>`,
    hana: `<circle cx="10" cy="5" r="4" fill="#e77"/><circle cx="5" cy="10" r="4" fill="#e77"/><circle cx="15" cy="10" r="4" fill="#e77"/><circle cx="10" cy="14" r="4" fill="#e77"/><circle cx="10" cy="10" r="3" fill="#fc5"/>`,
    isu: `<rect x="4" y="2" width="3" height="16" fill="${C.ki}"/><rect x="4" y="9" width="12" height="3" fill="${C.ki}"/><rect x="13" y="9" width="3" height="9" fill="${C.ki}"/>`,
    hi: `<rect x="8" y="9" width="4" height="10" fill="#777"/><circle cx="10" cy="6" r="5" fill="#ffd84d" stroke="#777"/>`,
    utsu: `<circle cx="10" cy="10" r="6" fill="${C.ink}"/>`, kiru: `<rect x="8" y="1" width="4" height="18" fill="${C.ink}" transform="rotate(35 10 10)"/>`,
    masu: `<rect x="2" y="2" width="16" height="16" fill="${C.tsuchi}" stroke="${C.ink}"/>`, masu3: `<rect x="0" y="6" width="6" height="8" fill="${C.tsuchi}" stroke="${C.ink}"/><rect x="7" y="6" width="6" height="8" fill="${C.tsuchi}" stroke="${C.ink}"/><rect x="14" y="6" width="6" height="8" fill="${C.tsuchi}" stroke="${C.ink}"/>`,
    miki: `<rect x="6" y="1" width="8" height="18" fill="${C.ki}"/>`, tsuki: `<path d="M14 2a8.5 8.5 0 1 0 5 12A8 8 0 0 1 14 2z" fill="#7d86ad"/>`,
    nagai: `<circle cx="10" cy="10" r="8" fill="#e5dfd2"/><path d="M10 10V2a8 8 0 1 1-8 8z" fill="${C.ink}"/>`, hayai: `<circle cx="10" cy="10" r="8" fill="#e5dfd2"/><path d="M10 10V2a8 8 0 0 1 7.6 5.5z" fill="${C.ink}"/>`,
    jido: `<path d="M10 1C12 5 14 6 14 9a4 4 0 0 1-8 0C6 6 8 5 10 1z" fill="${C.mizu}"/><path d="M4 14h12v4H4z" fill="#9aa7b0"/>`
  };
  const ic = (n, s) => `<svg width="${s || 18}" height="${s || 18}" viewBox="0 0 20 20">${P[n]}</svg>`;
  const x = (n, k) => `<span style="display:flex">${ic(n, k > 3 ? 9 : 12).repeat(k)}</span>`;
  // 直すと何が変わるか：前 → 後（打つ数・くめる数・できる数）
  const KAWARU = {
    hoe: [[x('utsu', 4), x('utsu', 2)], [x('utsu', 2), x('utsu', 1)], [ic('masu', 16), ic('masu3', 24)]],
    oke: [[x('mizu', 2), x('mizu', 4)], [x('mizu', 4), x('mizu', 6)], [ic('oke', 18), ic('jido', 22)]],
    ono: [[x('kiru', 4), x('kiru', 3)], [x('kiru', 3), x('kiru', 2)], [ic('miki', 20), x('miki', 2)]],
    nabe: [[x('ryo', 1), x('ryo', 2)], [ic('nagai', 20), ic('hayai', 20)], [ic('nabe', 20), x('nabe', 2)]],
    hata: [[x('masu', 2), x('masu', 3)], [ic('nagai', 20), ic('hayai', 20)], [x('mi', 1), x('mi', 2)]],
    naka: [['', ic('naka', 20) + ic('mi', 16)], ['', ic('naka', 20) + ic('mizu', 16)], ['', ic('naka', 20) + ic('ryo', 16)]], hana: [[ic('hana', 20), ic('mi', 13) + ic('hayai', 18)]], isu: [[ic('isu', 20), ic('naka', 15) + ic('hayai', 18)]], hi: [[ic('hi', 20), ic('akari', 15) + ic('nagai', 18)]]
  };
  window.S = { C, ic, NA: { hoe: 'くわ', oke: 'おけ', ono: 'おの', nabe: 'なべ', hata: 'はたけ', naka: 'てつだい', hana: 'はな', isu: 'いす', hi: 'ともしび' },
    kawaru: (l, lv) => { const k = KAWARU[l][KAWARU[l].length < 2 ? 0 : Math.min(lv, 2)]; return (k[0] ? k[0] + '<em></em>' : '') + k[1]; } };
})();
