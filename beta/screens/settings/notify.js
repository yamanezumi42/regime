// @ts-check
// 設定の通知（SPEC §3-17・§3-18・連動_通知.md）：入/切（設定の札）・合言葉・試しに送る・部品の差し込み口 settings.row（「連携」の中）。
// 合言葉は入れた後は伏せ字だけ出す。値そのものは画面に戻さない（コピーのボタンはクリップボードへ写すだけ・2026-12-22 本人）。説明文は出さない。
import { face, mb } from '../../ui/kit.js';
import { scheduleOf } from '../../ports/push.js';
import { rowHtml, iconBtn, delBtn } from './link.js';

/** 状態の印：済＝チェック・だめ＝警告と数字（通信の番号。許可・合言葉なし等は数字なし） */
function mark(el, r) {
  el.innerHTML = r.ok ? face('ok') : `${face('chuui')}${r.status > 0 ? `<b>${r.status}</b>` : ''}`;
  el.className = `set-st ${r.ok ? '' : 'is-bad'}`;
}

/** コピーのボタン：写せたら少しの間チェック・だめなら警告の印（値は扱わない） @param {HTMLElement} b @param {Promise<boolean>} job */
export function copied(b, job) {
  job.then((ok) => {
    b.innerHTML = ok ? face('ok') : face('chuui');
    b.classList.toggle('is-bad', !ok);
    setTimeout(() => { b.innerHTML = face('copy'); b.classList.remove('is-bad'); }, 1500);
  });
}

/** 通知の入/切。本人のタップの中で呼ぶ（最初に許可を頼むため） @returns {Promise<{ ok: boolean, status: number }>} */
export function pushSwitch(app, want) {
  return (want ? app.push.subscribe() : app.push.unsubscribe()).then((r) => {
    app.settings.push = want ? !!r.ok : false;
    app.saveSettings();
    return r;
  });
}

/**
 * @param {HTMLElement} box 「連携」の中の、通知の欄を入れる所
 * @param {any} app
 * @returns {() => void} 外す
 */
export function mountNotify(box, app) {
  const s = app.settings;
  const push = app.push;
  box.className = 'set-push';
  box.innerHTML = `
    ${rowHtml('renraku', '合言葉', `<span class="tn-mask tn-phas">••••••••</span>${iconBtn('pcopy', 'copy', '合言葉をコピー', 'regime/settings/push-copy')}${delBtn('pclear', '合言葉を削除')}`, 'data-row="pkey"', 'r6')}
    <div class="tn-in tn-pno"><input class="k-in set-ptoken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="合言葉">${mb('ok', 'data-a="psave" aria-label="合言葉を保存"')}</div>
    ${rowHtml('tsuuchi', 'テスト通知', `<span class="set-st" data-v="tst"></span>${iconBtn('ptest', 'okuru', '送信')}`, '', 'r5')}
    <div class="set-slot" data-slot="settings.row"></div>`;
  const q = (sel) => /** @type {HTMLElement} */ (box.querySelector(sel));
  const drawKey = () => { box.dataset.pkey = push.hasKey() ? '1' : '0'; };
  drawKey();

  const tok = /** @type {HTMLInputElement} */ (q('.set-ptoken'));
  q('[data-a="psave"]').addEventListener('click', () => {
    const v = tok.value.trim();
    tok.value = '';
    if (!v) return;
    push.setKey(v);
    drawKey();
  });
  q('[data-a="pcopy"]').addEventListener('click', (e) => copied(/** @type {HTMLElement} */ (e.currentTarget), push.copyKey()));
  q('[data-a="pclear"]').addEventListener('click', () => { push.clearKey(); drawKey(); });
  q('[data-a="ptest"]').addEventListener('click', () => {
    push.test({ title: 'リジーム' }).then((r) => mark(q('[data-v="tst"]'), r && r.ok && r.json && r.json.sent === 0 ? { ok: false, status: 0 } : r));
  });

  // 部品「時刻のきっかけ」を入切した時：切なら送り係の時刻を全部切にする（入は次に開いた時から部品が送る）
  const offParts = app.bus.on('parts', (x) => {
    if (!x || x.id !== 'alarm' || !push.hasKey()) return;
    const name = (id) => app.routines?.get(id)?.name || id;
    push.setSchedule(scheduleOf(s.alarms || [], name, !!x.on)).catch(() => {});
  });

  // 差し込み口 settings.row（§6-3）
  const slot = q('[data-slot="settings.row"]');
  const mounted = [];
  for (const p of app.slotParts('settings.row')) {
    const el = document.createElement('div');
    slot.appendChild(el);
    try { p.mod.mount('settings.row', el, {}); mounted.push({ p, el }); } catch { el.remove(); }
  }
  return () => {
    offParts();
    for (const { p, el } of mounted) { try { p.mod.unmount?.('settings.row', el); } catch { /* 外すだけ */ } }
  };
}
