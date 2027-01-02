// @ts-check
// 部品：時刻のきっかけ（SPEC §3-18「時刻で鳴らす」・普段は切・連動_通知.md の PUT /schedule）。
// 設定の通知の欄（差し込み口 settings.row）に、決めた時刻の一覧を出す。直すたびに送り係へ丸ごと送る。
// 一覧は端末の設定（settings.alarms）に置く。押すと通知から入口 #/start?flow=… が開き START 待ちになる。
import { icon } from '../../icons/icons.js';
import { face } from '../../icons/marks.js';
import { scheduleOf } from '../../ports/push.js';

export const MAX = 20;
const DAYS = ['日', '月', '火', '水', '木', '金', '土'];
const SEND_MS = 600;

/** @type {any} */
let ctx = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** 新しい1件（使っていない id・21:30・毎日・最初の流れ・入） */
export function newAlarm(list, flow) {
  const used = new Set((list || []).map((a) => a.id));
  let n = 1;
  while (used.has(`t${n}`)) n++;
  return { id: `t${n}`, at: '21:30', days: [0, 1, 2, 3, 4, 5, 6], flow, on: true };
}

function rowHtml(a, flows) {
  return `
  <div class="alm" data-id="${esc(a.id)}">
    <div class="set-row alm-top">
      <input class="alm-at" type="time" value="${esc(a.at)}" aria-label="時刻">
      <select class="alm-flow" aria-label="流れ">${flows.map((f) => `<option value="${esc(f.id)}"${f.id === a.flow ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
      <button class="set-sw" data-f="on" role="switch" aria-checked="${!!a.on}" aria-label="入" data-tip="この時刻の通知を使う・休む"><i></i></button>
      <button class="set-btn" data-f="del" aria-label="削除" data-tip="この時刻を一覧から消す">${icon('trash')}</button>
    </div>
    <div class="alm-days">${DAYS.map((d, i) => `<button class="alm-day" data-day="${i}" aria-pressed="${a.days.includes(i)}">${d}</button>`).join('')}</div>
  </div>`;
}

export default {
  id: 'alarm',
  start(c) { ctx = c; },
  mount(slot, el) {
    if (slot !== 'settings.row' || !ctx) return;
    const s = ctx.settings;
    const flows = ctx.flows();
    let timer = 0;
    const st = () => /** @type {HTMLElement} */ (el.querySelector('[data-v="ast"]'));
    const send = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!ctx.push || !ctx.push.hasKey()) return;
        const name = (id) => flows.find((f) => f.id === id)?.name || id;
        ctx.push.setSchedule(scheduleOf(s.alarms, name)).then((r) => {
          const e = st();
          if (!e) return;
          e.innerHTML = r.ok ? icon('check') : `${face('chuui')}${r.status > 0 ? `<b>${r.status}</b>` : ''}`;
          e.className = `set-st ${r.ok ? '' : 'is-bad'}`;
        });
      }, SEND_MS);
    };
    const save = () => { ctx.store.set('settings', s); send(); };
    const draw = () => {
      s.alarms = s.alarms || [];
      el.innerHTML = `
        <div class="set-row"><span class="set-name">${icon('history')}時刻のきっかけ</span>
          <span class="set-st" data-v="ast"></span>
          <button class="set-btn" data-f="add" aria-label="足す" data-tip="通知を出す時刻を1つ足す"${s.alarms.length >= MAX || !flows.length ? ' disabled' : ''}>${icon('plus')}</button></div>
        ${s.alarms.map((a) => rowHtml(a, flows)).join('')}`;
    };
    const find = (t) => {
      const id = /** @type {HTMLElement} */ (t.closest('.alm'))?.dataset.id;
      return (s.alarms || []).find((a) => a.id === id) || null;
    };
    el.addEventListener('click', (e) => {
      const t = /** @type {HTMLElement} */ (e.target).closest('button');
      if (!t) return;
      const a = find(t);
      if (t.dataset.f === 'add') {
        s.alarms = [...(s.alarms || []), newAlarm(s.alarms, (flows.find((f) => f.id === 'night') || flows[0])?.id)];
        draw();
      } else if (a && t.dataset.f === 'del') {
        s.alarms = s.alarms.filter((x) => x !== a);
        draw();
      } else if (a && t.dataset.f === 'on') {
        a.on = !a.on;
        t.setAttribute('aria-checked', String(a.on));
      } else if (a && t.dataset.day) {
        const d = Number(t.dataset.day);
        const next = a.days.includes(d) ? a.days.filter((x) => x !== d) : [...a.days, d].sort();
        if (!next.length) return; // 曜日が0の行は送り係が受けない
        a.days = next;
        t.setAttribute('aria-pressed', String(a.days.includes(d)));
      } else return;
      save();
    });
    el.addEventListener('change', (e) => {
      const t = /** @type {HTMLInputElement} */ (e.target);
      const a = find(t);
      if (!a) return;
      if (t.classList.contains('alm-at') && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.value)) a.at = t.value;
      else if (t.classList.contains('alm-flow')) a.flow = t.value;
      else return;
      save();
    });
    draw();
  },
  unmount(slot, el) { if (el) el.innerHTML = ''; },
};
