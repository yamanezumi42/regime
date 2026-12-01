// @ts-check
// 部品：筋トレ（SPEC §3-15・§6-3 の run.item:train・result.row）。受け渡しの形は 連動_筋トレ.md。
// 流れの1行 { "part": "train", "days": "train", "args": { "min": 40 } } を「筋トレ」の1歩にする。
// 実行中は自宅トレアプリを開くボタンと「終えた」ボタンを出す。開くボタンはリジームの上に自宅トレを重ねる（overlay.js）。
// 重ねた自宅トレが終わった時の知らせ（postMessage）でも、その日の要約なら項目を終えて次へ進む。
// 自宅トレアプリが終わった時に非公開の置き場 train/YYYY/MM/DD/<…>.json へ要約を置く。
// この部品は、その項目の間だけ 15秒おきと画面に戻った時に置き場を見て、その日の要約が来ていれば項目を終えて次へ進む。
// 鍵が無い・電波なし・要約が来ない時は「終えた」で進める（時間が来た時も普通の項目と同じに進む）。
import { dayKey, logicalDay } from '../../core/plan.js';
import { icon } from '../../icons/icons.js';
import { openOverlay } from './overlay.js';

export const APP_URL = 'https://yamanezumi42.github.io/hometraining/';
export const SAY = '筋トレ';
export const DEF_MIN = 40;
export const POLL_MS = 15000;
const USED = 'train:used';

/** 'YYYY-MM-DD' → 置き場のフォルダ */
export const dirOf = (key) => `train/${key.slice(0, 4)}/${key.slice(5, 7)}/${key.slice(8, 10)}`;

/** 見るフォルダ：暦の今日と、区切り（朝4時）で数えた今日（夜中は前の日のフォルダも見る） */
export const dirsFor = (now) => [...new Set([dayKey(now), logicalDay(now)])].map(dirOf);

/** 要約の形を確かめる。良ければ { ex, sets, min, endedAt }、だめなら null */
export function summaryOf(j) {
  if (!j || j.app !== 'hometraining') return null;
  const int = (v) => Number.isInteger(v) && v >= 0;
  if (!int(j.ex) || !int(j.sets) || !int(j.min) || !Number.isFinite(j.endedAt)) return null;
  return { ex: j.ex, sets: j.sets, min: j.min, endedAt: j.endedAt };
}

/** その日（区切りで数えた今日）に終えたトレか */
export const sameDay = (s, now) => logicalDay(s.endedAt) === logicalDay(now);

/** 自宅トレアプリを開く住所（どちらの版のリジームから開いたかだけを渡す） */
export const openUrl = (beta) => `${APP_URL}?from=${beta ? 'regime-beta' : 'regime'}`;

/**
 * 置き場を見て、まだ使っていないその日の要約を1つ返す（無ければ null）。読んだ物は使った印を付けない（付けるのは take）
 * @param {any} ctx 部品へ渡す物（remote・store・clock）
 */
export async function find(ctx) {
  if (!ctx.remote || !ctx.remote.ready()) return null;
  const now = ctx.clock.now();
  const used = new Set(ctx.store.get(USED) || []);
  for (const dir of dirsFor(now)) {
    const list = await ctx.remote.list(dir);
    for (const f of list) {
      if (f.type !== 'file' || !/\.json$/.test(f.name) || used.has(f.path)) continue;
      const s = summaryOf(await ctx.remote.get(f.path));
      if (s && sameDay(s, now)) return { ...s, path: f.path };
    }
  }
  return null;
}

/** 要約を使った印（同じ要約で2回進まない） */
export function take(ctx, path) {
  const used = (ctx.store.get(USED) || []).filter((p) => p !== path).slice(-30);
  ctx.store.set(USED, [...used, path]);
}

/** 重ねた自宅トレからの終わりの知らせ → 要約（path は置き場の住所の形の時だけ付ける）。だめなら null */
export function doneOf(d) {
  if (!d || d.ev !== 'done') return null;
  const s = summaryOf(d);
  if (!s) return null;
  return typeof d.path === 'string' && /^train\/\d{4}\/\d{2}\/\d{2}\/[\w.-]+\.json$/.test(d.path) ? { ...s, path: d.path } : s;
}

/** 知らせを受けた時：その日の要約で、今の1歩がまだこの筋トレなら終えて次へ */
export function onDone(c, addr, d) {
  const s = doneOf(d);
  if (!c || !s || !sameDay(s, c.clock.now())) return false;
  const cur = c.current?.();
  if (!cur || cur.addr !== addr) return false;
  if (s.path) take(c, s.path); // 後で置き場に同じ要約が来ても2回進まない
  c.record({ part: 'train', ev: 'got', ex: s.ex, sets: s.sets, min: s.min, endedAt: s.endedAt, item: addr, via: 'msg' });
  c.next?.();
  return true;
}

/** 結果の行：受け取った要約があれば「5種目 15セット 38分」 */
export function resultRows(events) {
  const g = (events || []).filter((e) => e.k === 'part' && e.part === 'train' && e.ev === 'got').at(-1);
  return g ? [{ name: SAY, value: `${g.ex}種目 ${g.sets}セット ${g.min}分` }] : [];
}


/** @type {any} */
let ctx = null;
/** @type {any} */
let live = null; // 今出ている筋トレの1歩 { addr, timer, onVis, busy }

/** 1回見る：その日の要約が来ていて、今の1歩がまだ筋トレなら終えて次へ */
export async function poll(c = ctx, addr = live?.addr) {
  if (!c || !addr) return false;
  const s = await find(c);
  if (!s) return false;
  const cur = c.current?.();
  if (!cur || cur.addr !== addr) return false;
  take(c, s.path);
  c.record({ part: 'train', ev: 'got', ex: s.ex, sets: s.sets, min: s.min, endedAt: s.endedAt, item: addr });
  c.next?.();
  return true;
}

function stop() {
  if (!live) return;
  clearInterval(live.timer);
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', live.onVis);
  live = null;
}

export default {
  id: 'train',
  start(c) { ctx = c; },
  /** 流れの1行 → 筋トレの1歩（分は args.min・無ければ 40分） */
  resolve(step) {
    const min = Number.isInteger(step.args?.min) && step.args.min > 0 ? step.args.min : DEF_MIN;
    return { ...step, name: SAY, say: SAY, sec: min * 60, planSec: min * 60, kind: 'train',
      color: step.color === 'c1' ? 'c11' : step.color };
  },
  /** run.item:train：開く・終えた。この項目の間だけ置き場を見る */
  mount(slot, el, step) {
    if (slot === 'result.row') return;
    stop();
    el.classList.add('trn');
    el.innerHTML = `<button class="trn-btn" data-t="open" aria-label="open">${icon('dumbbell')}</button>`
      + `<button class="trn-btn" data-t="done" aria-label="done">${icon('check')}</button>`;
    el.querySelector('[data-t="open"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = ctx;
      openOverlay(openUrl(!!c?.beta), (d) => { onDone(c, step.addr, d); });
    });
    el.querySelector('[data-t="done"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx?.record({ part: 'train', ev: 'manual', item: step.addr });
      ctx?.next?.();
    });
    const run = () => { if (live && !live.busy) { live.busy = true; poll().catch(() => false).finally(() => { if (live) live.busy = false; }); } };
    const onVis = () => { if (document.visibilityState === 'visible') run(); };
    live = { addr: step.addr, timer: setInterval(run, POLL_MS), onVis, busy: false };
    document.addEventListener('visibilitychange', onVis);
    run();
  },
  unmount(slot, el) {
    if (slot === 'result.row') return;
    stop();
    if (el) { el.classList.remove('trn'); el.innerHTML = ''; }
  },
  rows: (st) => resultRows(st.events),
};
