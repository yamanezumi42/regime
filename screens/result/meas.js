// @ts-check
// 結果の「計測した行」の欄（2026-12-01 本人）：行ごとにダイヤル（編集画面と同じ回し方）で秒を直し、確定でルーティンの sec へ書く。
// 書き方はスマホの直しと同じ（app.saveRoutine → doc_sync）。書いた行は measure を外す＝次からは数え下げ。
import { measuredRows, applyMeasured } from '../../core/select.js';
import { wheelHtml, mountWheels } from '../edit/wheel.js';
import { icon } from '../../icons/icons.js';
import { esc } from '../fmt.js';

/** @param {HTMLElement} host この前に欄を入れる @param {any} app @param {any} st 終わった実行（store の last） */
export function mountMeasure(host, app, st) {
  const rows = st.measSaved ? [] : measuredRows(st);
  if (!rows.length) return;
  const val = new Map(rows.map((r) => [r.addr, r.sec]));
  const box = document.createElement('section');
  box.className = 'res-meas';
  box.innerHTML = `${rows.map((r, i) => `
    <div class="res-meas-row">
      <div class="res-meas-name">${icon('watch')}<span>${esc(r.name)}</span></div>
      ${wheelHtml(String(i), Math.min(r.sec, 99 * 60 + 59), null, [], true)}
    </div>`).join('')}
    <button class="res-meas-ok" data-a="meas-ok">${icon('check')}<span>確定</span></button>`;
  host.before(box);
  mountWheels(box, (id, sec) => { const r = rows[Number(id)]; if (r) val.set(r.addr, Math.max(1, sec)); });
  box.querySelector('[data-a="meas-ok"]')?.addEventListener('click', () => {
    const by = new Map();
    for (const r of rows) {
      const cur = by.get(r.routine) || app.raw[r.routine];
      const next = applyMeasured(cur, r.id, val.get(r.addr) || r.sec, () => app.stamp());
      if (next) by.set(r.routine, next);
    }
    for (const doc of by.values()) app.saveRoutine(doc);
    const last = app.store.get('last');
    if (last && last.run === st.run) app.store.set('last', { ...last, measSaved: true });
    box.remove();
  });
}
