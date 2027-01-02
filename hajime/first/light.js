// @ts-check
// 始まりのお話の「始まる前」：まっ暗な画面のまん中に、青緑の光が1つ。押すと少し明るくなる（続きは段3）。

/** @param {HTMLElement} el */
export function mountLight(el) {
  el.innerHTML = '<button class="fi-light" type="button" aria-label="光"><i></i><b></b></button>';
  const b = /** @type {HTMLElement} */ (el.querySelector('.fi-light'));
  b.addEventListener('click', () => b.classList.add('on'));
}
