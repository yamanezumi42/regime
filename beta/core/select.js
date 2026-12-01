// @ts-check
// 計測の行と選択のまとまり（2026-12-01 本人の決定・SPEC §5-3 の measure・select）。
// 計測＝数え下げをせず数え上げ、押して次へ。結果で秒を直して確定すると、その秒がルーティンの sec になる（measure を外す）。
// 選択＝まとまりに入る前に「やる／やらない」（skip）か、中の中分類から1つ（one）を選ぶ。選ばれなかった行は飛ばした。

/** 計測の行か。部品の行（秒が決まっている・部品が受け持つ）は計測しない */
export const isMeasure = (s) => !!(s && s.measure && !s.part && !s.kind && !s.choice);

/** 数え下げで進まない行（計測・選択） */
export const isWait = (s) => !!(s && (s.choice || isMeasure(s)));

/**
 * 平らな列の中に、選択のまとまりの手前で「選ぶ行」を差し込む。
 * 列の1行の sel＝[{ g: まとまりの住所, k: 'skip'|'one', n: 名前, o?: 選び肢の住所, on?: 選び肢の名前 }]（外側から）。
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
      out.push({ addr: `${e.g}#sel`, id: '', routine: '', name: e.n, sec: 0, planSec: 0, color: s.color, say: '',
        choice: e.k, group: e.g, options, sel: (s.sel || []).slice(0, depth) });
    });
    out.push(s);
  }
  return out;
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
