// @ts-check
// 仲間となかよし度・プレゼント・思い出の絵の計算（2027-01-01・お世話_設計.md「GO」）。DOM・通信・時計は使わない。表＝data/friends.json・data/memories.json。
// 仲間を足す時は friends.json の friends に1つ足すだけ（ここに名前を書かない）。pt・runs・good は、後の戦いの強さにそのまま使える数字。
import { friendOf } from './care.js';

const enough = (stock, cost) => Object.entries(cost).every(([m, n]) => (stock[m] || 0) >= n);

/** 段（1〜5） @param {number} pt @param {number[]} steps 段ごとに要る点（1段目＝0） */
export const stageOf = (pt, steps) => Math.max(1, steps.filter((x) => pt >= x).length);

/** 今いっしょにいる仲間の id（選んでいない・表に無い時は先頭） */
export function whoOf(doc, table) {
  const id = doc.with?.who;
  return table.friends.some((f) => f.id === id) ? id : table.friends[0].id;
}

/**
 * 仲間の今：{ id, name, stage, pt, from, next, can, runs, good, gifts, uses }。from・next＝今の段の始まりと次の段の点（最後の段は next＝null）
 * can＝できるようになった事（pair・seal・letter・tomorrow・errand）・uses＝あげた物を使っている印
 */
export function friendView(doc, table, id) {
  const t = table.friends.find((f) => f.id === id) || table.friends[0];
  const f = friendOf(doc, t.id);
  const stage = stageOf(f.pt, table.steps);
  return { id: t.id, name: t.name, goodName: t.good.name, stage, pt: f.pt, from: table.steps[stage - 1], next: table.steps[stage] ?? null,
    can: table.can.slice(0, stage), runs: f.runs, good: f.good, gifts: f.gifts, uses: table.gifts.filter((g) => f.gifts[g.id] > 0).map((g) => g.use) };
}

export const can = (doc, table, id, what) => friendView(doc, table, id).can.includes(what);

/** プレゼントの今の要る数。最初の1つだけ少ない */
export const giftCost = (doc, table, gift) => (Object.keys(doc.crafted || {}).length ? gift.need : table.first);

/** プレゼントの棚：[{ id, name, use, cost, have, canCraft, given }] */
export function giftsView(doc, table, who) {
  const f = friendOf(doc, who);
  return table.gifts.map((g) => {
    const cost = giftCost(doc, table, g);
    return { id: g.id, name: g.name, use: g.use, cost, have: (doc.gifts || {})[g.id] || 0, canCraft: enough(doc.stock, cost), given: f.gifts[g.id] || 0 };
  });
}

/** 今日渡せるか：'ok'／'none'＝持っていない／'today'＝今日はもう渡した */
export function giveState(doc, who, gift, day) {
  if (!((doc.gifts || {})[gift] > 0)) return 'none';
  return friendOf(doc, who).gaveDay >= day ? 'today' : 'ok';
}

/** 一緒に済ませた流れ → まだ入っていない操作 @param {any} doc @param {any} table @param {string} who @param {string} day @param {string[]} runs */
export function withOps(doc, table, who, day, runs) {
  const has = new Set(doc.log.map((e) => e.id));
  return runs.filter((r) => !has.has(`with:${r}`)).map((r) => ({ id: `with:${r}`, act: 'with', day, who, pt: table.runPt, cap: table.runsPerDay }));
}

/** 得意のおまけ（その日の得意の時間 good.min 分ごとに1つ・1日 good.cap 個まで） @param {number} ms その日の得意の時間 */
export function bonusOps(doc, table, who, day, ms) {
  const g = table.friends.find((f) => f.id === who)?.good;
  if (!g) return [];
  const n = Math.min(g.cap, Math.floor(ms / (g.min * 60_000)));
  return Array.from({ length: n }, (_, i) => ({ id: `bonus:${day}|${i + 1}`, act: 'bonus', day, who, got: g.give })).filter((op) => !doc.log.some((e) => e.id === op.id));
}

/** その日のはんこの柄：段が上がる・はんこの台をもらうと増え、日ごとに順に替わる（クエストの印に使う。押せない段では null） */
export function sealOf(doc, table, who, day) {
  const v = friendView(doc, table, who);
  if (!v.can.includes('seal')) return null;
  const list = table.seals.filter((s) => (s.stage ? v.stage >= s.stage : v.gifts[s.gift] > 0));
  return list[Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) % list.length].id;
}

/** 節目の数。k：stage・runs・gift（渡した数）・quest（q の埋まった日数）・made（家具）・chest・full・letter */
export function memoryCount(doc, table, who, when) {
  const v = friendView(doc, table, who);
  const sum = (o) => /** @type {number[]} */ (Object.values(o || {})).reduce((a, b) => a + b, 0);
  switch (when.k) {
    case 'stage': return v.stage;
    case 'runs': return v.runs;
    case 'gift': return when.gift ? v.gifts[when.gift] || 0 : sum(v.gifts);
    case 'quest': return (doc.done || {})[when.q] || 0;
    case 'made': return Object.keys(doc.made).length;
    case 'chest': return doc.chests?.n || 0;
    case 'full': return doc.chests?.full || 0;
    case 'letter': return doc.letterN || 0;
    default: return 0;
  }
}

/** 新しく開く思い出の絵（1日 perDay 枚まで・絵がまだ無い物（img が無い）は出さない。絵が入ったら、次の日から順に出る） */
export function memoryOps(doc, pics, table, day) {
  const got = doc.memories || {};
  const today = Object.values(got).filter((m) => m.day === day).length;
  return pics.list.filter((p) => p.img && !got[p.id] && memoryCount(doc, table, p.who || table.friends[0].id, p.when) >= p.when.n)
    .slice(0, Math.max(0, pics.perDay - today)).map((p) => ({ id: `memory:${p.id}`, act: 'memory', day, pic: p.id }));
}
