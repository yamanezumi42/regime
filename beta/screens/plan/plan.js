// @ts-check
// 予定表（SPEC §4-1 の5・§3-8）：今日から14日。曜日の決まり＋ずらし＋繰り越し（core/plan.js の dayPlan）。
// 日を開くと、印の足す・外す、行の外す（off）、行を別の流れへ移す（move）。ずらしは非公開の置き場へ（§5-4）。
import { addDays, WD_JA, weekday } from '../../core/plan.js';
import { live } from '../../core/edit.js';
import { entryKind } from '../../core/schema.js';
import { icon } from '../../icons/icons.js';
import { esc, tagName, partName } from '../fmt.js';

const DAYS = 14;
let offs = [];

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  let open = null;
  const flows = () => [...app.routines.values()].filter((r) => r.home);
  const nameOf = (e) => {
    const k = entryKind(e);
    return k === 'routine' ? (app.raw[e.routine]?.name || e.routine) : k === 'part' ? partName(e.part) : e.name;
  };

  function lines(f) {
    const out = [];
    for (const e of live(f)) {
      out.push({ addr: `${f.id}/${e.id}`, name: nameOf(e), depth: 1, flow: f.id, days: e.days });
      if (entryKind(e) === 'routine' && app.raw[e.routine]) {
        for (const c of live(app.raw[e.routine])) out.push({ addr: `${f.id}/${e.id}/${c.id}`, name: nameOf(c), depth: 2, flow: f.id });
      }
    }
    return out;
  }

  function draw() {
    const today = app.today();
    const shifts = app.shifts();
    const tagDefs = Object.keys(app.schedule.tags || {});
    const rows = [];
    for (let i = 0; i < DAYS; i++) {
      const key = addDays(today, i);
      const d = app.planOf(key);
      const sh = shifts[key] || {};
      const n = (sh.off || []).length + (sh.move || []).length;
      const [, m, dd] = key.split('-').map(Number);
      const wd = weekday(key);
      rows.push(`
      <li class="pl-day ${open === key ? 'is-open' : ''} ${i === 0 ? 'is-today' : ''} wd-${wd}" data-key="${key}">
        <button class="pl-line" data-open="${key}">
          <span class="pl-date"><b>${m}/${dd}</b><i>${WD_JA[wd]}</i></span>
          <span class="pl-tags">${[...d.tags].map((t) => `<span class="pl-tag ${d.carried.has(t) ? 'is-carried' : ''}">${esc(tagName(app, t))}</span>`).join('')}</span>
          ${n ? `<span class="pl-n">${icon('calendar')}<b>${n}</b></span>` : ''}
        </button>
        ${open === key ? panel(key, d, sh, tagDefs) : ''}
      </li>`);
    }
    el.innerHTML = `<div class="pl"><h1 class="set-title">予定表</h1><ol class="pl-list">${rows.join('')}</ol></div>`;
  }

  function panel(key, d, sh, tagDefs) {
    const off = new Set(sh.off || []);
    const moves = sh.move || [];
    const fl = flows();
    return `<div class="pl-panel">
      <div class="pl-tagbar">${tagDefs.map((t) => `<button class="pl-tagbtn" data-tag="${esc(t)}" aria-pressed="${d.tags.has(t)}">${esc(tagName(app, t))}</button>`).join('')}</div>
      ${fl.map((f) => `<section class="pl-flow"><h3>${esc(f.name)}</h3><ol>
        ${lines(f).filter((x) => !x.days || d.tags.has(x.days)).map((x) => {
          const mv = moves.find((m) => m.from === x.addr);
          return `<li class="pl-ln d${x.depth} ${off.has(x.addr) ? 'is-off' : ''}" data-addr="${esc(x.addr)}">
            <span class="pl-lname">${esc(x.name)}</span>
            ${x.depth === 1 && fl.length > 1 ? `<select data-move="${esc(x.addr)}" aria-label="移す">
              <option value=""></option>${fl.filter((g) => g.id !== f.id).map((g) => `<option value="${esc(g.id)}" ${mv && mv.to === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}
            <button class="pl-off" data-off="${esc(x.addr)}" aria-pressed="${off.has(x.addr)}" aria-label="外す">${icon('close')}</button>
          </li>`;
        }).join('')}</ol></section>`).join('')}
    </div>`;
  }

  /** その日のずらしを書き直す（全部の欄を持って書く＝日付1つが1件） */
  function edit(key, fn) {
    const cur = app.shifts()[key] || {};
    const next = { add: [...(cur.add || [])], remove: [...(cur.remove || [])], off: [...(cur.off || [])], move: [...(cur.move || [])] };
    fn(next);
    app.setShift(key, next);
  }

  const toggle = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };

  const onClick = (ev) => {
    const t = /** @type {HTMLElement} */ (ev.target).closest('button');
    if (!t) return;
    const key = /** @type {HTMLElement | null} */ (t.closest('[data-key]'))?.dataset.key || '';
    if (t.dataset.open) { open = open === t.dataset.open ? null : t.dataset.open; draw(); return; }
    if (t.dataset.tag) {
      const tag = t.dataset.tag;
      const has = app.planOf(key).tags.has(tag);
      edit(key, (n) => {
        if (has) { if (n.add.includes(tag)) toggle(n.add, tag); else toggle(n.remove, tag); }
        else if (n.remove.includes(tag)) toggle(n.remove, tag); else toggle(n.add, tag);
      });
      return;
    }
    if (t.dataset.off) edit(key, (n) => toggle(n.off, t.dataset.off));
  };
  const onChange = (ev) => {
    const s = /** @type {HTMLSelectElement} */ (ev.target);
    if (!s.dataset.move) return;
    const key = /** @type {HTMLElement | null} */ (s.closest('[data-key]'))?.dataset.key || '';
    const from = s.dataset.move;
    edit(key, (n) => {
      n.move = n.move.filter((m) => m.from !== from);
      if (s.value) n.move.push({ from, to: s.value });
    });
  };
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  offs = [() => el.removeEventListener('click', onClick), () => el.removeEventListener('change', onChange), app.bus.on('data', draw)];
  draw();
}

export function unmount() { offs.forEach((f) => f()); offs = []; }
