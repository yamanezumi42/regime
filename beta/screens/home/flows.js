// @ts-check
// 流れの一覧の板（ホームの格子の印）（2027-01-01）：ホームに出す印のある流れの全部を、絵の札で3つずつ。押すと始める前の画面へ。
import { tile } from '../../ui/kit.js';
import { openSheet } from '../../ui/sheet.js';
import { grow, mid } from '../../ui/move.js';
import { esc } from '../fmt.js';

/** @param {any} app @param {(id: string, from: number[]) => void} open */
export function openFlows(app, open) {
  const list = [...app.routines.values()].filter((r) => r.home && !app.hiddenToday?.(r.id) && app.stepsOf(r.id).length);
  const s = openSheet(`<div class="k-tiles flows">${list.map((r) => tile(app.icons.flow(r.id, r), esc(r.name), { color: r.color || 'c1', attrs: `data-to="${esc(r.id)}"` })).join('')}</div>`, { label: '一覧', ui: 'regime/home/flows' });
  s.el.querySelectorAll('.k-tile').forEach((t, i) => {
    grow(t.querySelector('.k-tile-t'), 0.04 + Math.min(i, 11) * 0.014);
    t.addEventListener('click', () => { const from = mid(t.querySelector('.k-tile-t')); s.close(); open(/** @type {HTMLElement} */ (t).dataset.to || '', from); });
  });
}
