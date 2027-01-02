// @ts-check
// どこで開いたかを見分ける（初めての人用）。画面は触らない。
//   app＝ホーム画面のアイコンから ・ safari＝iPhone・iPad の Safari ・ inapp＝ほかのアプリの中（LINE など）・ android ・ pc

const IN_APP = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|Twitter|TikTok|musical_ly|BytedanceWebview|GSA\/|YJApp|KAKAOTALK|MicroMessenger|CriOS|FxiOS|EdgiOS|OPiOS|OPT\//;

/**
 * @param {{ ua: string, touch?: number, standalone?: boolean, asApp?: boolean }} o asApp＝住所に ?app=1（確かめ用）
 * @returns {{ at: 'app'|'safari'|'inapp'|'android'|'pc', os: 'ios'|'android'|'pc', line: boolean, safari: number }}
 *   safari＝Safari の版（UA の Version/。iOS の版は UA では 18 のまま動かないので使わない）。分からない時は 0
 */
export function whereIs({ ua, touch = 0, standalone = false, asApp = false }) {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  const android = !ios && /Android/.test(ua);
  const os = ios ? 'ios' : android ? 'android' : 'pc';
  const safari = ios ? Number((ua.match(/Version\/(\d+)/) || [])[1] || 0) : 0;
  const line = /\bLine\//.test(ua);
  const out = (at) => ({ at, os, line, safari });
  if (standalone || asApp) return out('app');
  if (ios) return out(IN_APP.test(ua) || !/Safari\//.test(ua) ? 'inapp' : 'safari');
  if (android) return out(IN_APP.test(ua) || /; wv\)/.test(ua) ? 'inapp' : 'android');
  return out('pc');
}
