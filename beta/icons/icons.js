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
  gear: '<path d="M10.3 2h3.4l.5 2.6 1.6.9 2.5-.9 1.7 2.9-2 1.8v1.8l2 1.8-1.7 2.9-2.5-.9-1.6.9-.5 2.6h-3.4l-.5-2.6-1.6-.9-2.5.9-1.7-2.9 2-1.8V9.3l-2-1.8 1.7-2.9 2.5.9 1.6-.9zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" fill-rule="evenodd" transform="translate(0 .4)"/>',
  upload: '<path d="M12 3 6.5 8.5l1.4 1.4L11 6.8V16h2V6.8l3.1 3.1 1.4-1.4z"/><path d="M4 15h2v4h12v-4h2v6H4z"/>',
  key: '<path d="M8 6.5a5.5 5.5 0 0 1 10.6 2.1 5.5 5.5 0 0 1-7 5.3l-1.6 1.6H8v2H6v2H3v-3l5.4-5.4A5.5 5.5 0 0 1 8 6.5zm7 .5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" fill-rule="evenodd"/>',
  trash: '<path d="M9 3h6l1 1.5h4V6.5H4V4.5h4zM5.5 8h13l-1 13h-11z"/>',
  check: '<path d="M9.5 16.2 5 11.7l-1.4 1.4 5.9 5.9L20.4 8.1 19 6.7z"/>',
  sound: '<path d="M4 9h3.5L12 4.8v14.4L7.5 15H4z"/><path d="M15 8.3a5 5 0 0 1 0 7.4l-1.2-1.3a3.3 3.3 0 0 0 0-4.8zM17.6 5.5a9 9 0 0 1 0 13l-1.2-1.3a7.2 7.2 0 0 0 0-10.4z"/>',
  voice: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11h1.8a4.7 4.7 0 0 0 9.4 0h1.8a6.5 6.5 0 0 1-5.6 6.4V21h-1.8v-3.6A6.5 6.5 0 0 1 5.5 11z"/>',
  calendar: '<path d="M7 2h2v2h6V2h2v2h3v17H4V4h3zm-1 7v10h12V9zm2 2h3v3H8z"/>',
  chart: '<path d="M4 20h16v1.8H4z"/><rect x="5" y="11" width="3.2" height="7.5" rx=".6"/><rect x="10.4" y="6" width="3.2" height="12.5" rx=".6"/><rect x="15.8" y="13.5" width="3.2" height="5" rx=".6"/>',
  dots: '<circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/>',
  grip: '<rect x="4" y="6.2" width="16" height="2" rx="1"/><rect x="4" y="11" width="16" height="2" rx="1"/><rect x="4" y="15.8" width="16" height="2" rx="1"/>',
  moon: '<path d="M14.5 3.2A8.8 8.8 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2z"/>',
  plus: '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"/>',
  minus: '<path d="M4 11h16v2H4z"/>',
  copy: '<path d="M8 3h11v13h-2V5H8z"/><path d="M5 7h10v14H5zm2 2v10h6V9z" fill-rule="evenodd"/>',
  link: '<path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0z"/><path d="M7.4 11.3 5.6 13a3.5 3.5 0 0 0 5 5l1.7-1.8 1.4 1.4-1.7 1.8a5.5 5.5 0 0 1-7.8-7.8l1.8-1.7zm9.2 1.4 1.8-1.7a3.5 3.5 0 0 0-5-5l-1.7 1.8-1.4-1.4 1.7-1.8a5.5 5.5 0 0 1 7.8 7.8l-1.8 1.7z"/>',
  history: '<path d="M12 3a9 9 0 1 1-8.5 6h2.2A7 7 0 1 0 12 5a7 7 0 0 0-5 2.1L9 9H3V3l2.6 2.6A9 9 0 0 1 12 3z"/><path d="M11 7.5h2v4.1l3.2 1.9-1 1.7-4.2-2.5z"/>',
  image: '<path d="M3 4h18v16H3zm2 2v9.5l4-4 3.5 3.5 2.5-2.5 4 4V6zm10.5 1.5a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z" fill-rule="evenodd"/>',
  undo: '<path d="M9 5 3 10.5 9 16v-3.8h5a4.5 4.5 0 0 1 0 9h-2v2h2a6.5 6.5 0 0 0 0-13H9z"/>',
  pencil: '<path d="M15.2 4.3 19.7 8.8 8.5 20H4v-4.5zM16.6 2.9l1.4-1.4a1 1 0 0 1 1.4 0l3.1 3.1a1 1 0 0 1 0 1.4l-1.4 1.4z"/>',
  folder: '<path d="M3 5h7l2 2h9v12H3z"/>',
  close: '<path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"/>',
  dumbbell: '<rect x="1.5" y="8.5" width="3" height="7" rx="1"/><rect x="4.5" y="6" width="3.5" height="12" rx="1"/><rect x="8" y="10.8" width="8" height="2.4"/><rect x="16" y="6" width="3.5" height="12" rx="1"/><rect x="19.5" y="8.5" width="3" height="7" rx="1"/>',
  tablet: '<path d="M5 2.5h14a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 20V4A1.5 1.5 0 0 1 5 2.5zm.5 2v14h13v-14zm6.5 15a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z" fill-rule="evenodd"/>',
  bell: '<path d="M12 2.5a1.5 1.5 0 0 1 1.5 1.5v.7A6.5 6.5 0 0 1 18.5 11v4.2l2 2.3v1.5h-17v-1.5l2-2.3V11a6.5 6.5 0 0 1 5-6.3V4A1.5 1.5 0 0 1 12 2.5zM9.6 20h4.8a2.4 2.4 0 0 1-4.8 0z"/>',
  send: '<path d="M2.5 20.5 22 12 2.5 3.5 2.5 10l13 2-13 2z"/>',
  text: '<path d="M4 4h16v3.5h-2V6h-5v12h2v2H9v-2h2V6H6v1.5H4z"/>',
};

/** @param {keyof typeof P} name */
export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[name] || ''}</svg>`;
}
