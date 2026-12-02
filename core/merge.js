// @ts-check
// 後から入れた方を正にする合わせ方（SPEC §5-7）。合わせる処理はこのファイルだけ。
// 1件ごとに印 { at, by, seq } を比べる。同じ端末（by）同士は seq で決める（時計が戻っても後の直しが負けない）。
// 違う端末は at（時刻）→ by の文字順 → seq。全く同じ印なら1つ目の引数を採る。
// ルーティン：項目1つ＝1件・頭の欄（名前・色・home・短い版）＝1件（stamp.head）・並び順＝1件（stamp.order）。
// 消した項目は del: true で残す（消した事も新しい直しとして伝わる）。

const HEAD_SKIP = new Set(['schema', 'id', 'items', 'stamp', 'updatedAt', 'updatedBy']);
const STAMP_KEYS = ['at', 'by', 'seq'];

const ms = (at) => { const t = Date.parse(String(at || '')); return Number.isFinite(t) ? t : 0; };

/** 印 a と b を比べる。正＝a が新しい、負＝b が新しい、0＝同じ */
export function cmpStamp(a, b) {
  const x = a || {};
  const y = b || {};
  if (x.by && x.by === y.by && Number.isInteger(x.seq) && Number.isInteger(y.seq) && x.seq !== y.seq) return x.seq - y.seq;
  const d = ms(x.at) - ms(y.at);
  if (d) return d;
  const bx = String(x.by || '');
  const by = String(y.by || '');
  if (bx !== by) return bx > by ? 1 : -1;
  return (x.seq || 0) - (y.seq || 0);
}

/** 項目などの1件から印だけを取り出す */
export function stampOf(o) {
  if (!o) return null;
  return o.at == null && o.by == null ? null : { at: o.at, by: o.by, seq: o.seq };
}

/** 印を除いた中身が同じか */
export function sameBody(a, b) {
  const strip = (o) => JSON.stringify(Object.keys(o || {}).sort().filter((k) => !STAMP_KEYS.includes(k)).map((k) => [k, o[k]]));
  return strip(a) === strip(b);
}

const clone = (o) => JSON.parse(JSON.stringify(o));

function headOf(r) {
  const h = {};
  for (const k of Object.keys(r)) if (!HEAD_SKIP.has(k)) h[k] = r[k];
  return h;
}

/** 並び：勝った方の順を土台に、負けた方にしか無い id を「すぐ前の id」の後ろへ差す */
function mergeOrder(win, lose) {
  const out = [...win];
  const has = new Set(out);
  lose.forEach((id, i) => {
    if (has.has(id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.indexOf(lose[j]);
      if (k >= 0) { at = k + 1; break; }
    }
    out.splice(at, 0, id);
    has.add(id);
  });
  return out;
}

/**
 * ルーティン1つを合わせる。a・b のどちらかが無ければ、ある方をそのまま返す。
 * @param {any} a @param {any} b
 */
export function mergeRoutine(a, b) {
  if (!a) return b ? clone(b) : null;
  if (!b) return clone(a);
  const sa = a.stamp || {};
  const sb = b.stamp || {};
  const headWin = cmpStamp(sa.head, sb.head) >= 0 ? a : b;
  const orderWin = cmpStamp(sa.order, sb.order) >= 0 ? a : b;
  const orderLose = orderWin === a ? b : a;
  const byId = new Map();
  for (const e of a.items || []) byId.set(e.id, e);
  for (const e of b.items || []) {
    const cur = byId.get(e.id);
    if (!cur || cmpStamp(stampOf(e), stampOf(cur)) > 0) byId.set(e.id, e);
  }
  const order = mergeOrder((orderWin.items || []).map((e) => e.id), (orderLose.items || []).map((e) => e.id));
  const out = { schema: Math.max(a.schema || 1, b.schema || 1), id: a.id || b.id, ...clone(headOf(headWin)) };
  out.items = order.map((id) => clone(byId.get(id)));
  const stamp = {};
  const h = headWin.stamp?.head;
  const o = orderWin.stamp?.order;
  if (h) stamp.head = clone(h);
  if (o) stamp.order = clone(o);
  if (Object.keys(stamp).length) out.stamp = stamp;
  const later = ms(a.updatedAt) >= ms(b.updatedAt) ? a : b;
  if (later.updatedAt) { out.updatedAt = later.updatedAt; out.updatedBy = later.updatedBy; }
  return out;
}

/** 読み込む一覧（index.json）を合わせる：両方の id を残す（a の順＋b にしか無い物） */
export function mergeIndex(a, b) {
  if (!a) return b ? clone(b) : null;
  if (!b) return clone(a);
  const ids = mergeOrder(a.routines || [], b.routines || []);
  return { ...clone(a), routines: ids };
}

/** 予定のずらし（非公開 plan/YYYY-MM.json）：日付1つ＝1件 */
export function mergeDays(a, b) {
  const out = clone(a || {});
  for (const [k, v] of Object.entries(b || {})) {
    if (!out[k] || cmpStamp(stampOf(v), stampOf(out[k])) > 0) out[k] = clone(v);
  }
  return out;
}
