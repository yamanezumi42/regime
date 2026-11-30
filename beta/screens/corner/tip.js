// @ts-check
// 長押しで名前の吹き出し（2026-12-01 本人の決まりの例外：アイコンの長押しの吹き出しは出す）。
// aria-label を持つボタン・リンク・印が対象。長押しで動く物（data-hold・data-notip）と、つまみ（.ed-grip）・入力欄は除く。
const MS = 500;

export function wireTips() {
  let t = 0;
  let x0 = 0;
  let y0 = 0;
  let shown = 0;
  /** @type {HTMLElement | null} */
  let bubble = null;
  const hide = () => { if (bubble) { bubble.remove(); bubble = null; } };
  const target = (e) => {
    const n = /** @type {HTMLElement} */ (e.target).closest?.('[aria-label]');
    if (!n || n.closest('[data-hold],[data-notip],.ed-grip') || /^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) return null;
    return /** @type {HTMLElement} */ (n);
  };
  document.addEventListener('pointerdown', (e) => {
    clearTimeout(t);
    hide();
    const n = target(e);
    if (!n) return;
    x0 = e.clientX; y0 = e.clientY;
    t = window.setTimeout(() => show(n), MS);
  }, true);
  document.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(t); }, true);
  ['pointerup', 'pointercancel'].forEach((k) => document.addEventListener(k, () => {
    clearTimeout(t);
    if (bubble) window.setTimeout(hide, 1200);
  }, true));
  // 吹き出しを出した長押しは、押した扱いにしない
  document.addEventListener('click', (e) => {
    if (shown && Date.now() - shown < 1500) { shown = 0; e.stopPropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener('contextmenu', (e) => { if (target(e)) e.preventDefault(); });

  function show(n) {
    hide();
    const label = n.getAttribute('aria-label') || '';
    if (!label || !n.isConnected) return;
    shown = Date.now();
    bubble = document.createElement('div');
    bubble.className = 'tip';
    bubble.textContent = label;
    document.body.appendChild(bubble);
    const r = n.getBoundingClientRect();
    const b = bubble.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2));
    const top = r.top - b.height - 8 >= 8 ? r.top - b.height - 8 : r.bottom + 8;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
  }
}
