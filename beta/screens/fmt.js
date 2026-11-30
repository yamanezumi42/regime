// @ts-check
// 画面で使う数字の書き方。
export function mmss(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** 残り（ミリ秒）→ 表示。端数は切り上げ（0.2秒残りは 0:01） */
export function leftText(ms) { return mmss(Math.ceil(ms / 1000)); }

export function hhmm(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function signed(sec) {
  if (sec === 0) return '±0:00';
  return `${sec > 0 ? '+' : '−'}${mmss(Math.abs(sec))}`;
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function runId(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `r${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${Math.random().toString(36).slice(2, 4)}`;
}

const TAG_NAMES = { train: '筋トレ', sauna: 'サウナ' };
/** 予定の印の名前（schedule.json の name があればそれ） */
export function tagName(app, t) {
  return app.schedule?.tags?.[t]?.name || TAG_NAMES[t] || t;
}

const PART_NAMES = { tomorrow: '明日の予告', pomodoro: 'ポモドーロ', weather: '天気', reason: '中断の理由', health: '健康', train: '筋トレ', alarm: '時刻のきっかけ' };
/** 部品の名前 */
export function partName(id) { return PART_NAMES[id] || id; }
