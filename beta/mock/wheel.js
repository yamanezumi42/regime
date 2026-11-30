// @ts-check
// 見本の時間ダイヤル：分と秒の2列の輪。指で回すと慣性で回り、目盛りにピタッと止まる（scroll-snap）。
// 1目盛りごとに「トントン」：iOS 18 以降の Safari の <input type="checkbox" switch> を切り替えた時の軽い振動を使う。
// 効かない端末の代わりは onTick に音を渡せる作り（音は app/ports/audio.js 経由だけ。見本ではつながない）。

export const ROW = 48;           // 1目盛りの高さ（edit.css の .mk-col div と同じ）
const MAX_MIN = 99;

const pad = (v) => String(v).padStart(2, '0');

/** @param {string} id @param {number} sec */
export function wheelHtml(id, sec) {
  const m = Math.min(MAX_MIN, Math.floor(sec / 60)), s = sec % 60;
  const col = (key, n, v, f) => `<div class="mk-col" data-col="${key}" data-v="${v}">${
    Array.from({ length: n }, (_, i) => `<div>${f(i)}</div>`).join('')}</div>`;
  return `<div class="mk-wheel" data-wh="${id}">
    ${col('m', MAX_MIN + 1, m, String)}<span class="mk-unit">分</span>
    ${col('s', 60, s, pad)}<span class="mk-unit">秒</span>
  </div>`;
}

let hap = /** @type {HTMLLabelElement | null} */ (null);
let lastTick = 0;
/** @type {(() => void) | null} */
let onTick = null;
/** 振動が効かない時の代わり（例：audio.js の小さなカチッ）。見本では渡さない */
export function setTickFallback(fn) { onTick = fn; }

/** トントン：switch の付いたチェックボックスを、画面の外のラベル経由で切り替える */
function tick() {
  const now = performance.now();
  if (now - lastTick < 35) return;
  lastTick = now;
  if (!hap) {
    hap = document.createElement('label');
    hap.className = 'mk-hap';
    hap.setAttribute('aria-hidden', 'true');
    hap.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.appendChild(hap);   // #app の外（押した扱いが画面の操作に混ざらない）
  }
  hap.click();
  if (onTick) onTick();
}

/**
 * 描いた後に輪を動くようにする。回るたびに onChange(id, 秒)。
 * @param {HTMLElement} root @param {(id:string, sec:number) => void} onChange
 */
export function mountWheels(root, onChange) {
  for (const w of root.querySelectorAll('.mk-wheel')) {
    const el = /** @type {HTMLElement} */ (w);
    const cols = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.mk-col')]);
    const idx = cols.map((c) => Number(c.dataset.v) || 0);
    cols.forEach((c, k) => {
      c.scrollTop = idx[k] * ROW;
      mark(c, idx[k]);
      c.addEventListener('scroll', () => {
        const n = c.children.length;
        const i = Math.max(0, Math.min(n - 1, Math.round(c.scrollTop / ROW)));
        if (i === idx[k]) return;
        idx[k] = i;
        mark(c, i);
        tick();
        onChange(el.dataset.wh || '', idx[0] * 60 + idx[1]);
      }, { passive: true });
    });
  }
}

function mark(col, i) {
  col.querySelector('.is-on')?.classList.remove('is-on');
  col.children[i]?.classList.add('is-on');
}
