// @ts-check
// リュズ（実行中に一緒に作業する・2027-01-01 本人）の決まり：どの行でどの動きか・いつ話すか・いつ成功と失敗が起きるか。
// 画面は screens/ryuz/・言葉は data/ryuz.json・絵は img/ryuz/<動き>_<a|b|ok|ng>.webp。ルーティンのデータには何も足さない。

/** 動き（絵と言葉の名前） */
export const KINDS = ['laundry', 'dishes', 'clean', 'move', 'teeth', 'train', 'study', 'furo', 'kao', 'kigae', 'taberu', 'kusuri', 'common'];

/** ルーティンの id → 動き（そのルーティンの全部の行。ただし下の MOVE に当たる行は移動） */
const BY_ROUTINE = { laundry_start: 'laundry', dishes_pick: 'move', dishes_wash: 'dishes', basin_clean: 'clean', brush: 'teeth',
  trash_bag: 'clean', desk_clean: 'clean', measure_body: 'common', shampoo: 'furo', rinse: 'furo', body: 'furo', face: 'kao' };
/** 移動と運ぶ行。どのルーティンの中でも先に見る */
const MOVE = /移動|へ戻る|に行って|運ぶ|運んで|持って(いく|くる)|ゴミを出す/;
/** 名前 → 動き（ルーティンの表に無い行・これから足す部品） */
const BY_NAME = [
  [/洗濯|柔軟剤/, 'laundry'],
  [/洗い物|食器/, 'dishes'],
  [/^(?!.*耳).*掃除/, 'clean'], // 「耳を掃除する」は共通
  [/歯磨き|歯みがき/, 'teeth'],
  [/筋トレ/, 'train'],
  [/薬(?!局)|野菜ジュース|サプリ/, 'kusuri'],
  [/洗顔|^顔を.*(洗|拭)/, 'kao'], // 体や頭を拭く行は共通（湯船の絵に合わない）
  [/湯船|風呂に入る|シャワー|体を洗|泡を流す|頭にタオルを巻く|^サウナ(?!の)/, 'furo'], // 「サウナの持ち物」は共通
  [/着替|を(着る|脱ぐ|履く|羽織る)|服を取り出す/, 'kigae'],
  [/食べる|盛り付ける/, 'taberu'], // 料理の途中（茹でる・お湯を切る）と、水・プロテインを飲む行は共通（ご飯の絵に合わない）
];

/** 列の1行 → 動き @param {any} s */
export function kindOf(s) {
  if (!s || s.prep || s.choice || s.rest) return 'common';
  if (s.pomo) return s.pomo.phase === 'work' ? 'study' : 'common';
  if (s.kind === 'train' || s.part === 'train') return 'train';
  if (s.kind || s.part) return 'common'; // 天気・明日の予告など
  const name = String(s.name || '');
  if (MOVE.test(name)) return 'move';
  if (Object.hasOwn(BY_ROUTINE, s.routine)) return BY_ROUTINE[s.routine];
  const hit = BY_NAME.find(([re]) => /** @type {RegExp} */ (re).test(name));
  return hit ? /** @type {string} */ (hit[1]) : 'common';
}

/** 間の長さ（ミリ秒）。数字はここだけ */
export const TIME = {
  first: 900,            // 動きが替わってから最初に話すまで
  show: 4200,            // 吹き出しを出しておく長さ
  hapShow: 2900,         // 成功・失敗の時の吹き出し
  talkGap: [5000, 11000],
  hapGap: [10000, 20000],
  studyGap: [60000, 120000], // 勉強の間だけ：吹き出しも成功・失敗もこの間
  quiet: 5000,           // 残りがこれ以下なら新しく始めない（残り数秒の合図に重ねない）
  shortSec: 10,          // これより短い行は吹き出しなし
  good: 0.7,             // 成功の割合（失敗の次は必ず成功）
};

/** ホームで話す間（実行中より静かに） */
export const HOME_TIME = { talkGap: [18000, 30000], studyGap: [18000, 30000], hapGap: [16000, 30000], show: 6000 };

/** 前と違う物を1つ選ぶ @template T @param {T[]} list @param {T|undefined} last @param {() => number} rnd */
export function pickOther(list, last, rnd) {
  const m = (list || []).filter((x) => x !== last);
  const a = m.length ? m : list || [];
  return a[Math.floor(rnd() * a.length)];
}

/** その行で吹き出しを出してよいか @param {any} step @param {boolean} measure */
export const canTalk = (step, measure) => measure || (step?.sec || 0) >= TIME.shortSec;

/**
 * いつ何を始めるかの係。時計は持たず、動いている間だけ tick に進んだ分を渡す（渡さなければ止まる）。
 * @param {() => number} [rnd] @param {Partial<typeof TIME>} [over] 間の長さを替える時（ホーム）
 */
export function makeDirector(rnd = Math.random, over = {}) {
  const T = { ...TIME, ...over };
  const gap = (g) => g[0] + rnd() * (g[1] - g[0]);
  let kind = 'common';
  let talk = T.first;
  let hap = Infinity;
  let failed = false;
  const talkGap = () => gap(kind === 'study' ? T.studyGap : T.talkGap);
  const hapGap = () => gap(kind === 'study' ? T.studyGap : T.hapGap);
  return {
    /** 動きが替わった */
    turn(k) { kind = k; talk = T.first; hap = hapGap(); },
    /**
     * @param {number} dt 進んだミリ秒
     * @param {{ left: number, talk: boolean, busy: boolean, calm?: boolean }} now
     *   left＝残り（数え上げの行は Infinity）・talk＝吹き出しを出してよい行・busy＝成功か失敗の途中・calm＝動きを減らす設定
     * @returns {''|'talk'|'ok'|'ng'}
     */
    tick(dt, now) {
      talk -= dt;
      if (now.busy) return '';
      hap -= dt;
      if (now.left <= T.quiet) return '';
      if (hap <= 0 && !now.calm) return this.force(failed || rnd() < T.good ? 'ok' : 'ng');
      if (talk <= 0 && now.talk) { talk = T.show + talkGap(); return 'talk'; }
      return '';
    },
    /** 成功か失敗を始めた事にして、次までの間を決め直す */
    force(k) { failed = k === 'ng'; hap = hapGap(); talk = T.hapShow + talkGap(); return k; },
  };
}
