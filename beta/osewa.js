// @ts-check
// デイリークエスト・仲間・プレゼント・手紙・思い出の絵をアプリにつなぐ係（2027-01-01）。大元のスイッチ＝flags.js の osewa（room も要る）。
// 計算＝core/quest.js・friend.js・letter.js、当てる所＝core/care.js、読み書き＝部屋と同じ控え（app.room.sync）。画面は持たない。
// 画面が使う物（くわしくは お世話_つなぎ.md）：
//   見る：day(日) friend() friends() gifts() letters() mail() draft() memories() news()
//   する：check() craft(id) give(id) take(id) read(日) write(文) got(日) seen(ids)　できた時だけ true（give は 'ok'／'none'／'today'）
//   知らせ：app.bus の 'osewa'（起きた事がある時）・'room'（持ち物が変わった時はいつも）
import { daysOf, questsOf, chestsOf, questOps } from './core/quest.js';
import { whoOf, friendView, giftsView, giftCost, giveState, withOps, bonusOps, sealOf, memoryOps, can } from './core/friend.js';
import { letterDay, factsOf, compose, mailFor } from './core/letter.js';
import { kindOfDrop } from './core/loot.js';
import { lackOf } from './core/room.js';
import { addDays } from './core/plan.js';

const DAY = 24 * 3600_000;
const KEEP_NEWS = 60;
const PULL_MS = 60_000; // 置き場（毎日のまとめ）を読み直す間
export const MAIL_MAX = 400; // 明日の自分への手紙の長さ
/** 画面に知らせる操作（ほかは黙って入れる） */
const TELL = new Set(['quest', 'chest', 'bonus', 'errand', 'memory', 'letter']);

/** @param {any} app @param {(u: string) => Promise<any>} getJSON */
export async function makeOsewa(app, getJSON) {
  try {
    if (!await getJSON('data/quest.json').catch(() => null)) return null; // 本人の表が無い端末（鍵なし）では、静かに無し
    const [quest, friends, letters, memories] = await Promise.all(['quest', 'friends', 'letters', 'memories'].map((n) => getJSON(`data/${n}.json`)));
    return wire(app, { quest, friends, letters, memories });
  } catch (e) { console.error(e); return null; } // 表が読めない時は、無いのと同じ
}

/** @param {any} app @param {{ quest: any, friends: any, letters: any, memories: any }} T 表4つ */
export function wire(app, T) {
  const { store, room } = app;
  const { sync } = room;
  const doc = () => sync.doc();
  const who = () => whoOf(doc(), T.friends);
  const good = Object.fromEntries(T.friends.friends.map((f) => [f.id, f.good]));
  const rows = { ...T.quest.also, ...Object.fromEntries(T.quest.quests.filter((q) => q.rows).map((q) => [q.id, q.rows])) };
  const pick = (id) => kindOfDrop(id, room.mats, lackOf(doc(), room.series.pieces), room.table.bias);
  const uniq = (k) => `${k}:${app.clock.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const live = () => { const st = app.session?.state; return !!st && !st.done && !st.solo; };
  const daily = (day) => (app.records?.days() || {})[day];
  let pulled = 0;
  let open = !!(store.get('room:doc') || store.get('room:ops')); // 初めての端末では、置き場を1回読むまで数えない（もう入った分を「起きた事」に出さない）

  /** 端末の記録から、since 日からの「した事」 */
  function locals(since) {
    const t0 = Date.parse(`${since}T00:00:00`) - DAY;
    return daysOf(app.history.runs().filter((r) => (r.events[0]?.t || 0) >= t0), { rows, good, runMin: T.friends.runMin, capMin: room.table.capMin });
  }
  const quests = (day, local) => questsOf(T.quest, day, local, daily(day), doc());

  /** 知らせを足す（端末にだけ持つ。読み込み直しても、見るまで残る） */
  function tell(list) {
    const was = store.get('osewa:news') || [];
    const ids = new Set(was.map((x) => x.id));
    store.set('osewa:news', [...was, ...list.filter((x) => !ids.has(x.id))].slice(-KEEP_NEWS));
  }

  /** 操作を溜めて、起きた事（段が上がったのも）を知らせに入れる */
  function put(list) {
    if (!list.length) return 0;
    const news = [];
    for (const op of list) {
      const w = op.who || who();
      const before = friendView(doc(), T.friends, w).stage;
      sync.add({ ...op, ...app.stamp() });
      const after = friendView(doc(), T.friends, w);
      if (TELL.has(op.act)) news.push({ id: op.id, kind: op.act, day: op.day, ...(op.q ? { q: op.q } : {}), ...(op.n ? { n: op.n } : {}), ...(op.got ? { got: op.got } : {}), ...(op.pic ? { pic: op.pic } : {}), ...(op.who ? { who: op.who } : {}) });
      for (let s = before + 1; s <= after.stage; s++) news.push({ id: `stage:${w}|${s}`, kind: 'stage', who: w, n: s, can: after.can[s - 1] });
    }
    tell(news);
    return news.length;
  }

  /** 夜の手紙：手紙の段になっていて、その日の分がまだ無い時だけ */
  function letterOps(days, today) {
    const w = who();
    if (!can(doc(), T.friends, w, 'letter')) return [];
    const day = letterDay(app.clock.now(), app.schedule?.bedtime, T.letters.leadMin);
    if (day < T.quest.from || day < addDays(today, -1) || (doc().letters || []).some((l) => l.day === day)) return [];
    const facts = factsOf({ day, quests: quests(day, days[day]), local: days[day], daily: daily(day), doc: doc(), who: w, pieces: room.pieces, gifts: T.friends.gifts });
    return [{ id: `letter:${day}`, act: 'letter', day, who: w, ...compose(facts, T.letters, doc().letters || [], day) }];
  }

  /** 記録を見て、まだ入っていない分を全部入れる（何度呼んでも二重に入らない）。流れの途中は、クエストとおまけだけ */
  function settle() {
    if (!open) return 0;
    try {
      const today = app.today();
      const since = [T.quest.from, addDays(today, -T.quest.backDays)].sort()[1];
      const days = locals(since);
      const w = who();
      let n = 0;
      for (let d = since; d <= today; d = addDays(d, 1)) {
        n += put(questOps(T.quest, d, quests(d, days[d]), doc(), pick));
        n += put(bonusOps(doc(), T.friends, w, d, days[d]?.good[w] || 0));
        n += put(withOps(doc(), T.friends, w, d, days[d]?.runs || []));
      }
      if (!live() && today >= T.quest.from) {
        const e = `errand:${today}`;
        if (can(doc(), T.friends, w, 'errand') && !sync.has(e)) n += put([{ id: e, act: 'errand', day: today, who: w, got: { [pick(e)]: 1 } }]);
        n += put(letterOps(days, today));
        n += put(memoryOps(doc(), T.memories, T.friends, today));
      }
      if (n) app.bus.emit('osewa');
      if (!live() && sync.pending()) sync.flush();
      return n;
    } catch (e) { console.error(e); return 0; } // ここで失敗しても、流れと素材は止めない
  }

  /** 本人が押した操作。入ったら送る */
  function act(op) {
    put([op]);
    settle();
    sync.flush();
    return true;
  }

  app.bus.on('run.event', (ev) => { if (ev && ['item_end', 'part', 'run_end'].includes(ev.k)) settle(); });
  app.bus.on('records', () => settle()); // 毎日のまとめ（報告の分）が届いた時

  return {
    tables: T, settle,
    /** 起動時、置き場を読んだ後に1回（app/room.js の start が呼ぶ） */
    begin() { open = true; return settle(); },
    /** ホームに出た時・アプリに戻った時：報告の分を読み直して、入れる */
    wake() {
      if (live()) return;
      const now = app.clock.now();
      if (app.records && now - pulled >= PULL_MS) { pulled = now; app.records.pull(); }
      settle();
    },
    /** その日のクエスト：{ day, quests, filled, chests, seal } */
    day(day = app.today()) {
      const list = quests(day, locals(day)[day]);
      return { day, quests: list, filled: list.filter((q) => q.filled).length, chests: chestsOf(T.quest, day, list, doc()), seal: sealOf(doc(), T.friends, who(), day) };
    },
    /** 部屋の点検を押した */
    check(id = 'room') {
      const day = app.today();
      return sync.has(`check:${day}|${id}`) ? false : act({ id: `check:${day}|${id}`, act: 'check', day });
    },
    friend: (id = who()) => friendView(doc(), T.friends, id),
    friends: () => T.friends.friends.map((f) => ({ ...friendView(doc(), T.friends, f.id), here: f.id === who() })),
    take: (id) => (id === who() || !good[id] ? false : act({ id: uniq('take'), act: 'take', who: id })),
    gifts: () => giftsView(doc(), T.friends, who()),
    craft(id) {
      const g = giftsView(doc(), T.friends, who()).find((x) => x.id === id);
      if (!g?.canCraft) return false;
      return act({ id: uniq('craft'), act: 'craft', gift: id, cost: giftCost(doc(), T.friends, T.friends.gifts.find((x) => x.id === id)) });
    },
    /** 渡せるか（押す前に見る） */
    canGive: (id) => giveState(doc(), who(), id, app.today()),
    give(id) {
      const r = giveState(doc(), who(), id, app.today());
      if (r === 'ok') act({ id: uniq('give'), act: 'give', day: app.today(), who: who(), gift: id, pt: T.friends.giftPt });
      return r;
    },
    /** 夜の手紙（新しい順）：[{ day, who, text, at, read }] */
    letters: () => [...(doc().letters || [])].reverse(),
    read: (day) => ((doc().letters || []).some((l) => l.day === day && !l.read) ? act({ id: `read:${day}`, act: 'read', day }) : false),
    /** 明日の自分への手紙：今日預けた文（無ければ ''）・預ける（空にすると取りやめ）・朝に届いた物・受け取った */
    draft: () => doc().mail?.[app.today()]?.text || '',
    write(text) {
      const s = String(text || '').trim().slice(0, MAIL_MAX);
      if (!can(doc(), T.friends, who(), 'tomorrow') || s === (doc().mail?.[app.today()]?.text || '')) return false;
      return act({ id: uniq('mail'), act: 'mail', day: app.today(), text: s });
    },
    mail: () => mailFor(doc(), app.today()),
    got: (day) => (mailFor(doc(), app.today()).some((m) => m.day === day) ? act({ id: `mailed:${day}`, act: 'mailed', day }) : false),
    /** 思い出の絵（開いた順）：[{ id, title, img（大きい絵）, thumb（一覧の小さい写し）, day, at }] */
    memories() {
      const got = doc().memories || {};
      return T.memories.list.filter((p) => got[p.id] && p.img).map((p) => ({ id: p.id, title: p.title, img: `img/memory/${p.id}.webp`, thumb: `img/memory/s/${p.id}.webp`, ...got[p.id] })).sort((a, b) => (a.at < b.at ? -1 : 1));
    },
    /** まだ見せていない、起きた事（古い順）：[{ id, kind, … }]。見せたら seen(ids)（省くと全部） */
    news: () => store.get('osewa:news') || [],
    seen(ids) { const off = ids && new Set(ids); store.set('osewa:news', off ? (store.get('osewa:news') || []).filter((x) => !off.has(x.id)) : []); },
  };
}
