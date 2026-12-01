// @ts-check
// お知らせ（2026-12-01 10:34 本人）：起動時、前に開いた版より新しければ真ん中に「新しくなった所」。
// 右上のお知らせは今までの更新の履歴（新しい順）。計算は core/news.js、履歴は data/news.json（足すだけ）。
import { icon } from '../../icons/icons.js';
import { atLabel, history, lastSeen, popFor } from '../../core/news.js';

/** @type {Promise<any>|null} */
let cache = null;
/** data/news.json（読めなければ version.json の今の版だけ） */
export function loadNews(app) {
  if (!cache) {
    const v = app.version || {};
    const own = { schema: 1, versions: v.ver && (v.news || []).length ? [{ ver: v.ver, at: v.at, news: v.news }] : [] };
    cache = fetch('data/news.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : own))
      .then((d) => (d && Array.isArray(d.versions) ? d : own))
      .catch(() => own);
  }
  return cache;
}

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (news) => `<ul class="cn-news-list">${news.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;

/** 右上のお知らせの中身：一番上＝今の版の行（長押しで寸法）、その下に履歴 */
export function historyHtml(app, doc) {
  const v = app.version || {};
  const hist = history(doc, v.ver);
  const top = `<div class="cn-ver">${app.beta ? icon('flask') : ''}<span data-v="ver-at">${esc(v.label || '')}</span><span>${esc(v.ver || '')}</span></div>`;
  const first = hist[0] && hist[0].ver === v.ver ? hist.shift() : null;
  const rest = hist.map((e) => `<div class="cn-hist" data-ver="${esc(e.ver)}">
      <div class="cn-hist-at"><span>${esc(atLabel(e.at, e.ver))}</span><span>${esc(e.ver)}</span></div>${list(e.news)}</div>`).join('');
  return `${top}${first ? list(first.news) : ''}${rest}`;
}

/** 真ん中のカードを閉じる（ふわっと消す） */
function closePop(ov) {
  if (!ov.isConnected || ov.classList.contains('is-out')) return;
  ov.classList.add('is-out');
  setTimeout(() => ov.remove(), 180);
}

/** 真ん中のお知らせを出す */
export function showPop(items) {
  document.querySelectorAll('.cn-pop').forEach((n) => n.remove());
  const ov = document.createElement('div');
  ov.className = 'cn-pop';
  ov.innerHTML = `<div class="cn-pop-box" role="dialog" aria-label="新しくなった所">
    <div class="cn-head"><b>新しくなった所</b><button class="cn-x" data-close="1" aria-label="閉じる">${icon('close')}</button></div>
    ${items.map((e) => `<div class="cn-hist" data-ver="${esc(e.ver)}">
      <div class="cn-hist-at"><span>${esc(atLabel(e.at, e.ver))}</span><span>${esc(e.ver)}</span></div>${list(e.news)}</div>`).join('')}
  </div>`;
  ov.addEventListener('click', (e) => {
    const tg = /** @type {HTMLElement} */ (e.target);
    if (tg === ov || tg.closest('[data-close]')) closePop(ov);
  });
  document.body.appendChild(ov);
  return ov;
}

/**
 * 起動時：画面が決まったら（実行・始める画面の間は待つ）前に見た版と比べ、新しければ真ん中に出す。
 * 出した時・初めて開いた時は今の版を覚える（同じ版では二度出さない）。
 */
export function watchPop(app) {
  const cur = (app.version || {}).ver;
  const root = document.getElementById('app');
  if (!cur || !root) return;
  let done = false;
  const check = () => {
    const scr = root.dataset.screen || '';
    if (done || !scr || /^(run|start)$/.test(scr)) return;
    done = true;
    mo.disconnect();
    const seen = lastSeen(app.settings);
    loadNews(app).then((doc) => {
      const items = popFor(doc, seen, cur);
      app.settings.verSeen = cur;
      if (items) { app.settings.newsSeen = cur; showPop(items); }
      app.saveSettings();
      app.bus.emit('news.seen', cur);
    });
  };
  const mo = new MutationObserver(check);
  mo.observe(root, { attributes: true, attributeFilter: ['data-screen'] });
  check();
}
