// @ts-check
// 記録のタブ（2026-12-22 本人・見た目は 2027-01-01）：月の前後・4つの丸い台（押すと詳しい数）・月曜始まりのカレンダー（地＝勉強の分の6段・筋トレの日は小さいダンベル）・押した日の1行。
// 中身＝非公開 regime-records の summary/daily.json（PC の tools/daily_sum.py が書く）。開くたびに読み直す（ports/records_sync.js）。計算＝core/records.js（数え方はここで変えない）。
import { summary, kcalTone, monthCells, monthBounds, shiftMonth, cmpYm, dayDetail, dkey } from '../../core/records.js';
import { mb, disc, mark } from '../../ui/kit.js';
import { go, hop, wave, grow } from '../../ui/move.js';
import { openSheet } from '../../ui/sheet.js';

const WD = ['月', '火', '水', '木', '金', '土', '日'];
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
const sign = (n) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const g1 = (v) => (Math.round(v * 10) / 10).toLocaleString('ja-JP');

/** 画面の中の状態（タブを替えても月と選んだ日は残す） */
const st = { ym: /** @type {[number, number]|null} */ (null), sel: '' };
let off = null;

/** 4つの台（勉強の台は、流れ・デイリーと同じ勉強の色・2027-01-02）：[id, 名前, 台の色, 大きい数, 単位, 詳しい数 [見出し, 数, 単位, 色]] */
function four(s) {
  const no = (v) => (v == null ? '-' : fmt(v));
  return [
    ['study', '勉強', 'c3', fmt(s.studyRun), '日', [['連続', fmt(s.studyRun), '日'], ['合計', fmt(s.studyMin), '分']]],
    ['train', '筋トレ', 'r5', fmt(s.trainRun), '週', [['連続', fmt(s.trainRun), '週'], ['回数', fmt(s.trainN), '回']]],
    ['protein', 'Protein', 'r7', no(s.proteinAvg), 'g', [['連続', fmt(s.proteinRun), '日'], ['平均', no(s.proteinAvg), 'g'], ...(s.proteinShort == null ? [] : [['残り', fmt(s.proteinShort), 'g']])]],
    ['food', 'kcal', 'r5', no(s.kcalAvg), '', [['平均', no(s.kcalAvg), 'kcal'], ...(s.kcalDiff == null ? [] : [['差', sign(s.kcalDiff), 'kcal', kcalTone(s.kcalAvg)]])]],
  ];
}

function cal(cells) {
  const body = cells.map((c) => {
    if (!c) return '<i class="rc-blank"></i>';
    if (c.future) return `<i class="rc-day is-future">${c.d}</i>`;
    const cls = ['rc-day', `l${c.level}`, c.train ? 'is-train' : '', c.today ? 'is-today' : '', c.sel ? 'is-sel' : ''].filter(Boolean).join(' ');
    return `<button class="${cls}" data-d="${c.key}" data-ui="regime/records/day"${c.sel ? ' aria-current="date"' : ''}>${c.d}${c.train ? `<span class="rc-kin">${mark('kin')}</span>` : ''}</button>`;
  }).join('');
  return `<div class="rc-cal">${WD.map((w) => `<span class="rc-wd">${w}</span>`).join('')}${body}</div>`;
}

function detail(days, k, today, art) {
  const r = dayDetail(days, k, today);
  const one = (id, color, on, text, tone = '') => `<div class="rc-v${on ? '' : ' is-none'}" data-v="${id}">${disc(art(id), { z: 40, color })}<b class="${tone ? `is-${tone}` : ''}">${text}</b></div>`;
  return `<section class="rc-hi" data-ui="regime/records/detail"><h3 class="rc-date">${Number(k.slice(8))}日</h3>
    <div class="rc-vs">${one('study', 'c3', r.study > 0, `${r.study}分`)}
    ${one('protein', 'r7', r.protein != null, r.protein == null ? '-' : `${g1(r.protein)}g`, r.pTone)}
    ${one('food', 'r5', r.kcal != null, r.kcal == null ? '-' : fmt(r.kcal), r.kTone)}
    ${one('med', 'r6', r.med, '')}${one('train', 'r5', r.train, '')}</div></section>`;
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const art = (id) => (id === 'train' ? app.icons.row({ part: 'train' }) : app.icons.quest(id));
  const sums = () => four(summary(app.records.days(), app.today(), 'month', /** @type {[number, number]} */ (st.ym)));
  const draw = () => {
    const today = app.today();
    const days = app.records.days();
    const [ty, tm] = today.split('-').map(Number);
    if (!st.ym) st.ym = [ty, tm];
    if (!st.sel) st.sel = today;
    const b = monthBounds(days, today);
    const [y, m] = st.ym;
    el.innerHTML = `
    <div class="rc">
      <div class="rc-nav">
        ${mb('mae', `data-mv="-1" aria-label="前の月" ${cmpYm(st.ym, b.min) <= 0 ? 'disabled' : ''}`)}
        <h1 data-ym="${y}-${m}">${m}月</h1>
        ${mb('ato', `data-mv="1" aria-label="次の月" ${cmpYm(st.ym, b.max) >= 0 ? 'disabled' : ''}`)}
      </div>
      <div class="rc-sum" data-ui="regime/records/sum">${sums().map(([id, name, color, n, u]) => `<button class="k-push" data-sum="${id}" aria-label="${name} ${n}${u}">${disc(art(id), { z: 54, color })}<b>${n}<small>${u}</small></b></button>`).join('')}</div>
      ${cal(monthCells(y, m, days, today, st.sel))}
      ${detail(days, st.sel, today, art)}
    </div>`;
  };

  /** 台を押した：その月の詳しい数 */
  function open(id) {
    const [, name, color, , , more] = /** @type {any} */ (sums().find((x) => x[0] === id));
    const s = openSheet(`<div class="rc-big">${disc(art(id), { z: 132, color })}<h2>${name}</h2>
      <dl>${more.map(([k, n, u, tone]) => `<div><dt>${k}</dt><dd class="${tone ? `is-${tone}` : ''}">${n}<small>${u}</small></dd></div>`).join('')}</dl></div>`, { label: name, ui: 'regime/records/more' });
    grow(s.el.querySelector('.k-disc'), 0.04);
  }

  el.onclick = (e) => {
    const t = /** @type {HTMLButtonElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
    if (!t || t.disabled) return;
    if (t.dataset.sum) { open(t.dataset.sum); return; }
    if (t.dataset.d) {
      st.sel = t.dataset.d;
      draw();
      hop(el.querySelector('.rc-day.is-sel'), 0, 1.14);
      wave(el.querySelector('.rc-hi')?.children || [], 8);
    } else if (t.dataset.mv && st.ym) {
      const n = Number(t.dataset.mv);
      st.ym = /** @type {[number, number]} */ (shiftMonth(st.ym, n));
      const today = app.today();
      const pre = dkey(st.ym[0], st.ym[1], 1).slice(0, 8);
      if (!st.sel.startsWith(pre)) st.sel = today.startsWith(pre) ? today : lastDay(st.ym);
      draw();
      go(el.querySelector('.rc-cal'), [{ translate: `${n * 60}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { d: 0.2 });
    }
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
