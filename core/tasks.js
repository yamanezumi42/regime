// @ts-check
// タスク（2026-12-17 本人「予定表・集計の代わりにタスクのタブ」）。正本＝非公開 regime-records の tasks/tasks.json。
// 形は KB の やること帳.json をそのまま引き継ぐ（schema 1・items・history は足すだけ）。足した欄＝item.kind（task／habit＝習慣・ホームの側／project）・
// item.project（プロジェクトの id）・item.parent（親タスクの id）・item.do_date（やる日 YYYY-MM-DD）・item.stamp（印）。
// 端末の操作は「やった事の溜め」（op）にして持ち、送る時に置き場の最新へ1件ずつ当てる（記録と同じ考え方・後から入れた方が正）。
// DOM・fetch・Date.now は使わない。
import { cmpStamp } from './merge.js';

/** 端末から送る操作の種類：done＝済み・reopen＝済みを戻す・drop＝やめる（左へスライドして削除・履歴は残す・2026-12-22 本人） */
export const OPS = ['done', 'reopen', 'drop'];

/** item の印（無い物は足した日時を印の代わりにする＝後から何か入れればそちらが勝つ） */
export function itemStamp(it) {
  return it?.stamp || { at: it?.added_at || '', by: '' };
}

/**
 * 操作1つを文書へ当てる（元は変えずに新しい物を返す）。item より古い操作・同じ印の操作は何もしない（2回送っても1回分）。
 * @param {any} doc @param {{ id: string, act: string, at: string, by: string, seq?: number }} op
 */
export function applyOp(doc, op) {
  if (!doc || !Array.isArray(doc.items) || !OPS.includes(op.act)) return doc;
  const i = doc.items.findIndex((x) => x.id === op.id);
  if (i < 0) return doc;
  const st = { at: op.at, by: op.by, seq: op.seq };
  if (cmpStamp(st, itemStamp(doc.items[i])) <= 0) return doc;
  const it = { ...doc.items[i], stamp: st };
  if (op.act === 'done') { it.status = 'done'; it.done_at = op.at; } else if (op.act === 'drop') { it.status = 'dropped'; it.done_at = op.at; } else { it.status = 'open'; it.done_at = null; }
  const items = doc.items.slice();
  items[i] = it;
  const history = [...(doc.history || []), { at: op.at, id: op.id, action: op.act, detail: op.act === 'drop' ? 'リジームで削除' : 'リジームでチェック', by: op.by }];
  const ms = (s) => Date.parse(String(s || '')) || 0;
  const updated_at = ms(op.at) > ms(doc.updated_at) ? op.at : doc.updated_at;
  return { ...doc, items, history, updated_at };
}

/** 操作を全部当てる */
export const applyOps = (doc, ops) => (ops || []).reduce(applyOp, doc);

/** 習慣（くり返す物・続ける物）か。習慣はホームの側なのでタスクのタブに出さない（2026-12-17 本人） */
export const isHabit = (it) => it?.kind === 'habit';

/** 日時（ISO）→ 1日の区切り（朝4時）で数えた日付 */
export function dayOfIso(s, startH = 4) {
  const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d)/);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]) - startH);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const GROUP = { 今日: 0, 期限: 1, 今週: 2, いつか: 3 };
const dayNum = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const dateOr = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? s : null);

/**
 * タスクのタブに並べる物：習慣・プロジェクトそのもの・やめた物は出さない。まだの物と、今日済みにした物（戻せる）。
 * 一番上は「今日」＝やる日（do_date）が今日以前・期限が今日（以前）・when が「今日」の物（2026-12-17 本人「一番大事なのはその日のやるタスクが見えること」）。
 * その下は 期限の近い順 → 今週 → いつか。
 * 親子の欄（project＝プロジェクトの id・parent＝親タスクの id）は持つだけで、今は並びに使わない（形は本人と決める）。
 * @param {any} doc @param {string} today 'YYYY-MM-DD'
 * @returns {{ id: string, title: string, done: boolean, due: string|null, left: number|null, doDate: string|null, group: string }[]}
 */
export function listTasks(doc, today) {
  const out = [];
  for (const it of doc?.items || []) {
    if (isHabit(it) || it.kind === 'project' || it.status === 'dropped') continue;
    const done = it.status === 'done';
    if (done && dayOfIso(it.done_at) !== today) continue;
    const due = dateOr(it.due);
    const doDate = dateOr(it.do_date);
    const isToday = it.when === '今日' || (doDate && doDate <= today) || (due && due <= today);
    const group = isToday ? '今日' : due ? '期限' : (it.when in GROUP ? it.when : 'いつか');
    out.push({ id: it.id, title: String(it.title || ''), done, due, left: due ? dayNum(due) - dayNum(today) : null, doDate, group });
  }
  const key = (x) => x.due || x.doDate || '9999';
  return out.sort((a, b) => GROUP[a.group] - GROUP[b.group] || key(a).localeCompare(key(b)) || a.id.localeCompare(b.id));
}
