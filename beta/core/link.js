// @ts-check
// 行のリンクの開き先（2026-12-01 18:40 本人：自動で開かず、印を1回押すと YouTube アプリで開く）。
// YouTube の動画（youtu.be / youtube.com/watch / shorts / live）は youtube:// で直接アプリへ。それ以外は null（https のまま開く）。

const ID = /^[A-Za-z0-9_-]{6,20}$/;

/**
 * @param {string} url
 * @returns {string|null} YouTube アプリで開く URL（YouTube の動画でなければ null）
 */
export function youtubeApp(url) {
  let u;
  try { u = new URL(String(url || '')); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.split('/')[1] || '';
  else if (host === 'youtube.com') {
    const p = u.pathname.split('/');
    if (p[1] === 'watch') id = u.searchParams.get('v') || '';
    else if (p[1] === 'shorts' || p[1] === 'live' || p[1] === 'embed') id = p[2] || '';
  }
  if (!ID.test(id)) return null;
  const t = (u.searchParams.get('t') || u.searchParams.get('start') || '').replace(/[^0-9hms]/g, '');
  return `youtube://www.youtube.com/watch?v=${id}${t ? `&t=${t}` : ''}`;
}
