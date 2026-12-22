// @ts-check
// 記録のタブ（2026-12-22 本人・見本 見本/記録カレンダー.html）：この月／全期間・‹ 月 ›・4行の集計・月曜始まりのカレンダー（地＝勉強の分の6段）・押した日の欄。
// 中身＝非公開 regime-records の summary/daily.json（PC の tools/daily_sum.py が書く）。開くたびに読み直す（ports/records_sync.js）。計算＝core/records.js。
import { summary, kcalTone, monthCells, monthBounds, shiftMonth, cmpYm, dayDetail, dkey } from '../../core/records.js';
import { icon } from '../../icons/icons.js';

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // 月曜始まり（wd-<曜日の番号> の色は日曜＝赤・土曜＝青のまま）
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
const sign = (n) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const g1 = (v) => (Math.round(v * 10) / 10).toLocaleString('ja-JP');

/** 画面の中の状態（タブを替えても月と選んだ日は残す） */
const st = { span: /** @type {'month'|'all'} */ ('month'), ym: /** @type {[number, number]|null} */ (null), sel: '' };
let off = null;

function sumRows(s) {
  const row = (c, k, v) => `<li class="rc-li rc-li-${c}"><span>${k}</span><span class="rc-v">${v}</span></li>`;
  const kcal = s.kcalAvg == null ? '<b>-</b>'
    : `平均 <b>${fmt(s.kcalAvg)}</b> <span class="is-${kcalTone(s.kcalAvg)}">（${sign(s.kcalDiff)}）</span>`;
  return `<ul class="rc-sum" data-ui="regime/records/sum">
    ${row('study', '勉強', `連続 <b>${s.studyRun}</b>日・<b>${fmt(s.studyMin)}</b>分`)}
    ${row('gym', '筋トレ', `連続 <b>${s.trainRun}</b>週・<b>${s.trainN}</b>回`)}
    ${row('p', 'Protein', `連続 <b>${s.proteinRun}</b>日・平均 <b>${s.proteinAvg == null ? '-' : fmt(s.proteinAvg)}</b>g${s.proteinShort == null ? '' : `・あと <b>${fmt(s.proteinShort)}</b>g`}`)}
    ${row('k', 'kcal', kcal)}
  </ul>`;
}

function cal(cells) {
  const head = ORDER.map((i) => `<span class="rc-wd wd-${i}">${WD[i]}</span>`).join('');
  const body = cells.map((c) => {
    if (!c) return '<div class="rc-day is-blank"></div>';
    if (c.future) return `<div class="rc-day is-future">${c.d}</div>`;
    const cls = ['rc-day', `l${c.level}`, c.train ? 'is-train' : '', c.today ? 'is-today' : '', c.sel ? 'is-sel' : ''].filter(Boolean).join(' ');
    return `<button class="${cls}" data-d="${c.key}" data-ui="regime/records/day">${c.d}</button>`;
  }).join('');
  return `<div class="rc-cal">${head}${body}</div>`;
}

function legend() {
  const ticks = [[0, '0'], [2, '25'], [3, '60'], [4, '120'], [6, '180+']];
  return `<div class="rc-leg"><span>勉強（分）</span><div>
    <div class="rc-bar">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="h${i}"></i>`).join('')}</div>
    <div class="rc-ticks">${ticks.map(([i, t]) => `<span style="left:${(i / 6) * 100}%">${t}</span>`).join('')}</div>
  </div></div>`;
}

function detail(days, k, today) {
  const r = dayDetail(days, k, today);
  const [, m, d] = k.split('-').map(Number);
  const p = r.protein == null ? '-' : `${g1(r.protein)}g`;
  const kc = r.kcal == null ? '-' : fmt(r.kcal);
  return `<section class="rc-sel" data-ui="regime/records/detail">
    <h3 class="rc-date">${m}月${d}日</h3>
    <div class="rc-line"><span>勉強 <b>${r.study}</b>分</span><span>Protein <b class="${r.pTone ? `is-${r.pTone}` : ''}">${p}</b></span><span><b class="${r.kTone ? `is-${r.kTone}` : ''}">${kc}</b>kcal</span></div>
    <div class="rc-did"><span class="${r.med ? 'on-med' : ''}">薬</span><i></i><span class="${r.train ? 'on-gym' : ''}">筋トレ</span></div>
  </section>`;
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const draw = () => {
    const today = app.today();
    const days = app.records.days();
    const [ty, tm] = today.split('-').map(Number);
    if (!st.ym) st.ym = [ty, tm];
    if (!st.sel) st.sel = today;
    const b = monthBounds(days, today);
    const ym = st.ym;
    const [y, m] = ym;
    el.innerHTML = `
    <div class="set rc">
      <div class="rc-app">リジーム</div>
      <h1 class="rc-title">記録</h1>
      <div class="rc-seg">
        <button data-span="month" aria-pressed="${st.span === 'month'}">この月</button>
        <button data-span="all" aria-pressed="${st.span === 'all'}">全期間</button>
      </div>
      <div class="rc-nav">
        <button class="rc-mv" data-mv="-1" aria-label="前の月" ${cmpYm(ym, b.min) <= 0 ? 'disabled' : ''}>${icon('chevl')}</button>
        <h2>${y}年${m}月</h2>
        <button class="rc-mv" data-mv="1" aria-label="次の月" ${cmpYm(ym, b.max) >= 0 ? 'disabled' : ''}>${icon('chevr')}</button>
      </div>
      ${sumRows(summary(days, today, st.span, ym))}
      ${cal(monthCells(y, m, days, today, st.sel))}
      ${legend()}
      ${detail(days, st.sel, today)}
    </div>`;
  };
  el.onclick = (e) => {
    const t = /** @type {HTMLButtonElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
    if (!t || t.disabled) return;
    if (t.dataset.d) st.sel = t.dataset.d;
    else if (t.dataset.span) st.span = /** @type {any} */ (t.dataset.span);
    else if (t.dataset.mv && st.ym) {
      st.ym = /** @type {[number, number]} */ (shiftMonth(st.ym, Number(t.dataset.mv)));
      const today = app.today();
      const pre = dkey(st.ym[0], st.ym[1], 1).slice(0, 8);
      if (!st.sel.startsWith(pre)) st.sel = today.startsWith(pre) ? today : lastDay(st.ym);
    } else return;
    draw();
  };
  off = app.bus.on('records', draw);
  draw();
  app.records.pull();
}

function lastDay([y, m]) {
  return dkey(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
}

export function unmount() {
  if (typeof off === 'function') off();
  off = null;
}
