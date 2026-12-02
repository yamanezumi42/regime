// @ts-check
// 計測の行と選択のまとまり（2026-12-01 本人の決定・SPEC §5-3 の measure・select）。
// 計測＝数え下げをせず数え上げ、押して次へ。結果で秒を直して確定すると、その秒がルーティンの sec になる（measure を外す）。
// 選択＝まとまりに入る前に「やる／やらない」（skip）か、中の中分類から1つ（one）を選ぶ。選ばれなかった行は飛ばした。

/** 計測の行か。部品の行（秒が決まっている・部品が受け持つ）は計測しない */
export const isMeasure = (s) => !!(s && s.measure && !s.part && !s.kind && !s.choice);

/** 数え下げで進まない行（計測・選択） */
export const isWait = (s) => !!(s && (s.choice || isMeasure(s)));

/** 選ぶ行の数え下げの秒（2026-12-02 本人：まとまりの selectSec・無ければ10）。0になったら前回選んだ方で進む（autoPick） */
export const SELECT_SEC = 10;
const selSec = (e) => (Number.isInteger(e.s) && e.s >= 0 ? e.s : SELECT_SEC);

/**
 * 平らな列の中に、選択のまとまりの手前で「選ぶ行」を差し込む。
 * 列の1行の sel＝[{ g: まとまりの住所, k: 'skip'|'one', n: 名前, s?: 数え下げの秒, o?: 選び肢の住所, on?: 選び肢の名前 }]（外側から）。
 * 選び肢が2つ未満の one・中身の無いまとまりには差し込まない。
 * @param {any[]} steps
 */
export function withChoices(steps) {
  if (!steps.some((s) => s.sel && s.sel.length)) return steps;
  const seen = new Set();
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.choice) { seen.add(s.group); out.push(s); continue; }
    (s.sel || []).forEach((e, depth) => {
      if (seen.has(e.g)) return;
      seen.add(e.g);
      const inner = steps.filter((x) => (x.sel || []).some((y) => y.g === e.g));
      const options = [];
      if (e.k === 'one') {
        for (const x of inner) {
          const y = x.sel.find((z) => z.g === e.g);
          if (y.o && !options.some((o) => o.addr === y.o)) options.push({ addr: y.o, name: y.on || y.o });
        }
        if (options.length < 2) return;
      }
      out.push({ addr: `${e.g}#sel`, id: '', routine: '', name: e.n, sec: selSec(e), planSec: selSec(e), color: s.color, say: '',
        choice: e.k, group: e.g, options, sel: (s.sel || []).slice(0, depth) });
    });
    out.push(s);
  }
  return out;
}

/**
 * 合計の秒の幅（2026-12-02 本人）：「どちらか」でいちばん短い選び肢を選んだ時と、いちばん長い選び肢を選んだ時。
 * 「やる／やらない」はやる方で数える。選ぶ行の数え下げも含む。「どちらか」が無ければ min＝max。
 * @param {any[]} steps flatten の結果（選ぶ行の差し込み前でも後でもよい）
 * @returns {{ min: number, max: number }}
 */
export function spanSec(steps) {
  const all = withChoices(steps);
  const go = (list, d, pickMax) => {
    let sum = 0;
    const groups = new Map();
    for (const x of list) {
      const e = (x.sel || [])[d];
      if (!e || x.choice && x.sel.length <= d) { sum += x.sec || 0; continue; }
      if (!groups.has(e.g)) groups.set(e.g, { k: e.k, rows: [] });
      groups.get(e.g).rows.push(x);
    }
    for (const [g, { k, rows }] of groups) {
      const opts = new Map();
      const common = [];
      for (const x of rows) { const o = x.sel[d].o; if (k === 'one' && o) { if (!opts.has(o)) opts.set(o, []); opts.get(o).push(x); } else common.push(x); }
      if (k !== 'one' || opts.size < 2 || !all.some((x) => x.choice && x.group === g)) { sum += go(rows, d + 1, pickMax); continue; }
      const each = [...opts.values()].map((o) => go(o, d + 1, pickMax));
      sum += go(common, d + 1, pickMax) + (pickMax ? Math.max(...each) : Math.min(...each));
    }
    return sum;
  };
  return { min: go(all, 0, false), max: go(all, 0, true) };
}

/**
 * 選んだ時に外す行の番号（今の選ぶ行より後ろ）。pick＝'yes'|'no'（skip）／選び肢の住所（one）
 * @param {any[]} steps @param {number} idx 選ぶ行の番号 @param {string} pick
 */
export function dropOnPick(steps, idx, pick) {
  const c = steps[idx];
  const out = [];
  for (let i = idx + 1; i < steps.length; i++) {
    const y = (steps[i].sel || []).find((z) => z.g === c.group);
    if (!y) continue;
    if (c.choice === 'skip' ? pick === 'no' : (y.o && y.o !== pick)) out.push(i);
  }
  return out;
}

/**
 * 計測した行（結果で秒を直す欄）：計測の行のうち、済み・次へで終えた物の最後のかかった秒。
 * @param {any} st 実行の状態
 * @returns {{ addr: string, routine: string, id: string, name: string, sec: number }[]}
 */
export function measuredRows(st) {
  const by = new Map();
  for (const ev of st.events || []) {
    if (ev.k !== 'item_end' || !(ev.how === 'done' || ev.how === 'next')) continue;
    const s = (st.steps || []).find((x) => x.addr === ev.item);
    if (!isMeasure(s)) continue;
    by.set(ev.item, { addr: s.addr, routine: s.routine, id: s.id, name: s.name, sec: Math.max(1, Math.round(ev.sec - (ev.paused || 0))) }); // 止めていた間は除く
  }
  return [...by.values()];
}

/**
 * 計測の秒をルーティンへ書く：その行の sec を変え、measure を外す（次からは数え下げ）。行が無ければ null。
 * @param {any} r ルーティン @param {string} id 行の id @param {number} sec @param {() => any} stamp at・by・seq
 */
export function applyMeasured(r, id, sec, stamp) {
  if (!r || !Array.isArray(r.items)) return null;
  const i = r.items.findIndex((e) => e.id === id && !e.del && !e.routine && !e.part);
  if (i < 0) return null;
  const { measure, ...rest } = r.items[i];
  const items = r.items.slice();
  items[i] = { ...rest, sec: Math.max(1, Math.round(sec)), ...stamp() };
  return { ...r, items };
}

/**
 * まとまりごとの前回選んだ方（2026-12-02 15:12 本人「どうせ戻れるしね」）：記録の k:'choice' のうち、いちばん新しい物。
 * @param {{ events?: any[] }[]} runs 端末の記録（削除した記録は呼ぶ側で外す）
 * @returns {Record<string, string>} まとまりの住所 → pick
 */
export function lastPicks(runs) {
  /** @type {Record<string, { t: number, pick: string }>} */
  const by = {};
  for (const r of runs || []) {
    for (const e of r.events || []) {
      if (e.k !== 'choice' || !e.item || typeof e.pick !== 'string') continue;
      const t = Number(e.t) || 0;
      if (!by[e.item] || by[e.item].t <= t) by[e.item] = { t, pick: e.pick };
    }
  }
  return Object.fromEntries(Object.entries(by).map(([g, v]) => [g, v.pick]));
}

/**
 * 数え下げが0になった時に選ぶ物：前回選んだ方。前回が無い・今の選び肢に無い時は、やる（skip）／先頭の選び肢（one）。
 * @param {any} c 選ぶ行 @param {string} [last] 前回の pick
 */
export function autoPick(c, last) {
  if (c.choice === 'skip') return last === 'yes' || last === 'no' ? last : 'yes';
  const opts = c.options || [];
  return opts.some((o) => o.addr === last) ? /** @type {string} */ (last) : (opts[0] ? opts[0].addr : 'yes');
}
