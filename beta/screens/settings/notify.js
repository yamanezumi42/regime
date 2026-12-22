// @ts-check
// 設定の通知の欄（SPEC §3-17・§3-18・連動_通知.md）：通知の入切・合言葉・試しに送る・部品の差し込み口 settings.row（時刻のきっかけ）。
// 合言葉は入れた後は伏せ字だけ出す。値そのものは画面に戻さない（コピーのボタンはクリップボードへ写すだけ・2026-12-22 本人）。説明文は出さない。
import { icon } from '../../icons/icons.js';
import { scheduleOf } from '../../ports/push.js';

/** 状態の印：済＝チェック・だめ＝警告と数字（通信の番号。許可・合言葉なし等は数字なし） */
function mark(el, r) {
  if (!r) { el.innerHTML = ''; el.className = 'set-st'; return; }
  el.innerHTML = r.ok ? icon('check') : `${icon('alert')}${r.status > 0 ? `<b>${r.status}</b>` : ''}`;
  el.className = `set-st ${r.ok ? '' : 'is-bad'}`;
}

/** コピーのボタン：写せたら少しの間チェック・だめなら警告の印（値は扱わない） @param {HTMLElement} b @param {Promise<boolean>} job */
export function copied(b, job) {
  job.then((ok) => {
    b.innerHTML = icon(ok ? 'check' : 'alert');
    b.classList.toggle('is-bad', !ok);
    setTimeout(() => { b.innerHTML = icon('copy'); b.classList.remove('is-bad'); }, 1500);
  });
}

/**
 * @param {HTMLElement} box 欄を入れる所
 * @param {any} app
 * @returns {() => void} 外す
 */
export function mountNotify(box, app) {
  const s = app.settings;
  const push = app.push;
  box.innerHTML = `
    <section class="set-group set-push" data-pkey="${push.hasKey() ? '1' : '0'}">
      <div class="set-row" data-tip="時刻のきっかけなどの通知を、この iPhone に届くようにする">
        <span class="set-name">${icon('bell')}通知</span>
        <span class="set-st" data-v="pst"></span>
        <button class="set-sw" data-a="push" role="switch" aria-checked="${s.push === true}" aria-label="通知" data-tip="通知を受け取る・やめる"><i></i></button>
      </div>
      <div class="set-row" data-tip="通知を送る係（送り係）とやりとりするための合言葉">
        <span class="set-name">${icon('key')}合言葉</span>
      </div>
      <div class="set-row set-pkey-in">
        <input class="set-ptoken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="合言葉">
        <button class="set-btn" data-a="psave" aria-label="保存" data-tip="打った合言葉を、この端末にだけしまう">${icon('check')}</button>
      </div>
      <div class="set-row set-pkey-set">
        <span class="set-mask">••••••••••••</span>
        <button class="set-btn" data-a="pcopy" data-ui="regime/settings/push-copy" aria-label="コピー" data-tip="しまった合言葉をクリップボードへ写す">${icon('copy')}</button>
        <button class="set-btn" data-a="pclear" aria-label="削除" data-tip="しまった合言葉をこの端末から消す">${icon('trash')}</button>
      </div>
      <div class="set-row" data-tipname="試しに送る" data-tip="通知が届くか、今すぐ1通送って確かめる">
        <span class="set-name">${icon('send')}</span>
        <span class="set-st" data-v="tst"></span>
        <button class="set-btn" data-a="ptest" aria-label="試しに送る" data-tip="通知が届くか、今すぐ1通送って確かめる">${icon('send')}</button>
      </div>
      <div class="set-slot" data-slot="settings.row"></div>
    </section>`;
  const q = (sel) => /** @type {HTMLElement} */ (box.querySelector(sel));
  const sec = q('.set-push');
  const sw = q('[data-a="push"]');
  const drawKey = () => { sec.dataset.pkey = push.hasKey() ? '1' : '0'; };

  sw.addEventListener('click', () => {
    const want = sw.getAttribute('aria-checked') !== 'true';
    // 許可の頼みは、このタップの中で呼ぶ（subscribe の最初）
    const job = want ? push.subscribe() : push.unsubscribe();
    sw.setAttribute('aria-busy', 'true');
    job.then((r) => {
      sw.removeAttribute('aria-busy');
      mark(q('[data-v="pst"]'), r);
      s.push = want ? !!r.ok : false;
      sw.setAttribute('aria-checked', String(s.push));
      app.saveSettings();
    });
  });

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
