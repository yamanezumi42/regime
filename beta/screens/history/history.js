// @ts-check
// 版の履歴（SPEC §3-11・§5-9）：#/history/<ルーティンの id>。
// GitHub の API でそのファイルのコミット一覧（公開＝配信した版・非公開の edits＝スマホの直し）を新しい順に出し、選んだ版の中身を見て「戻す」＝今の印で書き直す（新しいコミット）。
import * as E from '../../core/edit.js';
import { entryKind } from '../../core/schema.js';
import { editsDir } from '../../ports/edits_sync.js';
import { icon } from '../../icons/icons.js';
import { face } from '../../icons/marks.js';
import { mmss, esc, partName } from '../fmt.js';

let alive = false;
/** @type {HTMLElement | null} */
let root = null;

const when = (at) => {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  const id = (location.hash.match(/^#\/history\/([\w-]+)/) || [])[1];
  if (!id || !app.raw[id]) { app.go('home'); return; }
  alive = true;
  root = el;
  const srcs = [[app.pubRemote, `${app.beta ? 'beta/' : ''}data/routines/${id}.json`], [app.recRemote, `${editsDir(app.beta)}/routines/${id}.json`]];
  let list = null;
  let status = 0;
  let pick = null;
  let old = null;

  function draw() {
    el.innerHTML = `
    <div class="ed hist">
      <header class="ed-head">
        <a class="ed-icon" href="#/edit/${esc(id)}" aria-label="戻る">${icon('back')}</a>
        <h1 class="ed-title hist-title">${esc(app.raw[id].name)}</h1>
        <span class="ed-icon">${icon('history')}</span>
      </header>
      ${list == null ? '<div class="hist-wait"></div>' : ''}
      ${status && status !== 200 ? `<p class="hist-bad">${face('chuui')}<b>${status}</b></p>` : ''}
      <ol class="ed-list">
        ${(list || []).map((c) => `
        <li class="ed-row ${pick === c.key ? 'is-open' : ''}" data-sha="${esc(c.sha)}">
          <div class="ed-line"><button class="ed-main" data-pick="${esc(c.key)}">
            <span class="ed-name">${esc(when(c.at))}</span><span class="ed-sub">${esc(c.sha.slice(0, 7))}</span>
          </button></div>
          ${pick === c.key ? preview() : ''}
        </li>`).join('')}
      </ol>
    </div>`;
  }

  function preview() {
    if (!old) return '<div class="ed-panel"><div class="hist-wait"></div></div>';
    const rows = E.live(old).map((e) => {
      const k = entryKind(e);
      const name = k === 'routine' ? (app.raw[e.routine]?.name || e.routine) : k === 'part' ? partName(e.part) : e.name;
      return `<li><span>${esc(name)}</span><b>${k === 'item' ? mmss(e.sec) : ''}</b></li>`;
    }).join('');
    return `<div class="ed-panel"><ol class="hist-items">${rows}</ol>
      <div class="ed-tools"><button class="ed-btn" data-a="restore">${icon('undo')}戻す</button></div></div>`;
  }

  el.onclick = async (ev) => {
    const t = /** @type {HTMLElement} */ (ev.target).closest('button');
    if (!t) return;
    if (t.dataset.pick) {
      pick = pick === t.dataset.pick ? null : t.dataset.pick;
      old = null;
      draw();
      if (!pick) return;
      const want = pick;
      const c = list.find((x) => x.key === want);
      const [remote, path] = srcs[c.src];
      const r = await remote.read(path, c.sha).catch(() => ({ status: 0, json: null }));
      if (!alive || pick !== want) return;
      old = r.json;
      if (r.status !== 200) status = r.status;
      draw();
    } else if (t.dataset.a === 'restore' && old) {
      app.saveRoutine(E.restoreTo(app.raw[id], old, app.stamp()));
      app.go(`edit/${id}`);
    }
  };

  draw();
  Promise.all(srcs.map(([remote, path]) => remote.commits(path))).then((rs) => {
    if (!alive) return;
    status = (rs.find((r) => r.status !== 200) || rs[0]).status;
    list = rs.flatMap((r, src) => r.list.map((c) => ({ ...c, src, key: `${src}-${c.sha}` }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    draw();
  }).catch(() => { if (alive) { status = 0; list = []; draw(); } });
}

export function unmount() { alive = false; if (root) root.onclick = null; root = null; }
