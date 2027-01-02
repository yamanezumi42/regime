// @ts-check
// 予定表 › 押した日の中身：流れごとの結果とかかった時間（案2）・Google の予定・その日のずらし（今日から先だけ）。
// Google の「リジーム」カレンダーへ書くのは部品 gcal を入にした時だけ（§10-11 が決まるまで初めは切）。
import { WD_JA, weekday } from '../../core/plan.js';
import { live } from '../../core/edit.js';
import { entryKind } from '../../core/schema.js';
import { newEvent } from '../../core/cal.js';
import { icon } from '../../icons/icons.js';
import { esc, tagName, partName, mmss, hhmm } from '../fmt.js';

const nameOf = (app, e) => {
  const k = entryKind(e);
  return k === 'routine' ? (app.raw[e.routine]?.name || e.routine) : k === 'part' ? partName(e.part) : e.name;
};

function lines(app, f) {
  const out = [];
  for (const e of live(f)) {
    out.push({ addr: `${f.id}/${e.id}`, name: nameOf(app, e), depth: 1, days: e.days });
    if (entryKind(e) === 'routine' && app.raw[e.routine]) {
      for (const c of live(app.raw[e.routine])) out.push({ addr: `${f.id}/${e.id}/${c.id}`, name: nameOf(app, c), depth: 2 });
    }
  }
  return out;
}

const flows = (app) => [...app.routines.values()].filter((r) => r.home);
const canWrite = (app) => !!app.parts?.has('gcal');

const HOW = { done: 'check', quit: 'stop' };

function results(app, res) {
  return `<section class="pl-res">${flows(app).map((f) => {
    const x = res?.get(f.id);
    return `<div class="pl-rf ${x ? `is-${x.how}` : 'is-none'}" style="--dot: var(--c-${esc(f.color || 'c1')})">
      <span class="pl-rname"><i class="pl-dot ${x ? `is-${x.how === 'done' ? 'done' : 'quit'}` : ''}"></i>${esc(f.name)}</span>
      <b class="pl-rsec">${x && x.sec ? mmss(x.sec) : ''}</b>
      ${x && x.list.length > 1 ? `<ol class="pl-runs">${x.list.map((r) => `<li>${hhmm(r.t)}<span>${r.sec != null ? mmss(r.sec) : ''}</span>${icon(HOW[r.how] || 'stop')}</li>`).join('')}</ol>` : ''}
      ${x && x.list.length === 1 ? `<span class="pl-rt">${hhmm(x.list[0].t)}</span>` : ''}
    </div>`;
  }).join('')}</section>`;
}

function events(app, key, evs) {
  const w = canWrite(app);
  if (!evs.length && !w) return '';
  return `<section class="pl-gc"><h3>${icon('calendar')}</h3><ul>
    ${evs.map((e) => `<li class="pl-gev ${e.cal === 'regime' ? 'is-mine' : ''}"><span class="pl-gt">${esc(e.time)}</span><span class="pl-gn">${esc(e.title)}</span>
      ${w && e.cal === 'regime' ? `<button class="pl-off" data-gdel="${esc(e.id)}" aria-label="消す">${icon('close')}</button>` : ''}</li>`).join('')}
    </ul>
    ${w ? `<form class="pl-gadd" data-gday="${key}">
      <input name="title" type="text" aria-label="予定の名前" autocomplete="off">
      <input name="time" type="time" aria-label="時刻">
      <button type="submit" class="pl-gbtn" aria-label="足す">${icon('plus')}</button></form>` : ''}
  </section>`;
}

function shifts(app, key, d) {
  const sh = app.shifts()[key] || {};
  const off = new Set(sh.off || []);
  const moves = sh.move || [];
  const fl = flows(app);
  return `<div class="pl-panel">
    <div class="pl-tagbar">${Object.keys(app.schedule.tags || {}).map((t) => `<button class="pl-tagbtn ${d.carried.has(t) ? 'is-carried' : ''}" data-tag="${esc(t)}" aria-pressed="${d.tags.has(t)}">${esc(tagName(app, t))}</button>`).join('')}</div>
    ${fl.map((f) => `<section class="pl-flow"><h3>${esc(f.name)}</h3><ol>
      ${lines(app, f).filter((x) => !x.days || d.tags.has(x.days)).map((x) => {
        const mv = moves.find((m) => m.from === x.addr);
        return `<li class="pl-ln d${x.depth} ${off.has(x.addr) ? 'is-off' : ''}" data-addr="${esc(x.addr)}">
          <span class="pl-lname">${esc(x.name)}</span>
          ${x.depth === 1 && fl.length > 1 ? `<select data-move="${esc(x.addr)}" aria-label="移す">
            <option value=""></option>${fl.filter((g) => g.id !== f.id).map((g) => `<option value="${esc(g.id)}" ${mv && mv.to === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}
          <button class="pl-off" data-off="${esc(x.addr)}" aria-pressed="${off.has(x.addr)}" aria-label="外す" data-tip="その日だけ、この項目をやらない。もう一度押すと戻る">${icon('close')}</button>
        </li>`;
      }).join('')}</ol></section>`).join('')}
  </div>`;
}

/** 押した日の中身（html） */
export function dayPanel(app, key, res, evs) {
  const d = app.planOf(key);
  const [, m, dd] = key.split('-').map(Number);
  const tags = [...d.tags].filter((t) => app.schedule.tags?.[t]?.carry || (app.shifts()[key]?.add || []).includes(t));
  return `<section class="pl-sel" data-key="${key}">
    <h2 class="pl-date wd-${weekday(key)}"><b>${m}/${dd}</b><i>${WD_JA[weekday(key)]}</i>
      <span class="pl-tags">${tags.map((t) => `<span class="pl-tag ${d.carried.has(t) ? 'is-carried' : ''}">${esc(tagName(app, t))}</span>`).join('')}</span></h2>
    ${key <= app.today() ? results(app, res) : ''}
    ${events(app, key, evs)}
    ${key >= app.today() ? shifts(app, key, d) : ''}
  </section>`;
}

/** その日のずらしを書き直す（全部の欄を持って書く＝日付1つが1件） */
function edit(app, key, fn) {
  const cur = app.shifts()[key] || {};
  const next = { add: [...(cur.add || [])], remove: [...(cur.remove || [])], off: [...(cur.off || [])], move: [...(cur.move || [])] };
  fn(next);
  app.setShift(key, next);
}
const toggle = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };

const newId = (app) => `app-${app.settings.device || 'x'}-${app.clock.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** @param {any} app @param {string} key @param {HTMLElement} t 押したボタン */
export function dayClick(app, key, t) {
  if (t.dataset.tag) {
    const tag = t.dataset.tag;
    const has = app.planOf(key).tags.has(tag);
    edit(app, key, (n) => {
      if (has) { if (n.add.includes(tag)) toggle(n.add, tag); else toggle(n.remove, tag); }
      else if (n.remove.includes(tag)) toggle(n.remove, tag); else toggle(n.add, tag);
    });
    return;
  }
  if (t.dataset.off) { edit(app, key, (n) => toggle(n.off, t.dataset.off)); return; }
  if (t.dataset.gdel && canWrite(app)) {
    const it = app.gcal.items().find((x) => x.id === t.dataset.gdel && x.cal === 'regime');
    if (it) app.gcal.put({ ...it, del: true, ...app.stamp() });
    return;
  }
}

/** Google の「リジーム」カレンダーへ1件足す（部品 gcal が入の時だけ） @param {any} app @param {HTMLFormElement} f */
export function daySubmit(app, f) {
  if (!f.dataset.gday || !canWrite(app)) return;
  const v = (n) => /** @type {HTMLInputElement} */ (f.elements.namedItem(n)).value;
  const it = newEvent({ id: newId(app), day: f.dataset.gday, title: v('title'), time: v('time') }, app.stamp());
  if (it) app.gcal.put(it);
}

/** @param {any} app @param {string} key @param {HTMLElement} s */
export function dayChange(app, key, s) {
  const sel = /** @type {HTMLSelectElement} */ (s);
  if (!sel.dataset || !sel.dataset.move) return;
  const from = sel.dataset.move;
  edit(app, key, (n) => {
    n.move = n.move.filter((m) => m.from !== from);
    if (sel.value) n.move.push({ from, to: sel.value });
  });
}
