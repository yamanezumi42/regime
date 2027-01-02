// @ts-check
// 動いている流れに、チャットで言われた行をその場で足す（2027-01-01 本人「追加してほしいことは速攻で・動いてるやつで」）。DOM・Date.now は使わない。
// Claude が tools/live.py で操作を1件ずつ書く：{ id, at, act, … }。act＝
//   add { pos: 'next'|'end'|'after', ref?, rows: [{ name, sec }] | part }・set { row, name?, sec? }・move { row, pos, ref? }・drop { row }（row・ref＝行か部品の名前）。
//   show は端末の返事を頼むだけ（app/live.js）。まだ始めていない行に無い名前は、何も変えずに記録へ miss: true。
// 当てるのは、この回を始めた後に書かれた・まだ当てていない操作だけ（当てた id は st.live に残る＝保存と一緒に戻る）。今の行には触らない。
import { strip, replan } from './rest.js';

/** 行の住所の頭。部品に元の無い行なので、秒の自動直し（learn.js）の対象にならない */
export const LIVE = '_live';
const ID = /^[A-Za-z0-9_-]+$/;
const norm = (s) => String(s || '').normalize('NFKC').replace(/\s/g, '');
const plain = (s) => !s.choice && !s.prep && !s.rest;
const secOf = (rows) => rows.reduce((a, s) => a + (s.sec || 0), 0);

/** この回に当てる操作 */
export function fresh(st, ops) {
  if (!st || st.done || st.solo) return [];
  const seen = new Set(st.live || []);
  return (Array.isArray(ops) ? ops : []).filter((o) => o && ID.test(o.id || '') && !seen.has(o.id) && Date.parse(o.at) >= st.startedAt);
}

/** 名前（行・部品・住所）→ 列の中の場所 [始め, 終わり]。今の行から後ろが先、無ければ済んだ行。無ければ null */
export function find(st, ref, froms = [st.idx, 0]) {
  const w = norm(ref);
  if (!w) return null;
  const same = [(s) => s.addr === ref, (s) => norm(s.name) === w, (s) => norm(s.topName) === w, (s) => norm(s.name).includes(w)];
  for (const from of froms) {
    for (const [k, fn] of same.entries()) {
      const a = st.steps.findIndex((s, i) => i >= from && plain(s) && fn(s));
      if (a < 0) continue;
      let b = a;
      if (k === 2) while (b + 1 < st.steps.length && st.steps[b + 1].top === st.steps[a].top) b++; // 部品の名前＝部品の終わりまで
      return [a, b];
    }
  }
  return null;
}

/** まだ始めていない行（か部品の残り） */
const ahead = (st, ref) => find(st, ref, [st.idx + 1]);

/** 入れる場所（列の番号） */
function spot(st, op) {
  const next = st.idx + (st.steps[st.idx].prep ? 2 : 1); // 始める前の猶予の間は、最初の行の後
  if (op.pos === 'end') return st.steps.length;
  const hit = op.pos === 'after' ? find(st, op.ref) : null;
  return hit ? Math.max(next, hit[1] + 1) : next;
}

/** 足す行を作る。o.part(id)＝部品の列（無ければ空）・o.say(名前)＝読み上げの文 */
function rowsOf(st, op, at, o) {
  const pre = `${LIVE}/${op.id}`;
  if (op.part) {
    const re = (a) => String(a).replace(/^[^/#]+/, pre);
    return o.part(op.part).map((s) => ({ ...s, addr: re(s.addr), top: pre, topName: o.nameOf(op.part), live: true,
      ...(s.sel ? { sel: s.sel.map((e) => ({ ...e, g: re(e.g), ...(e.o ? { o: re(e.o) } : {}) })) } : {}),
      ...(s.choice ? { group: re(s.group), options: s.options.map((x) => ({ ...x, addr: re(x.addr) })) } : {}) }));
  }
  const a = st.steps[at - 1];
  const b = st.steps[at];
  const top = a?.top && a.top === b?.top ? { top: a.top, topName: a.topName } : {}; // 部品の途中に入れた行は、その部品の残りに数える
  return (op.rows || []).filter((r) => r && typeof r.name === 'string' && r.name && Number.isInteger(r.sec) && r.sec > 0)
    .map((r, i) => ({ addr: `${pre}/${i + 1}`, id: String(i + 1), routine: '', name: r.name, sec: r.sec, planSec: r.sec,
      color: (plain(a) && a.color) || 'c1', say: o.say(r.name), live: true, ...top }));
}

/** 選び直しの控え（st.undo＝列の番号で戻す）を、列を変えた後の番号に直す。前の行に付いて動く */
export function rebase(st, before) {
  let old = before;
  let now = st.steps;
  for (const u of [...(st.undo || [])].reverse()) {
    const full = old.slice();
    for (const [i, s] of u.back) full.splice(i, 0, s);
    const back = new Set(u.back.map(([, s]) => s));
    const after = new Map(); // 前の行 → その後ろに戻す行
    let key = null;
    for (const s of full) {
      if (!back.has(s)) { key = s; continue; }
      if (key && !now.includes(key)) key = [...full.slice(0, full.indexOf(key))].reverse().find((x) => now.includes(x)) || null;
      after.set(key, [...(after.get(key) || []), s]);
    }
    const next = [...(after.get(null) || []), ...now.flatMap((s) => [s, ...(after.get(s) || [])])];
    u.back = next.map((s, i) => [i, s]).filter(([, s]) => back.has(s));
    old = full;
    now = next;
  }
}

/**
 * 行を列の at 番に入れる（今の行より後ろだけ）。予定の終わり・選び直しの控え・休憩の位置を合わせ、記録 k:'live' を1件残す。
 * @param {any} st @param {number} at 入れる列の番号（st.idx + 1 以上。今の行をいったん置いた時だけ st.idx＝core/add_row.js・呼ぶ前に rest.js の strip(st)） @param {any[]} rows 列の行（live: true）
 * @param {{ id: string, act: string, at: string, more?: any }} op 操作（id は1件ずつ違う物・more＝記録に足す物） @param {number} now
 */
export function insertRows(st, at, rows, op, now) {
  const before = st.steps;
  st.steps = [...before.slice(0, at), ...rows, ...before.slice(at)];
  rebase(st, before);
  st.plannedEnd += secOf(rows) * 1000;
  return note(st, op, now, { after: before[at - 1]?.addr || '', plan: secOf(rows.filter(plain)), rows: brief(rows), ...(op.more || {}) });
}

/** 記録 k:'live' を残し、休憩を入れ直す */
function note(st, op, now, more) {
  st.live = [...(st.live || []), op.id];
  const ev = { t: now, k: 'live', item: op.id, act: op.act, at: op.at, plan: 0, n: st.steps.length, rows: [], ...more };
  st.events.push(ev);
  replan(st, now);
  return ev;
}
const brief = (rows) => rows.filter(plain).map((s) => ({ item: s.addr, name: s.name, sec: s.sec }));

/** 中身の無くなった「選ぶ行」と選び肢を外す */
function tidy(st) {
  const has = (k, v) => st.steps.some((s, i) => i > st.idx && !s.choice && (s.sel || []).some((e) => e[k] === v));
  for (const s of st.steps.slice(st.idx + 1)) if (s.choice === 'one') s.options = s.options.filter((o) => has('o', o.addr));
  const gone = st.steps.filter((s, i) => i > st.idx && s.choice && !has('g', s.group));
  st.steps = st.steps.filter((s) => !gone.includes(s));
  st.plannedEnd -= secOf(gone) * 1000;
}

/** 名前・秒を直す（まだ始めていない行だけ。元の部品は変えない） */
function setRow(st, op, now, o) {
  const hit = ahead(st, op.row);
  const s = hit && st.steps[hit[0]];
  const sec = Number.isInteger(op.sec) && op.sec > 0 ? op.sec : null;
  if (!s || (!op.name && !sec)) return note(st, op, now, { miss: true });
  const was = s.sec;
  Object.assign(s, { live: true }, op.name ? { name: op.name, say: o.say(op.name) } : {}, sec ? { sec, planSec: sec } : {});
  if (op.name) delete s.sayParts;
  if (sec && s.held) s.held.sec = sec; // 続きが残っている行（add_row.js）
  st.plannedEnd += (s.sec - was) * 1000;
  return note(st, op, now, { plan: s.sec - was, rows: brief([s]) });
}

/** やめる・順を変える（行か、部品の残りをまとめて） */
function takeRows(st, op, now) {
  const hit = ahead(st, op.row);
  if (!hit || (op.act === 'move' && op.pos === 'after' && !find(st, op.ref))) return note(st, op, now, { miss: true });
  const before = st.steps;
  const rows = before.slice(hit[0], hit[1] + 1);
  st.steps = before.filter((s) => !rows.includes(s));
  if (op.act === 'move') {
    const at = spot(st, op);
    rows.forEach((s) => { s.live = true; });
    st.steps = [...st.steps.slice(0, at), ...rows, ...st.steps.slice(at)];
  } else {
    st.plannedEnd -= secOf(rows) * 1000;
    tidy(st);
  }
  rebase(st, before);
  return note(st, op, now, { plan: op.act === 'drop' ? -secOf(rows.filter(plain)) : 0, rows: brief(rows) });
}

/**
 * 操作を当てる。返す物＝起きた事（記録 k:'live'）。部品がまだ端末に無い操作は当てずに次を待つ
 * @param {any} st @param {any[]} ops @param {number} now
 * @param {{ part: (id: string) => any[], nameOf: (id: string) => string, say: (name: string) => string }} o
 */
export function applyLive(st, ops, now, o) {
  const out = [];
  for (const op of fresh(st, ops)) {
    if (!['add', 'set', 'move', 'drop'].includes(op.act)) continue;
    strip(st);
    if (op.act !== 'add') { out.push(op.act === 'set' ? setRow(st, op, now, o) : takeRows(st, op, now)); continue; }
    const at = spot(st, op);
    const rows = rowsOf(st, op, at, o);
    if (rows.length) out.push(insertRows(st, at, rows, op, now));
    else replan(st, now);
  }
  return out;
}
