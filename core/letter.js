// @ts-check
// フミの夜の手紙（2027-01-01・お世話_設計.md「GO」）。その日の本当の記録から1通。DOM・通信・時計は使わない。文の型＝data/letters.json。
// 記録に無い事・していない事は書かない（数が0の物は候補に入らない）。何もしなかった日は、その事に触れない短い手紙（quiet）。
// 前の日の手紙で使った型は使わない。最近の5通で使った型も、ほかに候補があれば避ける。同じ日は何度作っても同じ手紙。
import { logicalDay, addDays } from './plan.js';
import { rnd } from './loot.js';
import { friendOf } from './care.js';

/**
 * 今、書く日。就寝の時刻の leadMin 分前を過ぎていれば今日・まだなら昨日（夜に開かなかった日の分）
 * @param {number} now @param {string|undefined} bedtime 'HH:MM' @param {number} leadMin
 */
export function letterDay(now, bedtime, leadMin) {
  const m = String(bedtime || '').match(/^(\d{1,2}):(\d{2})$/) || ['', '0', '00'];
  const from4 = (min) => (min - 240 + 1440) % 1440; // 朝4時からの分
  const d = new Date(now);
  const today = logicalDay(now);
  return from4(d.getHours() * 60 + d.getMinutes()) >= from4(Number(m[1]) * 60 + Number(m[2])) - leadMin ? today : addDays(today, -1);
}

/**
 * その日の事実：{ 種類: { n?, name? } }。無い物は入れない
 * @param {{ day: string, quests: any[], local: any, daily: any, doc: any, who: string, pieces: any[], gifts: any[] }} o
 */
export function factsOf(o) {
  /** @type {Record<string, { n?: number, name?: string }>} */
  const f = {};
  const add = (k, n, more = {}) => { if (n > 0) f[k] = { n, ...more }; };
  const n = Object.fromEntries(o.quests.map((q) => [q.id, q.n]));
  for (const k of ['teeth', 'wash', 'bath', 'study', 'protein', 'room']) add(k, n[k]);
  if (o.daily?.med) add('med', 1); else if (o.daily?.medHand) add('medSaid', 1);
  const noFood = (o.daily?.quest?.none || []).includes('food');
  if (noFood) add('foodNone', 1); else add('food', n.food);
  if (o.daily?.train) add('train', 1);
  for (const [k, v] of Object.entries(o.local?.rows || {})) if (!(k in n)) add(k, v);
  add('runs', o.local?.runs.length || 0);
  const moved = Math.floor((o.local?.moved || 0) / 60_000);
  if (moved >= 10) add('moved', moved);
  const made = o.doc.log.filter((e) => e.act === 'make' && logicalDay(Date.parse(e.at)) === o.day).at(-1);
  if (made) add('made', 1, { name: o.pieces.find((p) => p.id === made.piece)?.name || '' });
  const gift = o.doc.log.find((e) => e.act === 'give' && e.day === o.day && e.who === o.who);
  if (gift) add('gift', 1, { name: o.gifts.find((g) => g.id === gift.gift)?.name || '' });
  const filled = o.quests.filter((q) => q.n >= q.need).length;
  if (filled === o.quests.length) add('full', 1); else add('filled', filled);
  if (filled) add('marks', /** @type {number[]} */ (Object.values(o.doc.done || {})).reduce((a, b) => a + b, 0));
  if (friendOf(o.doc, o.who).runs && f.runs) add('allRuns', friendOf(o.doc, o.who).runs);
  return f;
}

const fill = (text, v) => text.replace('{n}', String(v?.n ?? '')).replace('{name}', v?.name || '');

/** 候補から1つ（重さ w・seed で決まる）。hard＝使わない型・soft＝なるべく使わない型 */
function pickOne(list, seed, hard, soft) {
  const ok = list.filter((x) => !hard.has(x.id));
  const fresh = ok.filter((x) => !soft.has(x.id));
  const from = fresh.length ? fresh : ok;
  return from.map((x) => ({ x, s: -Math.log(rnd(`${seed}|${x.id}`) || 1e-9) / (x.w || 1) })).sort((a, b) => a.s - b.s)[0]?.x;
}

/**
 * 手紙を1通作る。{ ids: 使った型, text: 改行つきの本文 }
 * @param {Record<string, any>} facts @param {any} table data/letters.json @param {any[]} past これまでの手紙（古い順） @param {string} day
 */
export function compose(facts, table, past, day) {
  const before = past.filter((l) => l.day < day);
  const hard = new Set(before.at(-1)?.ids || []);
  const soft = new Set(before.slice(-5).flatMap((l) => l.ids));
  const pick = (list, seed) => pickOne(list, `${day}|${seed}`, hard, soft);
  const body = table.body.filter((b) => facts[b.on] && facts[b.on].n >= (b.min || 1));
  const a = pick(body, 'a');
  if (!a) { const q = pick(table.quiet, 'q'); return { ids: [q.id], text: q.text }; }
  const group = (b) => b.group || b.on; // 2つ目は別の話（数の話を2つ並べない）
  const b = pick(body.filter((x) => group(x) !== group(a)), 'b');
  const close = pick(table.close, 'c');
  const list = [a, b].filter(Boolean);
  return { ids: [...list, close].map((x) => x.id), text: [...list.map((x) => fill(x.text, facts[x.on])), close.text].join('\n') };
}

/** 受け取る手紙（明日の自分へ）：前の日までに預けて、まだ受け取っていない物の古い方から @returns {{ day: string, text: string, at: string }[]} */
export const mailFor = (doc, today) => Object.entries(doc.mail || {}).filter(([d, m]) => d < today && !m.got && m.text).sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, m]) => ({ day, text: m.text, at: m.at }));
