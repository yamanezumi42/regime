// @ts-check
// 「連携」（設定の一番下・2027-01-01）：初めの1回と、困った時だけ見る物。下から出る板。
// 記録の置き場の鍵・通知の合言葉（notify.js）・未送信の合計（ヘッダーと同じ数）と断られた番号・試しに送る・取り直す・部品の入/切・声の確かめ・試し版の印。
// 鍵は入れた後は伏せ字だけ出す。値そのものは画面に戻さない（コピーのボタンはクリップボードへ写すだけ・2026-12-22 本人）。
// 送る仕組みはここには無い（数と、最後の通信の番号を出すだけ）。
import { icon } from '../../icons/icons.js';
import { mb, disc, dots, esc, face } from '../../ui/kit.js';
import { openSheet } from '../../ui/sheet.js';
import { partName } from '../fmt.js';
import { unsent } from '../header/header.js';
import { mountNotify, copied } from './notify.js';

const DAY = 24 * 3600_000;
const QUIET = ['alarm', 'reason', 'health']; // 使っていない部品（入っている時だけ出す）
const PARTS = { tomorrow: 'ashita', pomodoro: 'benkyo', weather: 'tenki', train: 'kintore', gcal: 'tab_kiroku', alarm: 'mezamashi', reason: 'memo', health: 'nakayoshi' };

/** 1行：絵・名前・右に置く物 */
export const rowHtml = (pic, name, right, attrs = '', color = 'r1') => `<div class="tn-row" ${attrs}>${disc(pic, { z: 44, color })}<b>${name}</b>${right}</div>`;
export const iconBtn = (a, ic, label, ui = '') => `<button class="k-mb k-push" data-a="${a}" aria-label="${label}"${ui ? ` data-ui="${ui}"` : ''}>${face(ic)}</button>`;
/** 「削除」：1回目で「削除」と × に替わり、もう1回で消す（a＝消す係の名前） */
export const delBtn = (a, label) => `<button class="tn-yes k-push" data-a="${a}" aria-label="${label}">削除</button><button class="k-mb k-push tn-del" data-arm data-label="${label}" aria-label="${label}">${face('sute')}</button>`;
/** 行 row の確かめを出す・しまう。5秒さわらなければ元に戻る */
function arm(row, on) {
  const b = row.querySelector('[data-arm]');
  clearTimeout(row._arm);
  row.classList.toggle('is-arm', on);
  b.innerHTML = face(on ? 'x' : 'sute');
  b.setAttribute('aria-label', on ? 'キャンセル' : b.dataset.label);
  if (on) row._arm = setTimeout(() => arm(row, false), 5000);
}
const sw = (attrs, on, label) => `<button class="set-sw" role="switch" aria-checked="${on}" aria-label="${label}" ${attrs}><i></i></button>`;

/** 置き場に断られた番号（残りがある所だけ・同じ番号は1つ） */
export const refused = (app) => [...new Set([[app.outbox.count(), app.outbox.last], [app.pubSync.dirtyCount(), app.pubSync.last], [app.planSync.dirtyCount(), app.planSync.last]]
  .filter(([n, l]) => n && l?.status >= 300).map(([, l]) => l.status))];
/** 合計に入らない物（タスク・部屋）。残っている時だけ出す */
const others = (app) => [['tasks', 'タスク', app.tasks?.pending?.() || 0, app.tasks?.last?.status], ['room', '部屋', app.room?.sync.pending() || 0, app.room?.sync.last?.status]].filter((x) => x[2]);

/** 本人に見てほしい事があるか（1日より古い未送信・読めなかったルーティン） */
export function needsLook(app) {
  const old = app.outbox?.oldest();
  return (old != null && app.clock.now() - old > DAY) || (app.bad?.size || 0) > 0;
}

/** @param {any} app */
export function openLink(app) {
  const s = app.settings;
  const on = (p) => (s.parts || {})[p.id] ?? p.default;
  const parts = (app.registry || []).filter((p) => !QUIET.includes(p.id) || on(p));
  let stop = () => {};
  const sheet = openSheet(`
    <div class="tn" data-ui="regime/settings/link-sheet">
      ${rowHtml('kagi', '鍵', `<span class="tn-mask tn-has">••••••••</span>${iconBtn('copy', 'copy', '鍵をコピー', 'regime/settings/key-copy')}${delBtn('clear', '鍵を削除')}`, 'data-row="key"', 'r4')}
      <div class="tn-in tn-no"><input class="k-in set-token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="鍵">${mb('ok', 'data-a="save" aria-label="鍵を保存"')}</div>
      <div data-notify></div>
      ${dots}
      ${rowHtml('tsuushin_e', '未送信', `<span class="set-st is-bad" data-v="st"></span><b class="tn-num" data-v="out"></b>${iconBtn('send', 'okuru', '送信')}`, '', 'r3')}
      <div class="tn-wait" data-v="wait"></div>
      <div class="tn-bad" data-v="bad" hidden></div>
      ${rowHtml('koukan', '更新', iconBtn('reload', 'tori', '更新', 'regime/settings/reload'), '', 'r2')}
      ${dots}
      ${parts.map((p) => rowHtml(PARTS[p.id] || 'hanyou', esc(partName(p.id)), sw(`data-part="${esc(p.id)}"`, !!on(p), esc(partName(p.id))))).join('')}
      ${rowHtml('yomiage', '音声テスト', '<a class="k-mb k-push" href="#/voice" aria-label="音声テスト"></a>')}
      ${app.beta ? `<p class="tn-beta" aria-label="ベータ版">${icon('flask')}ベータ版</p>` : ''}
    </div>`, { label: '連携', cls: 'tn-sheet', onClose: () => stop() });
  const el = sheet.el;
  const q = (x) => /** @type {HTMLElement} */ (el.querySelector(x));
  q('a[href="#/voice"]').innerHTML = face('ato');
  const box = q('.tn');
  const drawKey = () => { box.dataset.key = app.secret.has() ? '1' : '0'; };
  const drawOut = () => {
    q('[data-v="out"]').textContent = String(unsent(app)); // ヘッダーと同じ合計
    const no = refused(app);
    q('[data-v="st"]').innerHTML = no.length ? `${face('chuui')}<b>${no.join(' ')}</b>` : '';
    q('[data-v="wait"]').innerHTML = others(app).map(([id, name, n, st]) => `<span>${name}<b data-v="${id}">${n}</b>${st >= 300 ? `<i>${face('chuui')}${st}</i>` : ''}</span>`).join('');
    const nb = app.bad?.size || 0;
    q('[data-v="bad"]').hidden = nb === 0;
    q('[data-v="bad"]').innerHTML = `${face('chuui')}読み込みエラー<b>${nb}</b>`;
  };
  const sendAll = () => { app.sendNow(); app.pubSync.flush(); app.planSync.flush(); };

  el.addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('[data-arm]');
    const row = b?.closest('.tn-row');
    const was = row?.classList.contains('is-arm');
    el.querySelectorAll('.tn-row.is-arm').forEach((r) => arm(r, false)); // ほかを押した時も元に戻る
    if (row) { if (!was) arm(row, true); return; }
    const t = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-a], [data-part]'));
    if (!t) return;
    if (t.dataset.part) {
      const id = t.dataset.part;
      s.parts = { ...(s.parts || {}), [id]: t.getAttribute('aria-checked') !== 'true' };
      t.setAttribute('aria-checked', String(s.parts[id]));
      app.saveSettings();
      app.bus.emit('parts', { id, on: s.parts[id] });
      return;
    }
    switch (t.dataset.a) {
      case 'save': {
        const tok = /** @type {HTMLInputElement} */ (q('.set-token'));
        const v = tok.value.trim();
        tok.value = '';
        if (!v) return;
        app.secret.set(v);
        drawKey();
        sendAll();
        app.pullPlan();
        break;
      }
      case 'copy': copied(t, app.secret.copy()); break;
      case 'clear': app.secret.clear(); drawKey(); break;
      case 'send': sendAll(); app.tasks?.flush(); app.days?.flush(); app.room?.sync.flush(); break;
      case 'reload':
        t.setAttribute('aria-busy', 'true');
        Promise.resolve(app.reload()).catch(() => location.reload());
        break;
      default:
    }
  });
  const offs = ['outbox', 'sync', 'data', 'tasks', 'room'].map((k) => app.bus.on(k, drawOut));
  offs.push(mountNotify(q('[data-notify]'), app));
  stop = () => offs.forEach((f) => f());
  drawKey();
  drawOut();
}
