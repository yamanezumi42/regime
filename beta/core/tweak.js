// @ts-check
// 直しモード（SPEC_直しモード §3）の計算だけ。DOM・fetch・Date.now は使わない（保存と置き場は引数で受け取る）。
// 送り1つ＝ tweak/YYYY/MM/DD/<id>.json。id は中身から決める＝同じ物を2回送っても同じ名前（置き場で「もうある」）。
import { iso, hash12 } from './log.js';

export const SNAP_MAX = 200000;

/** 文字列の UTF-8 の長さ */
export function bytesOf(s) { return new TextEncoder().encode(String(s)).length; }

/**
 * id ＝ t<YYYYMMDD>-<HHMMSS>-<端末>-<4桁>（4桁は中身の hash）
 * @param {number} ms @param {string} device @param {string} content
 */
export function tweakId(ms, device, content) {
  const s = iso(ms);
  const day = s.slice(0, 10).replace(/-/g, '');
  const tm = s.slice(11, 19).replace(/:/g, '');
  const dev = String(device || 'x').replace(/[^\w]/g, '').slice(0, 12) || 'x';
  return `t${day}-${tm}-${dev}-${hash12(content).slice(0, 4)}`;
}

/** id → 置き場のパス */
export function tweakPath(id) {
  const m = String(id).match(/^t(\d{4})(\d\d)(\d\d)-/);
  if (!m) throw new Error('bad id');
  return `tweak/${m[1]}/${m[2]}/${m[3]}/${id}.json`;
}

/** 写しの大きさの上限（超えたら空にして trimmed） */
export function trimSnap(html, max = SNAP_MAX) {
  const bytes = bytesOf(html);
  if (bytes > max) return { html: '', bytes, trimmed: true };
  return { html, bytes, trimmed: false };
}

/** 写しの中に、値の入った password の欄があるか */
export function passwordHasValue(html) {
  const tags = String(html).match(/<input\b[^>]*>/gi) || [];
  return tags.some((t) => /\btype\s*=\s*["']?password\b/i.test(t) && /\bvalue\s*=\s*("[^"]+"|'[^']+'|[^\s>"']+)/i.test(t));
}

/**
 * 送る物に秘密が入っていないか。secrets＝端末にしまった鍵・合言葉（比べるだけ。外へ出さない）
 * @param {string} text @param {(string|null|undefined)[]} secrets
 */
export function isClean(text, secrets) {
  const s = String(text);
  if (passwordHasValue(s) || passwordHasValue(s.replace(/\\"/g, '"'))) return false; // JSON の中の \" も見る
  return !secrets.some((x) => typeof x === 'string' && x.length >= 4 && s.includes(x));
}

/** 印の番号を 1, 2, 3… に振り直す */
export function renumber(marks) { return marks.map((m, i) => ({ ...m, n: i + 1 })); }

/**
 * 送る物を組む（§3-2）
 * @param {{ t: number, device: string, app: string, beta: boolean, screen: any, view: any, marks: any[], memo?: string, snap?: { html: string, bytes: number, trimmed: boolean } | null }} o
 */
export function buildTweak(o) {
  const marks = renumber(o.marks || []);
  const memo = String(o.memo || '');
  const content = JSON.stringify([o.screen, marks, memo, o.snap ? o.snap.bytes : 0]);
  const id = tweakId(o.t, o.device, content);
  const snap = o.snap ? { html: o.snap.html, bytes: o.snap.bytes, ...(o.snap.trimmed ? { trimmed: true } : {}) } : null;
  const body = {
    schema: 1, kind: 'tweak', id, t: iso(o.t), device: o.device, app: o.app, beta: !!o.beta,
    screen: o.screen, view: o.view, marks, memo, snap,
  };
  return { id, path: tweakPath(id), body };
}

/**
 * 送り待ちの溜め（store の 'tweak.box'）と送った一覧（'tweak.sent'）
 * @param {{ store: { get: (k:string)=>any, set: (k:string, v:any)=>any },
 *   remote: { ready: ()=>boolean, put: (path:string, json:any, msg?:string)=>Promise<{ok:boolean, exists?:boolean, status:number}> },
 *   onChange?: (n:number)=>void }} deps
 */
export function makeTweakBox(deps) {
  const { store, remote } = deps;
  /** @type {Promise<any> | null} */
  let busy = null;
  const list = () => /** @type {any[]} */ (store.get('tweak.box') || []);
  const changed = () => deps.onChange?.(list().length);
  return {
    count: () => list().length,
    /** @param {{ id: string, path: string, body: any }} rec */
    add(rec) {
      const cur = list();
      if (!cur.some((r) => r.id === rec.id)) { cur.push(rec); store.set('tweak.box', cur); }
      changed();
    },
    /** 溜めを古い順に1つずつ送る。作った・もうある、の物だけ溜めから消し、送った一覧へ */
    flush() {
      if (busy) return busy;
      busy = (async () => {
        let sent = 0;
        let status = 0;
        for (const rec of list()) {
          if (!remote.ready()) return { sent, status: -1 };
          let res;
          try { res = await remote.put(rec.path, rec.body, `tweak ${rec.id}`); } catch { res = { ok: false, status: 0 }; }
          status = res.status;
          if (!res.ok && !res.exists) return { sent, status };
          store.set('tweak.box', list().filter((r) => r.id !== rec.id));
          const done = store.get('tweak.sent') || [];
          const b = rec.body || {};
          done.push({ id: rec.id, t: b.t, screen: b.screen?.name || '', n: (b.marks || []).length });
          store.set('tweak.sent', done.slice(-100));
          sent++;
          changed();
        }
        return { sent, status };
      })().finally(() => { busy = null; });
      return busy;
    },
  };
}

// ── 段2：動かす・大きさ（§1-4）。mv＝{ dx, dy, s, l, t, r, b }（ずらし・同じ比の大きさ・辺ごとに広げた px） ──

/** 何も動かしていない mv */
export const MV0 = Object.freeze({ dx: 0, dy: 0, s: 1, l: 0, t: 0, r: 0, b: 0 });

/** 触っていなければ false */
export function moved(mv) {
  if (!mv) return false;
  return !!(mv.dx || mv.dy || (mv.s ?? 1) !== 1 || mv.l || mv.t || mv.r || mv.b);
}

/** 元の枠 → 直したい枠（大きさは中心から。辺は反対の辺を止めて広げる） */
export function targetRect(rect, mv) {
  const v = { ...MV0, ...(mv || {}) };
  const W = rect.w * v.s;
  const H = rect.h * v.s;
  const cx = rect.x + rect.w / 2 + v.dx;
  const cy = rect.y + rect.h / 2 + v.dy;
  const r = (n) => Math.round(n);
  return { x: r(cx - W / 2 - v.l), y: r(cy - H / 2 - v.t), w: r(W + v.l + v.r), h: r(H + v.t + v.b) };
}

/** 送る物の move・size・to（触っていない欄は null） */
export function moveOut(rect, mv) {
  const v = { ...MV0, ...(mv || {}) };
  const dw = v.l + v.r;
  const dh = v.t + v.b;
  return {
    move: v.dx || v.dy ? { dx: v.dx, dy: v.dy } : null,
    size: v.s !== 1 || dw || dh ? { scale: v.s, dw, dh } : null,
    to: moved(v) ? targetRect(rect, v) : null,
  };
}

/** 枠の横に出す差の数字（説明文ではなく数字） */
export function deltaText(mv) {
  const v = { ...MV0, ...(mv || {}) };
  const out = [];
  if (v.dy) out.push(`${v.dy > 0 ? '↓' : '↑'} ${Math.abs(v.dy)}`);
  if (v.dx) out.push(`${v.dx > 0 ? '→' : '←'} ${Math.abs(v.dx)}`);
  if (v.s !== 1) out.push(`× ${Number(v.s.toFixed(2))}`);
  const dw = v.l + v.r;
  const dh = v.t + v.b;
  if (dw) out.push(`幅 ${dw > 0 ? '+' : '−'}${Math.abs(dw)}`);
  if (dh) out.push(`高さ ${dh > 0 ? '+' : '−'}${Math.abs(dh)}`);
  return out.join('  ');
}

/** 指で引いた量から mv を作る。kind＝'move' か つまみ 'hx,hy'（角＝同じ比・辺＝その辺だけ）。c＝始めの枠の中心 */
export function dragMv(start, kind, dx, dy, p0, c) {
  const v = { ...MV0, ...start };
  const r = (n) => Math.round(n);
  if (kind === 'move') return { ...v, dx: r(v.dx + dx), dy: r(v.dy + dy) };
  const [hx, hy] = kind.split(',').map(Number);
  if (hx && hy) {
    const d0 = Math.hypot(p0.x - c.x, p0.y - c.y) || 1;
    const d1 = Math.hypot(p0.x + dx - c.x, p0.y + dy - c.y);
    return { ...v, s: Math.min(5, Math.max(0.2, Math.round(v.s * (d1 / d0) * 100) / 100)) };
  }
  if (hx > 0) v.r = r(v.r + dx);
  if (hx < 0) v.l = r(v.l - dx);
  if (hy > 0) v.b = r(v.b + dy);
  if (hy < 0) v.t = r(v.t - dy);
  return v;
}

const hits = (a, b) => !!a && !!b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** 帯の上下：選んだ部品（元と直したい先）と好みの側の帯が重なり、反対側なら重ならない時だけ反対へ */
export function barSide(pref, frames, bars) {
  const other = pref === 'top' ? 'bottom' : 'top';
  const on = (side) => frames.some((f) => hits(f, bars[side]));
  return on(pref) && !on(other) ? other : pref;
}
