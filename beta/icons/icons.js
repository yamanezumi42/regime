// @ts-check
// 自作の単色アイコン（viewBox 0 0 24 24・currentColor）。絵文字は使わない。
const P = {
  play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/>',
  pause: '<rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/>',
  prev: '<rect x="5" y="5" width="2.6" height="14" rx="1"/><path d="M19 6.2v11.6a.9.9 0 0 1-1.4.75L9.3 12.75a.9.9 0 0 1 0-1.5l8.3-5.8A.9.9 0 0 1 19 6.2z"/>',
  next: '<rect x="16.4" y="5" width="2.6" height="14" rx="1"/><path d="M5 6.2v11.6a.9.9 0 0 0 1.4.75l8.3-5.8a.9.9 0 0 0 0-1.5L6.4 5.45A.9.9 0 0 0 5 6.2z"/>',
  skip: '<path d="M3 6.5v11a.8.8 0 0 0 1.25.66L11 13.2v4.3a.8.8 0 0 0 1.25.66l8.2-5.5a.8.8 0 0 0 0-1.32l-8.2-5.5A.8.8 0 0 0 11 6.5v4.3L4.25 5.84A.8.8 0 0 0 3 6.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  home: '<path d="M12 3.2 2.8 11h2.7v9h5v-5.5h3V20h5v-9h2.7z"/>',
  flag: '<path d="M6 3h1.8v18H6z"/><path d="M8.6 4h10.2l-2.6 4.2 2.6 4.3H8.6z"/>',
  flask: '<path d="M9 2.5h6v1.8h-1.1v5.1l5.6 9.3A2 2 0 0 1 17.8 21.5H6.2a2 2 0 0 1-1.7-2.8l5.6-9.3V4.3H9z"/>',
  alert: '<path d="M12 2.8 1.6 20.6h20.8zM11 9h2v6h-2zm0 7.6h2v2h-2z"/>',
  arrow: '<path d="M4 11h11.2l-4.6-4.6L12 5l7 7-7 7-1.4-1.4 4.6-4.6H4z"/>',
  back: '<path d="M20 11H8.8l4.6-4.6L12 5l-7 7 7 7 1.4-1.4L8.8 13H20z"/>',
};

/** @param {keyof typeof P} name */
export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[name] || ''}</svg>`;
}
