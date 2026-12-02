// @ts-check
// 集計 › 流れ1つの記録の一覧（#/stats/<流れの id>。2026-12-01 本人の決定）。
// 1回ずつ：日付・始めた時刻・かかった時間・完了／中断（何番目まで）。直す・削除・元に戻す。
// 元の記録は消さず、印の出来事（core/fix.js）を足して置き場へも送る。「集計に入れない」はこの端末の設定。
import { runList } from '../../core/stats.js';
import { makeFix } from '../../core/fix.js';
import { iso } from '../../core/log.js';
import { icon } from '../../icons/icons.js';
import { mmss, hhmm, esc } from '../fmt.js';

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const dayText = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return `${m}/${d} ${WD[new Date(y, m - 1, d).getDay()]}`;
};
const p2 = (n) => String(n).padStart(2, '0');
/** datetime-local の値（端末の時刻） */
const localValue = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

/** 集計に入れない流れ（この端末の設定） */
export const offFlows = (app) => /** @type {string[]} */ (app.settings.statsOff || []);

/** @param {HTMLElement} el @param {any} app @param {string} flow */
export function mountList(el, app, flow) {
  let open = '';
  const name = app.raw[flow]?.name || flow;

  /** 印を1つ足す：端末の記録・溜め（置き場へ送る） */
  function save(run, change) {
    const r = app.history.runs().find((x) => x.run === run);
    if (!r) return;
    const t = app.clock.now();
    const ev = makeFix(r, change, app.stamp(), t);
    app.outbox.add(ev, r.run, r.flow, `fix${t}`);
    app.history.add(ev, r.run, r.flow);
    app.sendNow();
  }

  function row(x) {
    const how = x.how === 'done' ? '<span class="stl-how is-done">完了</span>'
      : `<span class="stl-how">中断 ${x.reached}${x.count ? `/${x.count}` : ''}</span>`;
    const btns = x.del
      ? `<button class="stl-btn" data-a="undo" aria-label="元に戻す" data-tip="削除をやめて、また数える">${icon('undo')}</button>`
      : `<button class="stl-btn" data-a="fix" aria-label="直す" data-tip="始めた時刻とかかった時間を直す">${icon('pencil')}</button>
         <button class="stl-btn" data-a="del" aria-label="削除" data-tip="この記録を数えない。元に戻せる">${icon('trash')}</button>`;
    const form = open === x.run && !x.del ? `
      <div class="stl-form">
        <input class="stl-start" type="datetime-local" value="${localValue(x.t)}" aria-label="始めた時刻" data-tip="始めた時刻">
        <span class="stl-dur" data-tip="かかった時間">
          <input class="stl-min" type="number" inputmode="numeric" min="0" max="600" value="${Math.floor((x.sec || 0) / 60)}" aria-label="分"><i>分</i>
          <input class="stl-s" type="number" inputmode="numeric" min="0" max="59" value="${(x.sec || 0) % 60}" aria-label="秒"><i>秒</i>
        </span>
        <button class="stl-btn" data-a="ok" aria-label="保存" data-tip="直した値で数える">${icon('check')}</button>
        <button class="stl-btn" data-a="close" aria-label="やめる" data-tip="直さずに閉じる">${icon('close')}</button>
      </div>` : '';
    return `<li class="stl-row ${x.del ? 'is-del' : ''} ${x.edited ? 'is-edited' : ''}" data-run="${esc(x.run)}">
      <div class="stl-line">
        <span class="stl-day">${dayText(x.day)}</span><span class="stl-time">${hhmm(x.t)}</span>
        <b class="stl-sec">${x.sec == null ? '' : mmss(x.sec)}</b>${how}
        <span class="stl-btns">${btns}</span>
      </div>${form}</li>`;
  }

  function draw() {
    const list = runList(app.history.runs(), flow);
    const off = offFlows(app).includes(flow);
    el.innerHTML = `
    <div class="stt stl">
      <header class="ed-head">
        <a class="ed-icon" href="#/stats" aria-label="集計へ戻る">${icon('back')}</a>
        <h1 class="ed-title stl-title">${esc(name)}</h1>
      </header>
      <section class="set-group">
        <div class="set-row" data-tip="試しの流れなどを、日数・表の数から外す（この端末だけ）">
          <span class="set-name">集計に入れない</span>
          <button class="set-sw" data-a="off" role="switch" aria-checked="${off}" aria-label="集計に入れない"><i></i></button>
        </div>
      </section>
      <ol class="stl-list">${list.map(row).join('')}</ol>
    </div>`;
  }

  el.onclick = (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest?.('[data-a]');
    if (!b) return;
    const a = b.getAttribute('data-a');
    const li = b.closest('[data-run]');
    const run = li?.getAttribute('data-run') || '';
    if (a === 'off') {
      const s = new Set(offFlows(app));
      if (s.has(flow)) s.delete(flow); else s.add(flow);
      app.settings.statsOff = [...s];
      app.saveSettings();
    } else if (a === 'fix') open = open === run ? '' : run;
    else if (a === 'close') open = '';
    else if (a === 'del') { save(run, { del: true }); open = ''; }
    else if (a === 'undo') save(run, { del: false });
    else if (a === 'ok' && li) {
      const x = runList(app.history.runs(), flow).find((y) => y.run === run);
      const v = (sel) => /** @type {HTMLInputElement} */ (li.querySelector(sel)).value;
      const start = new Date(v('.stl-start')).getTime();
      const sec = Math.max(0, Math.round(Number(v('.stl-min')) || 0) * 60 + Math.min(59, Math.max(0, Math.round(Number(v('.stl-s')) || 0))));
      const change = {};
      if (x && Number.isFinite(start) && v('.stl-start') !== localValue(x.t)) change.start = iso(start);
      if (x && sec !== x.sec) change.sec = sec;
      if (Object.keys(change).length) save(run, change);
      open = '';
    } else return;
    draw();
  };
  draw();
}
