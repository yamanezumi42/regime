// @ts-check
// 部品：中断の理由（SPEC §3-21 の L・§6-3 の run.quit）。長押しで終えた直後に4つを出し、ワンタップで記録へ。
// 押さなければ数秒で閉じる（何も残さない）。初めの値は切（registry.json）。

export const WHY = [
  { id: 'meal', name: 'ご飯', svg: '<path d="M3 11h18a9 9 0 0 1-18 0zM7 21h10v-2H7z"/><path d="M8 3h1.6v6H8zm3.2 0h1.6v6h-1.6zm3.2 0H16v6h-1.6z"/>' },
  { id: 'tired', name: '疲れ', svg: '<path d="M3 7h16v3h2v4h-2v3H3zm2 2v6h4V9z" fill-rule="evenodd"/>' },
  { id: 'plan', name: '予定変更', svg: '<path d="M7 2h2v2h6V2h2v2h3v8h-2V9H6v10h6v2H4V4h3z"/><path d="M15 14h4.2l-1.6-1.6 1.4-1.4 4 4-4 4-1.4-1.4 1.6-1.6H15z"/>' },
  { id: 'other', name: 'その他', svg: '<circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/>' },
];
export const CLOSE_MS = 6000;

/** 押した理由 → 記録に足す出来事 */
export const reasonEvent = (id) => ({ part: 'reason', why: id });

/** @type {any} */
let ctx = null;
let timer = 0;

export default {
  id: 'reason',
  start(c) { ctx = c; },
  /** @param {string} slot @param {HTMLElement} el @param {{ close: () => void }} args */
  mount(slot, el, args) {
    el.classList.add('why');
    el.innerHTML = `<div class="why-box">${WHY.map((w) => `
      <button class="why-btn" data-why="${w.id}"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${w.svg}</svg><span>${w.name}</span></button>`).join('')}
      <i class="why-bar" style="--why-ms: ${CLOSE_MS}ms"></i></div>`;
    el.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement} */ (e.target).closest('[data-why]');
      if (b) { ctx?.record(reasonEvent(/** @type {HTMLElement} */ (b).dataset.why)); ctx?.send(); }
      args.close();
    });
    timer = window.setTimeout(args.close, CLOSE_MS);
  },
  unmount() { clearTimeout(timer); },
};
