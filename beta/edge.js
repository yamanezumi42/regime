// @ts-check
// 画面の端（iPhone のホーム画面アプリ）。main.js から分けた（2027-01-01）。中身は 2026-12-01b・d のまま。

/** 端の色（theme-color）を body の色に合わせる。iOS が窓の外の帯を塗る色の手がかりを1つ増やす（2026-12-01d） */
export function paintEdge() {
  let m = document.querySelector('meta[name="theme-color"]');
  if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'theme-color'); document.head.appendChild(m); }
  m.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

/**
 * iOS のホーム画面アプリで、窓が画面より短く下に描かれない帯が出る時（2026-12-01b 実機：下 47pt＝上の端の高さ分）、
 * その高さを --clip-gap に入れる。下のタブ・実行の下の余白は env(safe-area-inset-bottom) からこの分を引く。
 * html の data-gap＝帯がある時の印（帯の上に出る板の下の角を丸くする＝parts.css）
 */
export function fitScreen() {
  const set = () => {
    const nav = /** @type {any} */ (navigator);
    const tall = window.innerHeight > window.innerWidth;
    const gap = nav.standalone && tall ? Math.round(screen.height - window.innerHeight) : 0;
    const el = document.documentElement;
    const on = gap > 0 && gap < 80;
    if (on) {
      el.style.setProperty('--clip-gap', `${gap}px`);
      el.style.setProperty('--top-extra', '16px'); // 2026-12-01d：上の端のぼかしが safe-area より下まで掛かる（WebKit bug 301994）
    } else { el.style.removeProperty('--clip-gap'); el.style.removeProperty('--top-extra'); }
    el.toggleAttribute('data-gap', on);
  };
  set();
  window.addEventListener('resize', set);
}
