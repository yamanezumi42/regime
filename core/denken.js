// @ts-check
// 電験アプリとの連動の計算（SPEC §3-14・連動_電験.md）。通信と時計は持たない（呼ぶ側が渡す）。
// 置き場 regime-records の denken/now.json（今の状態）と denken/YYYY/MM/DD/*.json（出来事）を読む側の計算だけ。
import { dayKey } from './plan.js';

export const NOW_PATH = 'denken/now.json';
/** 開いているとみなす：state が open かつ at が7分以内（連動_電験.md §1） */
export const FRESH_MS = 7 * 60_000;
export const POLL_MS = 15_000;
const DAY_MS = 86_400_000;

/** now.json が「電験アプリが前に出ている」か */
export function isOpen(j, now) {
  if (!j || j.app !== 'denken' || j.state !== 'open' || typeof j.session !== 'string' || !j.session) return false;
  const at = Date.parse(j.at);
  return Number.isFinite(at) && Math.abs(now - at) <= FRESH_MS;
}

/** まだ使っていない session で開いていれば、その session。無ければ null */
export function newSession(j, now, seen = []) {
  return isOpen(j, now) && !seen.includes(j.session) ? j.session : null;
}

/** 'YYYY-MM-DD' → 出来事のフォルダ */
export const dirOf = (key) => `denken/${key.slice(0, 4)}/${key.slice(5, 7)}/${key.slice(8, 10)}`;

/** 読むフォルダ：from の前の日から to の日まで（暦の日） */
export function dirsBetween(from, to) {
  const keys = [];
  const last = dayKey(to);
  for (let t = from - DAY_MS, i = 0; i < 10; t += DAY_MS, i++) {
    const k = dayKey(t);
    if (!keys.includes(k)) keys.push(k);
    if (k === last) break;
  }
  return keys.map(dirOf);
}

/**
 * active の秒のうち、[from, to] にかかった分の合計（秒・四捨五入）。区間が端にかかる時は、かかった割合だけ数える。
 * @param {any[]} files 出来事のファイルの中身
 */
export function activeSec(files, from, to) {
  let s = 0;
  for (const f of files || []) {
    if (!f || f.app !== 'denken' || !Array.isArray(f.events)) continue;
    for (const e of f.events) {
      if (!e || e.k !== 'active') continue;
      const a = Date.parse(e.from);
      const b = Date.parse(e.t);
      const sec = Number(e.sec);
      if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(sec) || sec < 0 || b < a) continue;
      if (b === a) { if (a >= from && a <= to) s += sec; continue; }
      const lo = Math.max(a, from);
      const hi = Math.min(b, to);
      if (hi > lo) s += sec * (hi - lo) / (b - a);
    }
  }
  return Math.round(s);
}

/**
 * ポモドーロの間（数える範囲）：始まり＝集中を始めた時（電験を待った時は待ちが終わった時）、終わり＝ポモドーロの最後の歩が終わった時。
 * @param {any} st 実行の状態（steps・events）
 * @returns {{ from: number, to: number } | null}
 */
export function pomoWindow(st) {
  if (!st || !Array.isArray(st.steps) || !Array.isArray(st.events)) return null;
  const pomo = new Set(st.steps.filter((s) => s && s.pomo).map((s) => s.addr));
  if (!pomo.size) return null;
  const ev = st.events;
  const startEv = ev.find((e) => e.k === 'item_start' && pomo.has(e.item));
  if (!startEv) return null;
  const go = ev.find((e) => e.k === 'part' && e.part === 'pomodoro' && e.ev === 'go');
  const ends = ev.filter((e) => e.k === 'item_end' && pomo.has(e.item));
  const from = go ? go.t : startEv.t;
  const to = ends.length ? ends[ends.length - 1].t : null;
  if (to == null || to <= from) return null;
  return { from, to };
}
