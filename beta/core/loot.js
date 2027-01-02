// @ts-check
// 素材が出る計算（2027-01-01 本人・お世話_設計.md「作る物」）。DOM・通信・時計は使わない。
// 動いた時間の数え方は休憩と同じ（rest.js の spans）。次の素材までの間は、0〜20分のどこか（平均10分・20分で必ず）。表＝data/room.json。
// 間も種類も「回の id と行」から決まる乱数なので、開き直し・続きから・記録の送り直しで変わらない。素材の名札（id）も同じ決まり＝二重に入らない。
import { spans, isCalmItem } from './rest.js';
import { SHORT_RATE } from './learn.js';

const MIN = 60_000;
/** 予定の4分の1未満で終えても、動いたのがこれ以上なら早送りとみない（長い行を途中で終えた時） */
const FAST_MS = MIN;

/** 文字列 → 0以上1未満（同じ文字列はいつも同じ） */
export function rnd(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 数えない行：ポモドーロの休み・休んでいるのと同じ行 */
const isOff = (item) => (item.pomo ? !/\/w\d+$/.test(item.item) : isCalmItem(item));

/**
 * 行ごとの動いた時間（ミリ秒）。数えない＝止めた分・休憩・下へはじいた行・早送りした行（予定の4分の1未満で終えた行）
 * @param {any[]} events @param {number} [now] 今の行の途中までも入れる @param {number} [capMs] 1行の上限（測りっぱなしの行）
 * @returns {{ key: string, ms: number, item: any, how: string, t: number }[]} key＝行の住所と、この回で何回目に始めたか・item＝始めた時の出来事・t＝終えた時刻
 */
export function movedRows(events, now, capMs = Infinity) {
  const nth = new Map();
  const out = [];
  for (const { item, how = '', t = 0, got = [] } of spans(events, now)) {
    if (!item) continue;
    const n = (nth.get(item.item) || 0) + 1;
    nth.set(item.item, n);
    const ms = Math.min(capMs, got.reduce((a, [x, y]) => a + y - x, 0));
    const fast = ms < FAST_MS && ms < ((Number(item.planSec) || 0) * 1000) / SHORT_RATE && ['done', 'next', ''].includes(how);
    if (how === 'skip' || fast || isOff(item)) continue;
    out.push({ key: `${item.item}#${n}`, ms, item, how, t });
  }
  return out;
}

/** 次の素材までの間（ミリ秒） */
const gapOf = (seed, [a, b]) => (a + rnd(seed) * (b - a)) * MIN;

/**
 * 1回の流れで出る素材。
 * @param {{ run: string, events: any[] }} r @param {number|null|undefined} left この回を始めた時の、次の素材までの残り（ミリ秒・無ければこの回で決める）
 * @param {{ gapMin: number[], capMin?: number }} table @param {number} [now]
 * @returns {{ ids: string[], left: number }} ids＝出た素材の名札・left＝次までの残り
 */
export function drops(r, left, table, now) {
  let rest = left ?? gapOf(`${r.run}|first`, table.gapMin);
  const ids = [];
  for (const { key, ms } of movedRows(r.events, now, (table.capMin || Infinity) * MIN)) {
    let t = ms;
    for (let k = 0; t >= rest; k++) {
      t -= rest;
      const id = `${r.run}|${key}|${k}`;
      ids.push(id);
      rest = Math.max(1000, gapOf(`${id}|gap`, table.gapMin));
    }
    rest -= t;
  }
  return { ids, left: rest };
}

/**
 * 素材の種類。今作れる家具に足りない物が少し出やすい（重さ＝1＋bias×足りない数の割合×種類の数）
 * @param {string} id 名札 @param {string[]} mats @param {Record<string, number>} lack 足りない数 @param {number} bias
 */
export function kindOfDrop(id, mats, lack, bias) {
  const all = mats.reduce((a, m) => a + (lack[m] || 0), 0);
  const w = mats.map((m) => 1 + (all ? (bias * mats.length * (lack[m] || 0)) / all : 0));
  let x = rnd(`${id}|kind`) * w.reduce((a, b) => a + b, 0);
  const i = w.findIndex((v) => (x -= v) < 0);
  return mats[i < 0 ? mats.length - 1 : i];
}
