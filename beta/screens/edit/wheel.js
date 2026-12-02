// @ts-check
// 編集のダイヤル：色・分・秒の輪（色は時間の左。まとまりは色だけ）。指で回すと慣性で回り、目盛りにピタッと止まる（scroll-snap）。
// 1目盛りごとに「トントン」：iOS 18 以降の Safari の <input type="checkbox" switch> を切り替えた時の軽い振動を使う。
// 効かない端末でも音では代えない（2026-12-01 本人）。

export const ROW = 48;           // 1目盛りの高さ（edit.css の .et-col div と同じ）
const MAX_MIN = 99;

const pad = (v) => String(v).padStart(2, '0');

/**
 * @param {string} id @param {number} sec @param {string | null} color 今の色（null＝親から引き継ぐ）
 * @param {(string | null)[] | null} list 色の輪に並べる色（中の null＝引き継ぐ。輪だけ）。list が null＝秒の輪だけ（選ぶ行の数え下げ）
 * @param {boolean} time 時間の輪も出す（まとまりは色だけ）
 */
export function wheelHtml(id, sec, color, list, time = true) {
  const m = Math.min(MAX_MIN, Math.floor(sec / 60)), s = sec % 60;
  const col = (key, n, v, f, extra = '') => `<div class="et-col" data-col="${key}" data-v="${v}"${extra}>${
    Array.from({ length: n }, (_, i) => `<div>${f(i)}</div>`).join('')}</div>`;
  const sw = (i) => (list[i] ? `<span class="et-sw" style="background:var(--c-${list[i]})"></span>` : '<span class="et-sw is-inherit"></span>');
  if (!list) return `<div class="et-wheel" data-wh="${id}">${col('s', 60, Math.min(59, sec), String)}<span class="et-unit">秒</span></div>`; // 秒だけの輪
  const c = Math.max(0, list.indexOf(color ?? null));
  return `<div class="et-wheel" data-wh="${id}">
    ${col('c', list.length, c, sw, ` data-list="${list.map((x) => x || '').join(',')}"`)}${time ? `
    ${col('m', MAX_MIN + 1, m, String)}<span class="et-unit">分</span>
    ${col('s', 60, s, pad)}<span class="et-unit">秒</span>` : ''}
  </div>`;
}

let lastTick = 0;
/** @type {(() => void) | null} */
let onTick = null;
/** 振動が効かない時の代わり。2026-12-01 本人の決定＝音は入れない（ここには何もつながない） */
export function setTickFallback(fn) { onTick = fn; }

/**
 * トントン：switch の付いたチェックボックスを、ラベル経由で切り替える（iOS 18 以降の Safari の軽い振動）。
 * 4版目は実機で出なかった。候補の原因＝scroll の中で呼んでいた（指の操作の中ではない）・使い回しの部品を画面の外に置いていた。
 * 5版目：指が触れている間は touchmove（指の操作の中）で呼ぶ・毎回作って head に入れ、押して、すぐ外す。
 */
function tick() {
  const now = performance.now();
  if (now - lastTick < 35) return;
  lastTick = now;
  const lab = document.createElement('label');
  lab.className = 'et-hap';
  lab.setAttribute('aria-hidden', 'true');
  const inp = document.createElement('input');
  inp.type = 'checkbox';
  inp.setAttribute('switch', '');
  inp.tabIndex = -1;
  lab.appendChild(inp);
  document.head.appendChild(lab);   // #app の外（押した扱いが画面の操作に混ざらない）
  lab.click();
  lab.remove();
  if (onTick) onTick();
}

/**
 * 描いた後に輪を動くようにする。回るたびに onChange(id, 秒, 色の番号 or undefined, 回した輪 'c'|'m'|'s')。
 * 値は scroll で追い、トントンは指が触れている間は touchmove・離した後の慣性は scroll で鳴らす（1目盛りに1回）。
 * @param {HTMLElement} root @param {(id:string, sec:number, color:string|null, key:string) => void} onChange
 */
export function mountWheels(root, onChange) {
  for (const w of root.querySelectorAll('.et-wheel')) {
    const el = /** @type {HTMLElement} */ (w);
    const cols = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.et-col')]);
    const idx = cols.map((c) => Number(c.dataset.v) || 0);
    const tk = [...idx];
    cols.forEach((c, k) => {
      let down = false;
      c.scrollTop = idx[k] * ROW;
      mark(c, idx[k]);
      const at = () => Math.max(0, Math.min(c.children.length - 1, Math.round(c.scrollTop / ROW)));
      const buzz = () => { const i = at(); if (i !== tk[k]) { tk[k] = i; tick(); } };
      c.addEventListener('touchstart', () => { down = true; }, { passive: true });
      c.addEventListener('touchmove', buzz, { passive: true });
      c.addEventListener('touchend', () => { buzz(); down = false; }, { passive: true });
      c.addEventListener('touchcancel', () => { down = false; }, { passive: true });
      c.addEventListener('scroll', () => {
        const i = at();
        if (!down) buzz();
        if (i === idx[k]) return;
        idx[k] = i;
        mark(c, i);
        const v = (key) => { const j = cols.findIndex((x) => x.dataset.col === key); return j < 0 ? 0 : idx[j]; };
        const cc = cols.find((x) => x.dataset.col === 'c');
        const color = cc ? (String(cc.dataset.list || '').split(',')[v('c')] || null) : null;
        onChange(el.dataset.wh || '', v('m') * 60 + v('s'), color, c.dataset.col || '');
      }, { passive: true });
    });
  }
}
function mark(col, i) {
  col.querySelector('.is-on')?.classList.remove('is-on');
  col.children[i]?.classList.add('is-on');
}
