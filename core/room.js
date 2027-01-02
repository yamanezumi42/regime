// @ts-check
// リュズの部屋の持ち物（2027-01-01）。正本＝非公開 regime-records の room/room.json（試し版は room/beta.json）。DOM・通信・時計は使わない。
// 端末の操作は1件ずつ（op）：get＝素材が出た・swap＝2つを1つに変えた・make＝家具を作った・put＝置き場所を動かした。
// 同じ名札（id）の操作は2回当てない。足りない時の make・swap は何もしない（数が0より下にならない）。減るのは作る・変える時だけ。
// 表（家具・要る数・素材）＝data/room.json。ここには家具の名前を書かない。
import { cmpStamp } from './merge.js';
import { applyCare } from './care.js';

/** 当てた操作の控えを持つ数（二重に入れないため。古い物は Git の履歴にある） */
const KEEP = 800;

export const emptyDoc = () => ({ schema: 1, updated_at: '', stock: {}, made: {}, place: {}, log: [] });

/** 素材の一覧を数にする（['wood','wood'] → { wood: 2 }） */
export const tally = (list) => list.reduce((a, m) => ({ ...a, [m]: (a[m] || 0) + 1 }), {});
const enough = (stock, cost) => Object.entries(cost).every(([m, n]) => (stock[m] || 0) >= n);
const take = (stock, cost) => Object.entries(cost).reduce((a, [m, n]) => ({ ...a, [m]: (a[m] || 0) - n }), stock);

/** 操作1つを当てる（元は変えない。何も変わらない時は同じ物を返す） @param {any} doc @param {any} op */
export function applyOp(doc, op) {
  const updated_at = Date.parse(op.at) > (Date.parse(doc.updated_at) || 0) ? op.at : doc.updated_at;
  if (op.act === 'put') {
    const was = doc.place[op.piece];
    const stamp = { at: op.at, by: op.by, seq: op.seq };
    if (was && cmpStamp(stamp, was.stamp) <= 0) return doc;
    return { ...doc, updated_at, place: { ...doc.place, [op.piece]: { x: op.x, y: op.y, stamp } } };
  }
  if (doc.log.some((e) => e.id === op.id)) return doc;
  const log = (more) => [...doc.log, { id: op.id, at: op.at, act: op.act, ...more }].slice(-KEEP);
  if (op.act === 'get') return { ...doc, updated_at, stock: { ...doc.stock, [op.mat]: (doc.stock[op.mat] || 0) + 1 }, log: log({ mat: op.mat }) };
  if (op.act === 'swap') {
    const cost = tally(op.from);
    if (op.from.length !== 2 || !op.to || !enough(doc.stock, cost)) return doc;
    const stock = take(doc.stock, cost);
    return { ...doc, updated_at, stock: { ...stock, [op.to]: (stock[op.to] || 0) + 1 }, log: log({ from: op.from, to: op.to }) };
  }
  if (op.act === 'make') {
    if (doc.made[op.piece] || !enough(doc.stock, op.cost)) return doc;
    return { ...doc, updated_at, stock: take(doc.stock, op.cost), made: { ...doc.made, [op.piece]: op.at }, log: log({ piece: op.piece, cost: op.cost }) };
  }
  return applyCare(doc, op, { updated_at, log, enough, take }); // クエスト・仲間・手紙・思い出（care.js）
}

export const applyOps = (doc, ops) => (ops || []).reduce(applyOp, doc);

/** 家具の全部（シリーズをまたぐ） */
export const piecesOf = (table) => table.series.flatMap((s) => s.pieces);

/** 今の要る数。最初の1つだけは、小さい家具が少ない数で作れる */
export const costOf = (doc, piece) => (piece.first && !Object.keys(doc.made).length ? piece.first : piece.need);

/** 今すぐ作れるか */
export const canMake = (doc, piece) => !doc.made[piece.id] && enough(doc.stock, costOf(doc, piece));

/** まだ作っていない家具の全部に足りない数 */
export function lackOf(doc, pieces) {
  const want = {};
  for (const p of pieces) if (!doc.made[p.id]) for (const [m, n] of Object.entries(costOf(doc, p))) want[m] = (want[m] || 0) + n;
  return Object.fromEntries(Object.entries(want).map(([m, n]) => [m, Math.max(0, n - (doc.stock[m] || 0))]));
}

/** この回で出た素材（数） */
export const gotIn = (doc, run) => tally(doc.log.filter((e) => e.act === 'get' && e.id.startsWith(`${run}|`)).map((e) => e.mat));

/** この回で出た分で、新しく作れるようになった家具 */
export function newlyReady(doc, pieces, run) {
  const got = gotIn(doc, run);
  const before = { ...doc, stock: take(doc.stock, got) };
  return pieces.filter((p) => canMake(doc, p) && !canMake(before, p));
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * 置ける所に収める（at＝見えている絵の下の真ん中・部屋の幅と高さに対する割合）。壁の物は壁の中、床の物は床の中
 * @param {any} piece @param {number[]} ratio 背景の幅と高さ @param {number} floor 床が始まる高さ（割合）
 */
export function fitAt(piece, ratio, floor, x, y) {
  const [x0, y0, x1, y1] = piece.box;
  const half = ((x1 - x0) * piece.w) / 2;
  const h = (y1 - y0) * piece.w * (ratio[0] / ratio[1]);
  const [lo, hi] = piece.on === 'wall' ? [h + 0.02, floor - 0.06] : piece.on === 'flat' ? [floor + h, 0.99] : [floor + 0.04, 0.985];
  return { x: r3(clamp(x, half, 1 - half)), y: r3(clamp(y, lo, hi)) };
}

/** 絵（余白つきの正方形）の置き場所：left・width は幅、top は高さに対する割合（%）。前後 z＝壁 → 敷物 → 手前ほど前 */
export function boxOf(piece, at, ratio) {
  const [x0, , x1, y1] = piece.box;
  const mid = piece.flip ? 1 - (x0 + x1) / 2 : (x0 + x1) / 2;
  return { left: (at.x - mid * piece.w) * 100, top: (at.y - y1 * piece.w * (ratio[0] / ratio[1])) * 100, width: piece.w * 100, z: zOf(piece.on, at.y) };
}
/**
 * 次に過ごす家具を選ぶ。寝る家具は、夜だけ選ばれやすい @template {{ p: any }} T @param {T[]} list @param {boolean} night @param {() => number} rnd @returns {T|undefined}
 */
export function pickStay(list, night, rnd) {
  const w = list.map((s) => (s.p.rest?.as === 'sleep' && night ? 4 : s.p.rest ? 1.5 : 1));
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  return list.find((_, i) => (r -= w[i]) < 0) || list[list.length - 1];
}
/** 就寝の時刻の前後か（1時間半前〜6時間後） @param {number} min 今（0時からの分） @param {string} [bedtime] 'HH:MM' */
export function isNight(min, bedtime) {
  const m = String(bedtime || '').match(/^(\d{1,2}):(\d{2})$/) || ['', '0', '00'];
  return (min - (Number(m[1]) * 60 + Number(m[2]) - 90) + 2880) % 1440 <= 450;
}
export const zOf = (on, y) => (on === 'wall' ? 1 : on === 'flat' ? 2 : 10 + Math.round(y * 100));
