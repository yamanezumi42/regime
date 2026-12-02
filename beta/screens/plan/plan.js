// @ts-check
// 予定表（SPEC §4-1 の5・§3-8。2026-12-01 本人の決定：リストでなくカレンダー）。
// 1日のマス＝予定の流れ（流れの色の点）＋結果（済み・中断・やってない）＋印（筋トレ・ゴミ捨て・サウナ＝schedule.json の cal）＋Google の予定の数。
// 日を押すと下にその日：流れごとのかかった時間（案2）・Google の予定・印の足す外す・行の外す（off）・移す（move）。
import { WD_JA, weekday } from '../../core/plan.js';
import { liveRuns } from '../../core/fix.js';
import { monthGrid, addMonths, dayResults, eventsByDay, calTags } from '../../core/cal.js';
import { makeGcal } from '../../ports/gcal.js';
import { icon } from '../../icons/icons.js';
import { esc, tagName } from '../fmt.js';
import { dayPanel, dayClick, dayChange, daySubmit } from './plan_day.js';

let offs = [];

/** 印のアイコン（無い印は名前の頭の1字） */
const TAG_ICON = { train: 'dumbbell', gomi: 'gomi', sauna: 'sauna' };
const MARK_MAX = 3;

/** マスの印：3つまで。入りきらない分は「+n」 */
export function marks(app, d, shown) {
  const on = shown.filter((t) => d.tags.has(t));
  const head = on.length > MARK_MAX ? on.slice(0, MARK_MAX - 1) : on;
  const rest = on.length - head.length;
  return head.map((t) => `<span class="pl-mk mk-${esc(t)} ${d.carried.has(t) ? 'is-carried' : ''}">${TAG_ICON[t]
    ? icon(/** @type {any} */ (TAG_ICON[t])) : `<i>${esc([...tagName(app, t)][0] || '')}</i>`}</span>`).join('')
    + (rest ? `<span class="pl-mk is-more">+${rest}</span>` : '');
}

/** 同じ色の流れ（朝の準備と朝の準備（髪を洗う））は1つの点にまとめる */
export function flowGroups(app) {
  const g = new Map();
  for (const r of app.routines.values()) {
    if (!r.home) continue;
    const c = r.color || r.id;
    if (!g.has(c)) g.set(c, { color: r.color || 'c1', ids: [] });
    g.get(c).ids.push(r.id);
  }
  return [...g.values()];
}

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  if (!app.gcal) app.gcal = makeGcal({ remote: app.recRemote, store: app.store, onChange: () => app.bus.emit('data') });
  const st = { sel: app.today(), ym: app.today().slice(0, 7) };

  function cell(c, today, res, evs, groups, shown) {
    const d = app.planOf(c.key);
    const r = res.get(c.key);
    const past = c.key < today;
    const dots = groups.map((g) => {
      const hows = g.ids.map((id) => r?.get(id)?.how).filter(Boolean);
      const cls = hows.includes('done') ? 'is-done' : hows.length ? 'is-quit' : past ? 'is-miss' : '';
      return `<i class="pl-dot ${cls}" style="--dot: var(--c-${esc(g.color)})"></i>`;
    }).join('');
    const n = (evs.get(c.key) || []).length;
    return `<button class="pl-day ${c.inMonth ? '' : 'is-out'} ${c.key === today ? 'is-today' : ''} ${c.key === st.sel ? 'is-sel' : ''} ${past ? 'is-past' : ''} wd-${weekday(c.key)}"
      data-open="${c.key}" data-key="${c.key}" aria-label="${Number(c.key.slice(5, 7))}/${Number(c.key.slice(8))}">
      <b class="pl-num">${Number(c.key.slice(8))}</b>
      <span class="pl-marks">${marks(app, d, shown)}</span>
      <span class="pl-dots">${dots}</span>
      ${n ? `<span class="pl-ev">${n}</span>` : ''}
    </button>`;
  }

  function draw() {
    const today = app.today();
    const res = dayResults(liveRuns(app.history.runs()));
    const evs = eventsByDay(app.gcal.items());
    const groups = flowGroups(app);
    const shown = calTags(app.schedule);
    const [y, m] = st.ym.split('-').map(Number);
    const weeks = monthGrid(st.ym);
    el.innerHTML = `<div class="pl">
      <div class="pl-head">
        <button class="pl-mv" data-mv="-1" aria-label="前の月">${icon('back')}</button>
        <h1 class="set-title pl-ym" data-mv="0">${String(y) === today.slice(0, 4) ? '' : `${y}年`}${m}月</h1>
        <button class="pl-mv" data-mv="1" aria-label="次の月">${icon('arrow')}</button>
      </div>
      <div class="pl-cal">
        ${WD_JA.map((w, i) => `<span class="pl-wd wd-${i}">${w}</span>`).join('')}
        ${weeks.flat().map((c) => cell(c, today, res, evs, groups, shown)).join('')}
      </div>
      ${dayPanel(app, st.sel, res.get(st.sel), evs.get(st.sel) || [])}
    </div>`;
  }

  const onClick = (ev) => {
    const t = /** @type {HTMLElement} */ (ev.target).closest('button, [data-mv]');
    if (!t) return;
    if (t.dataset.mv != null) {
      const n = Number(t.dataset.mv);
      st.ym = n ? addMonths(st.ym, n) : app.today().slice(0, 7);
      if (!n) st.sel = app.today();
      draw();
      return;
    }
    if (t.dataset.open) {
      st.sel = t.dataset.open;
      if (!st.sel.startsWith(st.ym)) st.ym = st.sel.slice(0, 7);
      draw();
      return;
    }
    dayClick(app, st.sel, t);
  };
  const onChange = (ev) => dayChange(app, st.sel, /** @type {HTMLElement} */ (ev.target));
  const onSubmit = (ev) => { ev.preventDefault(); daySubmit(app, /** @type {HTMLFormElement} */ (ev.target)); };
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('submit', onSubmit);
  offs = [() => el.removeEventListener('click', onClick), () => el.removeEventListener('change', onChange),
    () => el.removeEventListener('submit', onSubmit), app.bus.on('data', draw)];
  draw();
  app.gcal.pull().catch(() => {});
  app.gcal.flush();
}

export function unmount() { offs.forEach((f) => f()); offs = []; }
