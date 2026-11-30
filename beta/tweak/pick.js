// @ts-check
// 直しモード：押した点から部品を選ぶ・部品の特定（SPEC_直しモード §1-3・§2）。DOM を読むだけ（書かない）。
const BACK = new Set(['HTML', 'BODY']);
const BACK_ID = new Set(['app', 'view']);
const HIT = 'button,a[href],input,select,textarea,[role=button],[data-hold],label,h1,h2,h3';

/** 直しモード自身と吹き出しを除いた、押した点の一番上の要素 */
export function topAt(x, y) {
  const els = document.elementsFromPoint(x, y);
  return els.find((n) => !n.closest('[data-tweak]') && !n.classList.contains('tip')) || null;
}

const isBack = (n) => !n || BACK.has(n.tagName) || BACK_ID.has(n.id);

/** 押した点で選ぶ部品（印の付いた一番内側。無ければ自動の道）。背景なら null */
export function pickAt(x, y) {
  const top = topAt(x, y);
  if (!top || isBack(top)) return null;
  const u = /** @type {HTMLElement|null} */ (top.closest('[data-ui]'));
  if (u && !isBack(u)) return u;
  const h = /** @type {HTMLElement|null} */ (top.closest(HIT));
  return h || /** @type {HTMLElement} */ (top);
}

/** 1つ外側の部品（「親」）。外が背景ならそのまま */
export function parentOf(el) {
  let p = el.parentElement;
  while (p && !isBack(p)) {
    if (p.hasAttribute('data-ui')) return p;
    if (!el.hasAttribute('data-ui')) return p;
    p = p.parentElement;
  }
  return el;
}

/** #app か body からの CSS の道 */
export function cssPath(el) {
  const out = [];
  /** @type {Element|null} */
  let n = el;
  while (n && n.tagName !== 'BODY' && n.tagName !== 'HTML') {
    if (n.id) { out.unshift(`#${n.id}`); break; }
    let s = n.tagName.toLowerCase();
    const cls = [...n.classList].filter((c) => !c.startsWith('tw-'));
    if (cls.length) s += `.${cls.join('.')}`;
    const par = n.parentElement;
    if (par) {
      const same = [...par.children].filter((c) => c.tagName === n?.tagName);
      if (same.length > 1) s += `:nth-of-type(${same.indexOf(n) + 1})`;
    }
    out.unshift(s);
    n = par;
  }
  return out.join(' > ');
}

const STYLE = ['position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'margin', 'padding', 'fontSize', 'lineHeight', 'gap', 'zIndex', 'transform'];

/** 部品の特定と見た目の値（§2-3・§2-4・§3-2 の marks の1つ分。番号とメモは呼ぶ側） */
export function describe(el) {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const style = {};
  for (const k of STYLE) style[k] = cs[k];
  const par = el.parentElement;
  const ps = par ? getComputedStyle(par) : null;
  const own = el.getAttribute('data-ui');
  const nearEl = (own ? el.parentElement : el)?.closest('[data-ui]');
  return {
    type: 'part',
    ui: own || null,
    key: own ? el.getAttribute('data-ui-key') : null,
    path: cssPath(el),
    tag: el.tagName.toLowerCase(),
    cls: [...el.classList].filter((c) => !c.startsWith('tw-')),
    text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
    label: el.getAttribute('aria-label') || el.getAttribute('data-tip') || null,
    near: nearEl ? nearEl.getAttribute('data-ui') : null,
    rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
    style,
    parentStyle: ps ? { display: ps.display, flexDirection: ps.flexDirection, gap: ps.gap } : null,
    move: null,
    size: null,
    act: [],
  };
}

/** 下書きから部品を探し直す（ui＋key、無ければ道） */
export function findAgain(m) {
  try {
    if (m.ui) {
      const k = m.key ? `[data-ui-key="${CSS.escape(m.key)}"]` : '';
      const el = document.querySelector(`[data-ui="${CSS.escape(m.ui)}"]${k}`);
      if (el) return /** @type {HTMLElement} */ (el);
    }
    return m.path ? /** @type {HTMLElement|null} */ (document.querySelector(m.path)) : null;
  } catch { return null; }
}

/** 画面の大きさ・安全な余白・流した位置・見た目の設定（§3-2 の view） */
export function viewInfo(settings) {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  probe.setAttribute('data-tweak', '1');
  document.body.appendChild(probe);
  const ps = getComputedStyle(probe);
  const safe = { top: Math.round(parseFloat(ps.paddingTop) || 0), bottom: Math.round(parseFloat(ps.paddingBottom) || 0) };
  probe.remove();
  const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--clip-gap')) || 0;
  const s = settings || {};
  return {
    w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1,
    standalone: /** @type {any} */ (navigator).standalone === true,
    safe, clipGap: gap,
    scroll: { app: Math.round(document.getElementById('app')?.scrollTop || 0), win: Math.round(window.scrollY) },
    look: { font: s.font ?? null, size: s.size ?? null, accent: s.accent ?? null, bg: s.bg ?? null },
  };
}
