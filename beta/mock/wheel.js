// @ts-check
// 見本のダイヤル：色・分・秒の輪（色は時間の左。まとまりは色だけ）。指で回すと慣性で回り、目盛りにピタッと止まる（scroll-snap）。
// 1目盛りごとに「トントン」：iOS 18 以降の Safari の <input type="checkbox" switch> を切り替えた時の軽い振動を使う。
// 効かない端末でも音では代えない（2026-12-01 本人）。

export const ROW = 48;           // 1目盛りの高さ（edit.css の .mk-col div と同じ）
const MAX_MIN = 99;

const pad = (v) => String(v).padStart(2, '0');

/** 色の見本（base.css の変数。色相の順＝補色は6つ離れる） */
export const COLORS = ['--c-warn', '--c-c8', '--c-accent', '--c-c13', '--c-good', '--c-c6', '--c-c10', '--c-c3', '--c-c15', '--c-c4', '--c-c12', '--c-c1'];

/**
 * @param {string} id @param {number} sec @param {number | undefined} color 色の番号（無し＝親から引き継ぐ）
 * @param {boolean} time 時間の輪も出す（まとまりは色だけ）
 */
export function wheelHtml(id, sec, color, time = true) {
  const m = Math.min(MAX_MIN, Math.floor(sec / 60)), s = sec % 60;
  const col = (key, n, v, f) => `<div class="mk-col" data-col="${key}" data-v="${v}">${
    Array.from({ length: n }, (_, i) => `<div>${f(i)}</div>`).join('')}</div>`;
  // 色の輪：一番上＝引き継ぐ（輪だけ）、その下に12色
  const sw = (i) => (i ? `<span class="mk-sw" style="background:var(${COLORS[i - 1]})"></span>` : '<span class="mk-sw is-inherit"></span>');
  const c = color === undefined || color === null ? 0 : color + 1;
  return `<div class="mk-wheel" data-wh="${id}">
    ${col('c', COLORS.length + 1, c, sw)}${time ? `
    ${col('m', MAX_MIN + 1, m, String)}<span class="mk-unit">分</span>
    ${col('s', 60, s, pad)}<span class="mk-unit">秒</span>` : ''}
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
  lab.className = 'mk-hap';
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
 * @param {HTMLElement} root @param {(id:string, sec:number, color:number|undefined, key:string) => void} onChange
 */
export function mountWheels(root, onChange) {
  for (const w of root.querySelectorAll('.mk-wheel')) {
    const el = /** @type {HTMLElement} */ (w);
    const cols = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.mk-col')]);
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
        onChange(el.dataset.wh || '', v('m') * 60 + v('s'), v('c') ? v('c') - 1 : undefined, c.dataset.col || '');
      }, { passive: true });
    });
  }
}
function mark(col, i) {
  col.querySelector('.is-on')?.classList.remove('is-on');
  col.children[i]?.classList.add('is-on');
}
