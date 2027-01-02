// @ts-check
// お世話の操作を当てる所（2027-01-01・お世話_設計.md「GO」）。room.js の applyOp から呼ばれる＝持ち物の正本は部屋と同じ room/room.json。
// 操作（op）：quest＝クエストが埋まった・chest＝宝箱・check＝部屋の点検を押した・bonus＝得意のおまけ・errand＝留守の間の素材・
//   with＝一緒に済ませた流れ・take＝連れて行く仲間を替えた・craft＝プレゼントを作った・give＝渡した・memory＝思い出の絵・
//   letter＝夜の手紙・read＝読んだ・mail＝明日の自分への手紙を預けた・mailed＝受け取った。
// 名札（id）が日・回・品から決まるので、どの端末から何度送っても1回だけ入る。増える物は減らない（減るのは作る・渡す時だけ）。
// 足した欄（無ければ空と同じ）：done＝クエストごとに埋まった日数・chests＝{ n, full }・friends＝{ 仲間: { pt, runs, good, gaveDay, gifts } }・
//   with・gifts＝持っているプレゼント・crafted＝作った数・memories＝{ 絵: { at, day } }・letters・letterN・mail＝{ 日: { text, at, got } }
import { cmpStamp } from './merge.js';

/** 手元に置く手紙の数（古い物は Git の履歴にある） */
const KEEP_LETTERS = 120;
const KEEP_MAIL = 60;

const plus = (o, got) => Object.entries(got || {}).reduce((a, [m, n]) => ({ ...a, [m]: (a[m] || 0) + n }), o || {});
export const friendOf = (doc, who) => ({ pt: 0, runs: 0, good: 0, gaveDay: '', gifts: {}, ...((doc.friends || {})[who] || {}) });
const withFriend = (doc, who, change) => ({ ...(doc.friends || {}), [who]: { ...friendOf(doc, who), ...change } });
const last = (o, n) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-n));

/**
 * 操作1つを当てる（何も変わらない時は同じ doc を返す）。同じ id の2回目は room.js が先に止める
 * @param {any} doc @param {any} op @param {{ updated_at: string, log: (more: any) => any[], enough: Function, take: Function }} h
 */
export function applyCare(doc, op, h) {
  const out = (change, more) => ({ ...doc, updated_at: h.updated_at, ...change, log: h.log(more) });
  const { day, who } = op;
  switch (op.act) {
    case 'quest':
      return out({ stock: plus(doc.stock, op.got), done: plus(doc.done, { [op.q]: 1 }) }, { day, q: op.q, got: op.got });
    case 'chest':
      return out({ stock: plus(doc.stock, op.got), chests: plus(doc.chests, { n: 1, full: op.full ? 1 : 0 }) }, { day, n: op.n, got: op.got });
    case 'check':
      return out({}, { day });
    case 'bonus':
      return out({ stock: plus(doc.stock, op.got), friends: withFriend(doc, who, { good: friendOf(doc, who).good + 1 }) }, { day, who, got: op.got });
    case 'errand':
      return out({ stock: plus(doc.stock, op.got) }, { day, who, got: op.got });
    case 'with': { // 数えるのは全部の回・点になるのは1日 cap 回まで
      const f = friendOf(doc, who);
      const n = doc.log.filter((e) => e.act === 'with' && e.day === day && e.who === who).length;
      return out({ friends: withFriend(doc, who, { runs: f.runs + 1, pt: f.pt + (n < op.cap ? op.pt : 0) }) }, { day, who });
    }
    case 'take':
      if (doc.with && cmpStamp(op, doc.with) <= 0) return doc;
      return out({ with: { who, at: op.at, by: op.by, seq: op.seq } }, { who });
    case 'craft':
      if (!h.enough(doc.stock, op.cost)) return doc;
      return out({ stock: h.take(doc.stock, op.cost), gifts: plus(doc.gifts, { [op.gift]: 1 }), crafted: plus(doc.crafted, { [op.gift]: 1 }) }, { gift: op.gift, cost: op.cost });
    case 'give': { // 1人に1日1つ
      const f = friendOf(doc, who);
      if (!((doc.gifts || {})[op.gift] > 0) || f.gaveDay >= day) return doc;
      return out({ gifts: plus(doc.gifts, { [op.gift]: -1 }), friends: withFriend(doc, who, { pt: f.pt + op.pt, gaveDay: day, gifts: plus(f.gifts, { [op.gift]: 1 }) }) }, { day, who, gift: op.gift });
    }
    case 'memory':
      if ((doc.memories || {})[op.pic]) return doc;
      return out({ memories: { ...(doc.memories || {}), [op.pic]: { at: op.at, day } } }, { day, pic: op.pic });
    case 'letter':
      if ((doc.letters || []).some((l) => l.day === day)) return doc;
      return out({ letterN: (doc.letterN || 0) + 1, letters: [...(doc.letters || []), { day, who, ids: op.ids, text: op.text, at: op.at, read: '' }]
        .sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-KEEP_LETTERS) }, { day, who });
    case 'read':
      if (!(doc.letters || []).some((l) => l.day === day && !l.read)) return doc;
      return out({ letters: doc.letters.map((l) => (l.day === day ? { ...l, read: op.at } : l)) }, { day });
    case 'mail': { // 同じ日に書き直したら新しい方。受け取った後は変えない。中身が空＝取りやめ
      const was = (doc.mail || {})[day];
      if (was && (was.got || cmpStamp(op, was.stamp) <= 0)) return doc;
      return out({ mail: last({ ...(doc.mail || {}), [day]: { text: op.text, at: op.at, got: '', stamp: { at: op.at, by: op.by, seq: op.seq } } }, KEEP_MAIL) }, { day });
    }
    case 'mailed': {
      const was = (doc.mail || {})[day];
      if (!was || was.got) return doc;
      return out({ mail: { ...doc.mail, [day]: { ...was, got: op.at } } }, { day });
    }
    default:
      return doc;
  }
}
