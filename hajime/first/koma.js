// @ts-check
// 「ホーム画面に置く」3こまの絵（自作の線の絵）。色は first.css のクラスだけで付ける。
// 共有の印の場所は Safari の版で違う：26＝右端の「…」の中・27 から＝住所の左の三本線の中・それより前＝下の帯のまん中。

const svg = (h, s, label) => `<svg viewBox="0 0 320 ${h}" role="img" aria-label="${label}">${s}</svg>`;
const ring = (x, y, r, n = 1) => `<circle class="k-ring n${n}" cx="${x}" cy="${y}" r="${r}"/>`;
const text = (x, y, t, c = '') => `<text class="k-t ${c}" x="${x}" y="${y}">${t}</text>`;
/** 共有の印（四角から上へ矢印）。まん中が 0,0 */
const share = (x, y, k = 1) => `<path class="k-l blue" transform="translate(${x} ${y}) scale(${k})" d="M-4 -3h-4v13h16V-3h-4M0 4V-12M-5 -7l5 -5 5 5"/>`;
const plus = (x, y) => `<path class="k-l" transform="translate(${x} ${y})" d="M-9 -6a3 3 0 0 1 3-3H6a3 3 0 0 1 3 3V6a3 3 0 0 1-3 3H-6a3 3 0 0 1-3-3zM0 -5V5M-5 0H5"/>`;
const back = (x, y) => `<path class="k-l dim" d="M${x + 3} ${y - 7}l-7 7 7 7"/>`;
const reload = (x, y) => `<path class="k-l dim" transform="translate(${x} ${y})" d="M6 -4a7 7 0 1 0 1 5M7 -9v5h-5"/>`;
const tabs = (x, y) => `<path class="k-l dim" transform="translate(${x} ${y})" d="M-3 -3H8V8H-3zM-3 4H-8V-8H4V-3"/>`;
const pill = '<rect class="k-bar" x="62" y="86" width="196" height="40" rx="20"/><rect class="k-dust" x="112" y="102" width="86" height="8" rx="4"/>';
const disc = (x) => `<circle class="k-bar" cx="${x}" cy="106" r="20"/>`;
/** 開いた小さな板の「共有」の行 */
const menu = (x, fromX) => `<path class="k-menu" d="M${fromX - 8} 62l8 9 8 -9z"/><rect class="k-menu" x="${x}" y="12" width="164" height="50" rx="16"/>`
  + `${share(x + 30, 38)}${text(x + 54, 45, '共有', 'big')}<rect class="k-ring n2" x="${x}" y="12" width="164" height="50" rx="16"/>`;

const s27 = () => svg(134, `${disc(36)}${back(36, 106)}${pill}<path class="k-l" d="M78 99h20M78 106h20M78 113h13"/>${reload(238, 106)}`
  + `${disc(284)}${tabs(284, 106)}${menu(62, 88)}${ring(88, 106, 18)}`, '下の三本線の印を押して、共有を押す');
const s26 = () => svg(134, `${disc(36)}${back(36, 106)}${pill}${reload(238, 106)}${disc(284)}`
  + `<g class="k-dot"><circle cx="276" cy="106" r="2.4"/><circle cx="284" cy="106" r="2.4"/><circle cx="292" cy="106" r="2.4"/></g>${menu(140, 284)}${ring(284, 106, 20)}`, '下の点3つの印を押して、共有を押す');
const s18 = () => svg(112, `<rect class="k-bar" x="8" y="42" width="304" height="58" rx="14"/>${back(40, 71)}<path class="k-l dim" d="M97 64l7 7-7 7"/>${share(160, 71, 1.3)}`
  + `<path class="k-l dim" d="M220 62c-6-3-10-3-14-1v18c4-2 8-2 14 1 6-3 10-3 14-1V61c-4-2-8-2-14 1zM220 62v18"/>${tabs(280, 71)}${ring(160, 71, 25)}`, '下のまん中の共有の印を押す');
const sAndroid = () => svg(112, `<rect class="k-bar" x="8" y="26" width="304" height="58" rx="14"/><rect class="k-dust" x="28" y="46" width="190" height="18" rx="9"/>`
  + `<g class="k-dot"><circle cx="284" cy="45" r="2.8"/><circle cx="284" cy="55" r="2.8"/><circle cx="284" cy="65" r="2.8"/></g>${ring(284, 55, 22)}`, '上の点3つの印を押す');

/** 一覧を上へ送って、その行を押す */
const list = (t, mark) => svg(112, '<path class="k-sheet" d="M14 112V22a16 16 0 0 1 16-16H290a16 16 0 0 1 16 16V112z"/>'
  + '<rect class="k-dust" x="62" y="20" width="96" height="8" rx="4"/><circle class="k-dust" cx="40" cy="24" r="8"/><path class="k-hr" d="M28 41H292"/>'
  + `<rect class="k-hit" x="22" y="46" width="276" height="42" rx="12"/>${mark}${t}<rect class="k-ring" x="22" y="46" width="276" height="42" rx="12"/>`
  + '<path class="k-hr" d="M28 93H292"/><rect class="k-dust" x="62" y="99" width="70" height="8" rx="4"/><circle class="k-dust" cx="40" cy="103" r="6"/>', 'ホーム画面に追加を選ぶ');

/** 最後の板：右上の「追加」 */
const add = (word, open, w = word.length > 3 ? 104 : 80) => svg(open ? 124 : 96, `<path class="k-sheet" d="M14 ${open ? 124 : 96}V20a16 16 0 0 1 16-16H290a16 16 0 0 1 16 16V${open ? 124 : 96}z"/>`
  + `<rect class="k-go" x="${296 - w}" y="12" width="${w}" height="30" rx="15"/>${text(296 - w / 2, 33, word, 'mid white')}<rect class="k-ring" x="${296 - w}" y="12" width="${w}" height="30" rx="15"/>`
  + `<image href="first/mark/icon-180.png" x="28" y="36" width="44" height="44"/>${text(84, 65, 'リジーム', 'big')}`
  + (open ? `<path class="k-hr" d="M28 88H292"/>${text(28, 111, open, 'small')}<rect class="k-sw" x="252" y="95" width="38" height="22" rx="11"/><circle class="k-knob" cx="279" cy="106" r="9"/>` : ''), `${word}を押す`);

/** @param {{ at: string, safari: number }} w @returns {string[]} */
export function komas(w) {
  if (w.at === 'android') {
    return [sAndroid(), list(text(36, 73, 'インストールしてショートカットを作成', 'tiny'), ''), add('インストール', '').replaceAll('mid white', 'tiny mid white')];
  }
  const first = w.safari >= 27 || !w.safari ? s27() : w.safari === 26 ? s26() : s18();
  const open = w.safari >= 27 || !w.safari ? 'ウェブアプリとして開く' : w.safari === 26 ? 'Webアプリとして開く' : '';
  return [first, list(text(70, 74, 'ホーム画面に追加', 'big'), plus(46, 67)), add('追加', open)];
}

export const compass = '<svg class="fi-big" viewBox="0 0 120 120" aria-hidden="true"><circle class="k-rim" cx="60" cy="60" r="52"/><circle class="k-face" cx="60" cy="60" r="43"/>'
  + '<path class="k-tick" d="M60 21v8M60 91v8M21 60h8M91 60h8"/><path class="k-n" d="M86 34L66 66 54 54z"/><path class="k-s" d="M34 86l20-32 12 12z"/></svg>';
export const phone = '<svg class="fi-big" viewBox="0 0 120 120" aria-hidden="true"><rect class="k-rim" x="34" y="6" width="52" height="108" rx="12"/><rect class="k-face" x="39" y="12" width="42" height="96" rx="7"/>'
  + '<image href="first/mark/icon-180.png" x="48" y="44" width="24" height="24"/></svg>';
