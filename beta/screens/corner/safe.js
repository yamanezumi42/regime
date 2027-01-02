// @ts-check
// 画面の寸法の表（2026-12-01d）。お知らせの版の行を長押しで出す。実機の窓の高さ・safe-area・下のタブの位置を数字で読むため。
// iOS のホーム画面アプリで窓が画面より短くなる件（WebKit bug 301994）を、推測でなく本人のスクショの数字で直すための物。

/** 擬似の箱で CSS の値（env や vh の類）を px にして読む */
function probe(css) {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;left:0;top:0;width:1px;visibility:hidden;pointer-events:none;${css}`;
  document.body.appendChild(d);
  const r = d.getBoundingClientRect();
  const cs = getComputedStyle(d);
  const v = { h: Math.round(r.height * 10) / 10, pt: cs.paddingTop, pr: cs.paddingRight, pb: cs.paddingBottom, pl: cs.paddingLeft };
  d.remove();
  return v;
}

const rect = (sel) => {
  const n = document.querySelector(sel);
  if (!n) return '—';
  const r = n.getBoundingClientRect();
  return `${Math.round(r.top)}〜${Math.round(r.bottom)}`;
};

/** @returns {[string, string][]} */
/** @param {string} [label] 版の行の文字 */
export function measure(label = '') {
  const nav = /** @type {any} */ (navigator);
  const vv = window.visualViewport;
  const safe = probe('padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)');
  const unit = (u) => probe(`height:100${u}`).h;
  const root = getComputedStyle(document.documentElement);
  const ios = (navigator.userAgent.match(/OS (\d+)_(\d+)/) || []).slice(1).join('.');
  return [
    ['バージョン', label],
    ['iOS', ios || '—'],
    ['ホーム画面アプリ', String(!!nav.standalone || matchMedia('(display-mode: standalone)').matches)],
    ['画面 screen', `${screen.width}×${screen.height}`],
    ['窓 inner', `${innerWidth}×${innerHeight}`],
    ['visualViewport', vv ? `${Math.round(vv.width)}×${Math.round(vv.height)} 上${Math.round(vv.offsetTop)}` : '—'],
    ['clientHeight', String(document.documentElement.clientHeight)],
    ['safe 上・右・下・左', [safe.pt, safe.pr, safe.pb, safe.pl].map((x) => parseFloat(x)).join('・')],
    ['vh・dvh・svh・lvh', ['vh', 'dvh', 'svh', 'lvh'].map(unit).join('・')],
    ['--clip-gap', root.getPropertyValue('--clip-gap').trim() || '0'],
    ['--top-extra', root.getPropertyValue('--top-extra').trim() || '0'],
    ['body', rect('body')],
    ['#app', rect('#app')],
    ['下のタブ', rect('.tabs')],
    ['タブの名前', rect('.tab span')],
    ['倍率 dpr', String(devicePixelRatio)],
  ];
}

/** @param {HTMLElement} box 表を入れる所 @param {[string, string][]} rows */
export function drawSafe(box, rows) {
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  box.innerHTML = `<table class="cn-safe">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
}
