// @ts-check
// 集計（SPEC §4-1 の6・§3-12）：続いた日数・日ごとのやった/やらなかった・流れごと・項目ごと。
// 端末に残した記録（ports/history.js）から毎回計算する（core/stats.js）。見せ方は最小（§10-2 は見本で後に決める）。
import { streak, daysDone, itemStats, flowStats } from '../../core/stats.js';
import { liveRuns, countedRuns } from '../../core/fix.js';
import { mountList, offFlows } from './list.js';
import { flatten } from '../../core/flatten.js';
import { mmss, esc, partName } from '../fmt.js';

/** @param {HTMLElement} el @param {any} app */
export function mount(el, app) {
  el.onclick = null;
  const one = (location.hash.match(/^#\/stats\/([\w-]+)/) || [])[1];
  if (one) { mountList(el, app, one); return; }
  // 削除した記録と「集計に入れない」流れは数えない（core/fix.js）。外した流れも表には名前だけ出す（押せば一覧）
  const off = offFlows(app);
  const all = app.history.runs();
  const runs = countedRuns(all, off);
  const today = app.today();
  const names = new Map();
  for (const r of app.routines.values()) {
    if (!r.home) continue;
    try { for (const s of flatten(app.routines, r.id, { days: app.runnable })) names.set(s.addr, s.part ? partName(s.part) : s.name); } catch { /* 弾かれた物 */ }
  }
  const days = daysDone(runs, today, 28).reverse();
  const fl = flowStats(liveRuns(all));
  const it = itemStats(runs).sort((a, b) => a.addr.localeCompare(b.addr));
  const flowName = (id) => app.raw[id]?.name || id;
  el.innerHTML = `
  <div class="stt">
    <h1 class="set-title">集計</h1>
    <section class="stt-big">
      <b>${streak(runs, today)}</b><span>日</span>
    </section>
    <section class="stt-days">
      ${days.map((d) => `<i class="${d.done ? 'is-done' : d.started ? 'is-part' : ''}" title="${d.day}"></i>`).join('')}
    </section>
    <div class="stt-cards"></div>
    <section class="set-group">
      <table class="stt-t">
        <thead><tr><th>流れ</th><th data-tip="始めた回数">回数</th><th data-tip="最後まで終えた回数">完了</th><th data-tip="1回にかかった時間の平均">平均</th><th data-tip="かけた時間の合計">合計</th></tr></thead>
        <tbody>${fl.map((f) => (off.includes(f.flow)
          ? `<tr class="is-off"><td><a class="stt-link" href="#/stats/${esc(f.flow)}" data-tip="押すと記録の一覧">${esc(flowName(f.flow))}</a></td><td></td><td></td><td></td><td></td></tr>`
          : `<tr><td><a class="stt-link" href="#/stats/${esc(f.flow)}" data-tip="押すと記録の一覧">${esc(flowName(f.flow))}</a></td><td>${f.n}</td><td>${f.done}</td>
          <td>${f.avg == null ? '' : mmss(f.avg)}</td><td>${mmss(f.total)}</td></tr>`)).join('')}</tbody>
      </table>
    </section>
    <section class="set-group">
      <table class="stt-t">
        <thead><tr><th>項目</th><th data-tip="やった回数">回数</th><th data-tip="予定の時間">予定</th><th data-tip="実際にかかった時間の平均。予定より遅いと色が変わる">平均</th><th data-tip="飛ばした回数">飛ばし</th></tr></thead>
        <tbody>${it.map((x) => `<tr class="${x.avg != null && x.avg > x.plan ? 'is-late' : ''}"><td>${esc(names.get(x.addr) || x.addr.split('/').pop())}</td>
          <td>${x.n}</td><td>${mmss(x.plan)}</td><td>${x.avg == null ? '' : mmss(x.avg)}</td><td>${x.skip || ''}</td></tr>`).join('')}</tbody>
      </table>
    </section>
  </div>`;
  // 差し込み口 stats.card（§6-3）：部品ごとに箱を1つ
  const host = /** @type {HTMLElement} */ (el.querySelector('.stt-cards'));
  cards = app.slotParts('stats.card').map((p) => {
    const box = document.createElement('div');
    host.appendChild(box);
    try { p.mod.mount('stats.card', box); } catch { box.remove(); }
    return () => { try { p.mod.unmount?.('stats.card', box); } catch { /* 外すだけ */ } };
  });
}

let cards = [];
export function unmount() { cards.forEach((f) => f()); cards = []; }
