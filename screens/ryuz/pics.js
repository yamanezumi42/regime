// @ts-check
// リュズの絵・見た目・言葉を読む所と、置く箱（実行の画面 ryuz.js とホーム perch.js が使う）。

const FILES = ['a', 'b', 'ok', 'ng'];

/** 見た目（1回だけ読む） */
export const css = () => new Promise((res, rej) => {
  if (document.getElementById('ryuz-css')) { res(0); return; }
  const l = document.createElement('link');
  l.id = 'ryuz-css'; l.rel = 'stylesheet'; l.href = 'screens/ryuz/ryuz.css';
  l.onload = () => res(0);
  l.onerror = () => { l.remove(); rej(new Error('ryuz.css')); };
  document.head.append(l);
});

/** 1つの動きの絵4枚を読み、描ける所まで用意する（1枚でも読めなければ失敗） */
export async function loadPics(kind) {
  const layer = document.createElement('div');
  layer.className = 'rz-pics';
  /** @type {any} */
  const set = { layer };
  await Promise.all(FILES.map((f) => {
    const im = new Image();
    im.alt = ''; im.draggable = false; im.decoding = 'sync';
    im.style.opacity = '0';
    im.src = `img/ryuz/${kind}_${f}.webp`;
    set[f] = im;
    layer.append(im);
    return im.decode();
  }));
  return set;
}

/** @type {any} */
let words = null;
/** 言葉（data/ryuz.json）。読めなければ失敗（次に呼んだ時にもう一度読む） */
export async function loadWords() {
  if (!words) words = await fetch('data/ryuz.json').then((r) => r.json());
  return words;
}

/** 吹き出しと絵の箱（押せない・読み上げない） */
export function makeBox() {
  const box = document.createElement('div');
  box.className = 'rz';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<div class="rz-say"></div><div class="rz-fig"><div class="rz-back"></div><div class="rz-body"></div><div class="rz-front"></div></div>';
  const q = (/** @type {string} */ s) => /** @type {HTMLElement} */ (box.querySelector(s));
  return { box, q };
}
