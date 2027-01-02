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

/** 幅のある数（2026-12-02 本人：「どちらか」のある流れは短い方〜長い方）。同じなら1つ */
export function span(a, b, f) { const x = f(a), y = f(b); return x === y ? x : `${x}〜${y}`; }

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

const TAG_NAMES = { train: '筋トレ', sauna: 'サウナ', gomi: 'ゴミ捨て' };
/** 予定の印の名前（schedule.json の name があればそれ） */
export function tagName(app, t) {
  return app.schedule?.tags?.[t]?.name || TAG_NAMES[t] || t;
}

const PART_NAMES = { tomorrow: '明日の予告', pomodoro: 'ポモドーロ', weather: '天気', reason: '中断の理由', health: '健康', train: '筋トレ', alarm: '時刻のきっかけ', gcal: 'Google カレンダー' };
/** 部品の名前 */
export function partName(id) { return PART_NAMES[id] || id; }

const PART_TIPS = {
  tomorrow: '流れの最後に、明日の曜日と予定（筋トレあり・Google の予定）を読み上げる',
  pomodoro: '勉強の流れで、集中と休憩を決まった分ずつ繰り返す',
  weather: '朝の流れで、今日の最高気温と降水確率を読み上げる',
  reason: '途中で終えた時に、理由を4つから選んで記録に残す',
  health: '集計に、睡眠時間と歩数の7日分を出す（iPhone のショートカットが書く）',
  train: '筋トレの日に、流れの中へ筋トレの1歩を入れる',
  alarm: '決めた時刻に通知を出し、押すとその流れの START 待ちを開く',
  gcal: 'Google の「リジーム」カレンダーへ、筋トレ・ゴミ捨てなどの予定を30日分書く。予定表の日に、予定を足す欄も出す',
};
/** 部品が何をするか（長押しの吹き出し） */
export function partTip(id) { return PART_TIPS[id] || ''; }

/** 分 → 「48分」「1時間28分」 */
export const minText = (m) => (m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}` : `${m}分`);
/** 長さの字：分だけ（「どちらか」がある流れは 短い方〜長い方） */
export const lenText = (min, max) => { const a = Math.max(1, Math.round(min / 60)), b = Math.max(1, Math.round(max / 60)); return a === b ? minText(a) : `${minText(a)}〜${minText(b)}`; };
