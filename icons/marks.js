// @ts-check
// 新しい見た目の印（2027-01-01）。S＝単色の印（数字の横・赤い小さい印など、小さくて形だけ分かればよい所。手描きの線・currentColor）。
// E＝ボタンの主役になる印の絵（真ちゅう・革・木・2027-01-02 本人。元と作り方＝見本/絵/印/）。E_ON を false にすると全部 S に戻る。
// 前からある塗りの印は icons.js。新しい部品（ui/kit.js）はこちらを使う。
const V = (p, k = 2.6) => `<svg class="mk" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const F = 'fill="currentColor"';
/** @type {Record<string, string>} */
const S = {
  niku: '<svg class="mk" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="5" cy="11" rx="2.3" ry="2.9"/><ellipse cx="9.4" cy="6.4" rx="2.4" ry="3.1"/><ellipse cx="14.6" cy="6.4" rx="2.4" ry="3.1"/><ellipse cx="19" cy="11" rx="2.3" ry="2.9"/><path d="M12 11.5c3 0 6 3.4 6 6 0 2-1.5 3-3.2 2.7-1-.2-1.9-.5-2.8-.5s-1.8.3-2.8.5C7.5 20.5 6 19.5 6 17.500c0-2.6 3-6 6-6z"/></svg>',
  play: V(`<path d="M8 5.500l10.5 6.500L8 18.500z" ${F}/>`, 2.4), x: V('<path d="M6 5.800q5.500 6.700 12.200 12.200M18 6q-6.800 5.300-12.100 12.100"/>', 3.4), ok: V('<path d="M5 12.800q2.700 1.900 4.700 5.100Q13.200 11.300 19.200 6.600"/>', 3.6), tasu: V('<path d="M12.200 4.900q-.5 7 .1 14.200M4.900 12.200q7-.6 14.200-.1"/>', 3.2), mae: V('<path d="M15.300 5Q11 8 8 12.100q3.400 3.700 7 6.900"/>', 3.5), ato: V('<path d="M8.700 5Q13 8 16 12.100q-3.400 3.700-7 6.900"/>', 3.5), migi: V('<path d="M3 12.400q8-1 16.500-.3M14.300 6q2.300 3.500 5.800 6-3.500 2.400-6 6"/>', 2.8),
  haguruma: V('<circle cx="12" cy="12" r="3.6"/><path d="M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3M5.3 5.300l2.1 2.100M16.6 16.600l2.1 2.100M18.7 5.300l-2.1 2.100M7.4 16.600l-2.1 2.1" stroke-width="3.2"/>', 2.2),
  ie: V(`<path d="M3 12L12 4l9 8"/><path d="M6 11v9h12v-9" ${F}/>`, 2.4), task: V('<path d="M3.5 6.500l2 2 3.5-4M3.5 16.500l2 2 3.5-4M13 7h8M13 17h8"/>', 2.8), isu: V(`<path d="M6 11V8a3 3 0 013-3h6a3 3 0 013 3v3" /><path d="M3 11.500a2 2 0 013.5 1.300V14h11v-1.200a2 2 0 013.5-1.300V18H3zM5.5 18v2M18.5 18v2" ${F}/>`, 2.2), koyomi: V('<rect x="3.5" y="5" width="17" height="15.5" rx="4"/><path d="M8 2.800v4M16 2.800v4M4 10.500h16"/><path d="M8 15h.01M12 15h.01M16 15h.01" stroke-width="3"/>', 2.4),
  tokei: V('<path d="M11.600 3.100c5.200-.3 9.300 3.500 9.400 8.700.1 5.200-3.800 9.200-8.900 9.200-5.200 0-9.200-3.900-9.100-9.100.1-4.600 3.600-8.500 8.600-8.800z"/><path d="M12 6.800q-.3 2.700 0 5.300 2 1 3.900 2.500"/>'), hata: V(`<path d="M6.300 21Q5.600 12 6 3.500"/><path d="M6 4.600q6 1 12-.2-1.900 1.800-2.800 4.100 1.300 2 3 4.100-6-.9-12 .1z" ${F}/>`, 2.4), masu: V(`<g ${F}><rect x="3" y="3.3" width="8" height="7.7" rx="2.6" transform="rotate(-3 7 7)"/><rect x="13.2" y="3" width="7.800" height="8" rx="2.3" transform="rotate(3 17 7)"/><rect x="3.200" y="13" width="7.800" height="8" rx="2.300" transform="rotate(2 7 17)"/><rect x="13" y="13.200" width="8" height="7.800" rx="2.700" transform="rotate(-3 17 17)"/></g>`, 1.6),
  hi: V(`<circle cx="12" cy="12" r="4.5" ${F}/><path d="M12 1.500v3M12 19.500v3M1.5 12h3M19.5 12h3M4.6 4.600l2 2M17.4 17.400l2 2M19.4 4.600l-2 2M6.6 17.400l-2 2"/>`, 2.4), tuki: V(`<path d="M15 3a9.5 9.5 0 106 14A8 8 0 0115 3z" ${F}/>`, 1.6), tome: V('<path d="M8 5.500v13M16 5.500v13"/>', 5), owari: V(`<rect x="6.5" y="6.5" width="11" height="11" rx="2" ${F}/>`, 2), oto: V(`<path d="M4 10v4h4l5 4V6L8 10z" ${F}/><path d="M16.5 9a4.5 4.5 0 010 6M19 6.500a8.5 8.5 0 010 11"/>`, 2.2), nashi: V(`<path d="M4 10v4h4l5 4V6L8 10z" ${F}/><path d="M17 9.500l5 5M22 9.500l-5 5"/>`, 2.2),
  s_letter: V('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7.500l8 6 8-6"/>', 2.6), s_gear: V('<circle cx="12" cy="12" r="4"/><path d="M12 2.500v4M12 17.500v4M2.5 12h4M17.5 12h4M5.3 5.300l2.7 2.700M16 16l2.7 2.700M18.7 5.300L16 8M8 16l-2.7 2.7" stroke-width="3.4"/>', 2.6), s_flower: V(`<g ${F}><circle cx="12" cy="6.5" r="3.3"/><circle cx="17.3" cy="10.3" r="3.3"/><circle cx="15.3" cy="16.5" r="3.3"/><circle cx="8.7" cy="16.5" r="3.3"/><circle cx="6.7" cy="10.3" r="3.3"/></g>`, .5),
  haato: V(`<path d="M12 20C5 15 3 11.5 3 8.500A4.5 4.5 0 0112 7a4.5 4.5 0 019 1.500c0 3-2 6.5-9 11.500z" ${F}/>`, 1.6), pen: V(`<path d="M4 20l1-5L16 4l4 4L9 19z" ${F}/>`, 2),
  mic: V('<rect x="8.500" y="2.500" width="7" height="11" rx="3.500"/><path d="M5 11.500a7 7 0 0014 0M12 18.500v3"/>', 2.4), chuui: V('<path d="M12 3.500L2.500 20h19zM12 10v4M12 17h.01"/>', 2.4),
  sute: V('<path d="M4 6.500h16M9.5 6V3h5v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>', 2.2), me: V('<path d="M4 4l16 16M9.5 6A10 10 0 0112 5.700c5 0 8.5 3.8 10 6.300a15 15 0 01-3 3.600M6 8.300A15 15 0 002 12c1.5 2.5 5 6.3 10 6.3 1 0 2-.2 2.9-.5"/>', 2.4), kaeru: V('<path d="M4 8h14M14.5 4L18.5 8l-4 4M20 16H6M9.5 12l-4 4 4 4"/>', 2.6), ugoku: V('<path d="M12 2.500v19M2.5 12h19M9 5.500l3-3 3 3M9 18.500l3 3 3-3M5.5 9l-3 3 3 3M18.5 9l3 3-3 3"/>', 2.2), kin: V('<path d="M8 12h8M6.5 7.500v9M17.5 7.500v9M3 10v4M21 10v4"/>', 3.2), copy: V('<path d="M8.500 8.500h11v11h-11zM5 15.500v-11h11"/>', 2.4), okuru: V('<path d="M12 16V4M7 8.500l5-5 5 5M5 20.500h14"/>', 2.8), tori: V('<path d="M19.500 12a7.500 7.500 0 11-2.500-5.600M17.500 2.500v4.500H13"/>', 2.6), ato2: V('<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>', 2),
};

const E_ON = true;
const e = (names, at = (n) => `img/mark/${n}.webp`) => Object.fromEntries(names.split(' ').map((n) => [n, at(n)]));
/** 印の名前 → 絵の住所。家・いす・ダンベル・時計・旗・日の出・元に戻すは前からある絵を使う @type {Record<string, string>} */
const E = { ...e('play tome owari x tasu haguruma kaeru ugoku ok oto tuki sute me pen mae ato copy okuru tori masu mic chuui'),
  ie: 'img/icon/tab_home.webp', isu: 'img/icon/tab_heya.webp', kin: 'img/icon/kintore.webp',
  tokei: 'img/icon/jikan.webp', hata: 'img/icon/hajimeru.webp', hi: 'img/icon/asa.webp', modosu: 'img/icon/saisho.webp' };
/** いつもボタンの主役なので mark() でも絵にする物（ほかは、小さい所では単色・ボタンでは絵） */
const MAIN = new Set('play tome owari x haguruma ugoku pen sute me copy okuru tori ie isu mae ato tokei hata hi modosu me oto masu mic chuui'.split(' '));
// 先に読んでおく（押した時や画面が替わった時に、絵だけ遅れて出ないように。離すと消えるので持っておく）
const ready = E_ON && typeof Image !== 'undefined' ? Object.values(E).map((src) => Object.assign(new Image(), { src })) : [];

/** ボタンに置く印：絵がある物は絵、無い物は単色 @param {string} name */
export const face = (name) => (ready.length && E[name] ? `<img class="mk-p" src="${E[name]}" alt="" draggable="false" decoding="sync">` : S[name] || '');
/** 印 @param {string} name */
export const mark = (name) => (MAIN.has(name) ? face(name) : S[name] || '');
