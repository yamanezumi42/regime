// @ts-check
// その日の予定（SPEC §3-8・§5-4）＝曜日の決まり＋その日のずらし＋繰り越し。画面も Claude もこの結果を見る。
// 日付は端末の暦の 'YYYY-MM-DD'。今の時刻は引数で受け取る（Date.now は使わない）。
import { flatten } from './flatten.js';

export const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const WD_JA = ['日', '月', '火', '水', '木', '金', '土'];

const p2 = (n) => String(n).padStart(2, '0');

/** 時刻（ミリ秒）→ 端末の暦の日付 */
export function dayKey(msTime) {
  const d = new Date(msTime);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

/** 1日の区切り（仮）：朝4時。夜中の 01:00 に始めた流れは前の日の分 */
export const DAY_START_H = 4;
export const logicalDay = (msTime) => dayKey(msTime - DAY_START_H * 3600 * 1000);

function toDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d.getTime());
}

export const weekday = (key) => toDate(key).getDay();

/** 'YYYY-MM-DD' → ずらしの置き場の月 'YYYY-MM' */
export const monthOf = (key) => key.slice(0, 7);

/** 日付の差（日数）。b − a */
export const daysBetween = (a, b) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);

/** その月の第何（1〜5）と、その月の最後の同じ曜日か */
export function nthOf(key) {
  const d = toDate(key).getDate();
  return { n: Math.ceil(d / 7), last: toDate(addDays(key, 7)).getMonth() !== toDate(key).getMonth() };
}

/**
 * 印の決まりがその日に当たるか（足すだけの形・どれか1つ当たれば入る）
 *   weekdays: ['mon', …]                毎週（everyWeeks があればその間隔）
 *   everyWeeks: 2, from: 'YYYY-MM-DD'     隔週＝from の日から数えて 0〜6日目・14〜20日目…の週だけ weekdays が効く
 *   nth: [{ n: 1, wd: 'wed' }, { n: -1, wd: 'fri' }]   第n 何曜日（n＝1〜5・-1＝最後）
 * everyWeeks が2以上で from が無い・壊れた時は、毎週と同じに扱う。
 */
export function tagOn(t, key) {
  if (!t) return false;
  const wd = WD[weekday(key)];
  if ((t.weekdays || []).includes(wd)) {
    const n = Number.isInteger(t.everyWeeks) && t.everyWeeks > 1 ? t.everyWeeks : 1;
    const ok = n === 1 || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.from || ''))
      || ((daysBetween(t.from, key) % (7 * n)) + 7 * n) % (7 * n) < 7;
    if (ok) return true;
  }
  if (Array.isArray(t.nth) && t.nth.length) {
    const { n, last } = nthOf(key);
    for (const r of t.nth) if (r && r.wd === wd && (r.n === n || (r.n === -1 && last))) return true;
  }
  return false;
}

/** その日に「その日の分」として入る印＝曜日の決まり＋ずらしで足した物−ずらしで外した物（繰り越しは含めない） */
function ownTags(key, ctx) {
  const tags = new Set();
  const defs = ctx.schedule?.tags || {};
  for (const [name, t] of Object.entries(defs)) if (tagOn(t, key)) tags.add(name);
  const sh = ctx.shifts?.[key] || {};
  for (const n of sh.add || []) tags.add(n);
  for (const n of sh.remove || []) tags.delete(n);
  return tags;
}

/**
 * その日の予定
 * 繰り越し（§10-9・2026-12-02 本人決定＝次の日の1日だけ）：carry の付いた印が前の日に「その日の分」として入っていて、
 * やり終えていなければ今日にも入れる。繰り越しで入った日にもやらなければ、そこで消える（次の次の日には出さない）。
 * 例：月曜にやらなければ火曜に出る・火曜もやらなければ水曜には出ない。
 * 前の日にずらしで足した（add）物は「その日の分」なので次の日へ繰り越す。ずらしで外した（remove）日は「入っていない」扱い。
 * 週をまたいでもよい・ほかの印（サウナ等）と重なっても両方入る。今日より後の日は「やる」とみなす。
 * 流れのどこにもその印の行が無い（runnable に無い）印は、やりようが無いので繰り越さない。
 * @param {string} key 日付
 * @param {{ schedule: any, shifts: Record<string, any>, today: string, runnable?: Set<string>,
 *   done: (key: string, tag: string) => boolean }} ctx
 */
export function dayPlan(key, ctx) {
  const wd = WD[weekday(key)];
  const tags = ownTags(key, ctx);
  const carried = new Set();
  const defs = ctx.schedule?.tags || {};
  const sh = ctx.shifts?.[key] || {};
  const removed = new Set(sh.remove || []);
  const prev = addDays(key, -1);
  if (prev < ctx.today) {
    const before = ownTags(prev, ctx);
    for (const [name, t] of Object.entries(defs)) {
      if (!t.carry || tags.has(name) || removed.has(name)) continue;
      if (ctx.runnable && !ctx.runnable.has(name)) continue;
      if (before.has(name) && !ctx.done(prev, name)) { tags.add(name); carried.add(name); }
    }
  }
  return {
    key, wd, tags, carried,
    off: new Set(sh.off || []),
    move: Array.isArray(sh.move) ? sh.move : [],
  };
}

/** 住所（night/n01/b03）の行を探す。{ entry, parent } か null */
export function findEntry(routines, addr) {
  const ids = String(addr).split('/');
  let r = routines.get(ids[0]);
  let entry = null;
  for (let i = 1; i < ids.length; i++) {
    if (!r) return null;
    entry = (r.items || []).find((e) => e.id === ids[i] && !e.del) || null;
    if (!entry) return null;
    if (i < ids.length - 1) r = entry.routine ? routines.get(entry.routine) : null;
  }
  return entry ? { entry, parent: r } : null;
}

/**
 * その日の流れの列：外す（off）・移す（move）・その日の印（days）を当てて平らにする。
 * move の行は元の流れから外し、移す先の流れの after の行の後ろ（無ければ最後）へ入れる。
 * @param {Map<string, any>} routines @param {string} flowId @param {ReturnType<typeof dayPlan> | null} day
 */
export function stepsFor(routines, flowId, day, opt = {}) {
  if (!day) return flatten(routines, flowId, opt);
  const off = new Set(day.off);
  const incoming = [];
  for (const m of day.move) {
    if (!m || !m.from) continue;
    off.add(m.from);
    if (m.to === flowId) {
      const hit = findEntry(routines, m.from);
      if (hit) incoming.push({ entry: hit.entry, after: m.after, from: m.from });
    }
  }
  let map = routines;
  if (incoming.length) {
    const flow = routines.get(flowId);
    if (!flow) throw new Error(`no routine ${flowId}`);
    const items = [...flow.items];
    for (const m of incoming) {
      let id = m.entry.id;
      while (items.some((e) => e.id === id)) id = `m${id}`;
      const at = m.after ? items.findIndex((e) => e.id === m.after) : -1;
      const row = { ...m.entry, id };
      delete row.days;
      for (const a of [...off]) if (a.startsWith(`${m.from}/`)) off.add(`${flowId}/${id}${a.slice(m.from.length)}`);
      if (at >= 0) items.splice(at + 1, 0, row); else items.push(row);
    }
    map = new Map(routines);
    map.set(flowId, { ...flow, items });
  }
  return flatten(map, flowId, { ...opt, days: day.tags, off });
}

/**
 * 寝る時刻を越えるか（§6-4-4）。寝る時刻は「今から6時間前より後の、いちばん近い HH:MM」。
 * 例（23:30）：22:00 に 23:45 で終わる＝越える。01:00（寝る時刻の後）はどこで終わっても越える。朝 07:00 は越えない。
 */
/** 流れの中にある「その日だけ入る印」（days）の一覧 */
export function tagsInFlows(routines) {
  const out = new Set();
  for (const r of routines.values()) for (const e of r.items || []) if (e.days && !e.del) out.add(e.days);
  return out;
}

export function crossesBedtime(endMs, nowMs, bedtime) {
  const m = String(bedtime || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return false;
  const back = nowMs - 6 * 3600 * 1000;
  const d = new Date(back);
  const bt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Number(m[1]), Number(m[2]));
  if (bt.getTime() <= back) bt.setDate(bt.getDate() + 1);
  return endMs > bt.getTime();
}

/**
 * その日に印（tag）の付いた項目をやり終えたか。runs＝端末の記録（{ events: [{ t(ms), k, … }] } の列）。
 * その日に始めた流れの中で、印の付いた項目が1つ以上あり、全部が done か next で終わっていれば「やった」。
 * 印の中に部品（part:train など）があれば、部品の終わりだけで決める（2026-12-01 本人：水を飲むを飛ばしても筋トレは済み）。
 */
export function tagDone(runs, key, tag) {
  for (const r of runs) {
    const startEv = r.events.find((e) => e.k === 'run_start');
    if (!startEv || logicalDay(startEv.t) !== key) continue;
    const tagged = r.events.filter((e) => e.k === 'item_start' && e.tag === tag);
    const parts = tagged.filter((e) => e.isPart);
    const addrs = new Set((parts.length ? parts : tagged).map((e) => e.item));
    if (!addrs.size) continue;
    const ok = new Set(r.events.filter((e) => e.k === 'item_end' && addrs.has(e.item) && (e.how === 'done' || e.how === 'next'))
      .map((e) => e.item));
    if ([...addrs].every((a) => ok.has(a))) return true;
  }
  return false;
}
