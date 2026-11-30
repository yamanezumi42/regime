// @ts-check
// 長押しで名前の吹き出し（2026-12-01 本人の決まりの例外：アイコンの長押しの吹き出しは出す）。
// aria-label を持つボタン・リンク・印と、data-tip を持つ欄（設定の欄・並べ替えのつまみ）が対象。
// 吹き出しは名前（data-tipname か aria-label）＋何に使うか1行（data-tip）。2026-12-01b 本人「名前だけでは分からない」。
// 長押しで動く物（data-hold・data-notip）と入力欄は除く。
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
    const tg = /** @type {HTMLElement} */ (e.target);
    if (/^(INPUT|SELECT|TEXTAREA|OPTION)$/.test(tg.tagName || '')) return null;
    const n = tg.closest?.('[data-tip],[aria-label]');
    if (!n || n.closest('[data-hold],[data-notip]') || /^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) return null;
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
    if (bubble) { const b = bubble; window.setTimeout(() => { if (bubble === b) hide(); }, b.dataset.long ? 2600 : 1400); }
  }, true));
  // 吹き出しを出した長押しは、押した扱いにしない
  document.addEventListener('click', (e) => {
    if (shown && Date.now() - shown < 1500) { shown = 0; e.stopPropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener('contextmenu', (e) => { if (target(e)) e.preventDefault(); });

  function show(n) {
    hide();
    const label = n.dataset.tipname || n.getAttribute('aria-label') || n.querySelector('.set-name, .ed-mname')?.textContent?.trim() || '';
    const desc = n.dataset.tip || '';
    if (!(label || desc) || !n.isConnected) return;
    shown = Date.now();
    bubble = document.createElement('div');
    bubble.className = 'tip';
    const b1 = document.createElement('b');
    b1.textContent = label;
    if (label) bubble.appendChild(b1);
    if (desc) {
      const p = document.createElement('span');
      p.textContent = desc;
      bubble.appendChild(p);
      bubble.dataset.long = '1';
    }
    document.body.appendChild(bubble);
    const r = n.getBoundingClientRect();
    const b = bubble.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2));
    const top = r.top - b.height - 8 >= 8 ? r.top - b.height - 8 : r.bottom + 8;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
  }
}
