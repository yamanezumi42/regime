// @ts-check
// 健康データ（SPEC §3-20・§5-6）。非公開の置き場 health/YYYY/MM/DD.json（iPhone のショートカットが書く）を日ごとに並べる。
// ファイルの形（出来事の列）：
//   { "schema": 1, "device": "iphone", "events": [
//       { "t": "2026-12-01T07:05:00+09:00", "k": "sleep", "day": "2026-12-01", "min": 412 },
//       { "t": "2026-12-01T07:05:00+09:00", "k": "steps", "day": "2026-11-30", "n": 8231 } ] }
//   sleep の day＝起きた日・min＝眠った分。steps の day＝数えた日・n＝歩数。
//   どの日の値かは出来事の day で決める（ファイル名の日ではない）。同じ日・同じ k が何度かあれば t の新しい方。
import { addDays } from './plan.js';

const DAY_RE = /^\d{4}-\d\d-\d\d$/;

/** @param {any[]} files 置き場から読んだファイルの中身 */
export function healthDays(files) {
  /** @type {Map<string, { day: string, sleepMin: number|null, steps: number|null, ts: Record<string,string> }>} */
  const m = new Map();
  for (const f of files || []) {
    for (const e of (f && Array.isArray(f.events) ? f.events : [])) {
      if (!e || !DAY_RE.test(String(e.day))) continue;
      const key = e.k === 'sleep' ? 'sleepMin' : e.k === 'steps' ? 'steps' : null;
      const v = e.k === 'sleep' ? Number(e.min) : Number(e.n);
      if (!key || !Number.isFinite(v) || v < 0) continue;
      let x = m.get(e.day);
      if (!x) { x = { day: e.day, sleepMin: null, steps: null, ts: {} }; m.set(e.day, x); }
      const t = String(e.t || '');
      if (x.ts[key] != null && x.ts[key] > t) continue;
      x.ts[key] = t;
      x[key] = Math.round(v);
    }
  }
  return m;
}

/** 今日からさかのぼって n 日分（新しい日が先頭）。値の無い日は null */
export function lastDays(files, today, n = 7) {
  const m = healthDays(files);
  const out = [];
  for (let i = 0; i < n; i++) {
    const day = addDays(today, -i);
    const x = m.get(day);
    out.push({ day, sleepMin: x ? x.sleepMin : null, steps: x ? x.steps : null });
  }
  return out;
}

/** 平均（値のある日だけ）。無ければ null */
export function avg(rows, key) {
  const v = rows.map((r) => r[key]).filter((x) => x != null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

/** 読む月の置き場：今月と、n 日さかのぼると前の月に入る時は前の月も */
export function healthDirs(today, n = 7) {
  const dir = (k) => `health/${k.slice(0, 4)}/${k.slice(5, 7)}`;
  const first = addDays(today, -(n - 1));
  return first.slice(0, 7) === today.slice(0, 7) ? [dir(today)] : [dir(today), dir(first)];
}
