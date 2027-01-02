// @ts-check
// 記録の溜めと送り（SPEC §5-6・§6-6）。DOM・fetch・Date.now は使わない（保存と置き場は引数で受け取る）。
// 出来事は起きた時に溜め（store の 'outbox'）へ。送る時は溜めを全部まとめて1ファイルにして置き場へ PUT。
// 置き場が「作った」か「もうある」と返した物だけ溜めから消す。ファイル名は溜めの中身（id）から決める
// ＝同じ物をもう一度送っても同じ名前になり、置き場で「もうある」になる（2回入らない）。

const MAX_PER_FILE = 3000;

/** 時刻（ミリ秒）→ 端末の時差つきの ISO（例 2026-11-30T22:10:05.120+09:00） */
export function iso(ms) {
  const d = new Date(ms);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
    + `.${p(d.getMilliseconds(), 3)}${sign}${p(Math.floor(a / 60))}:${p(a % 60)}`;
}

/** 文字列 → 12桁の16進（FNV-1a を2通り） */
export function hash12(s) {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193 + 2) >>> 0;
  }
  return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 12);
}

/**
 * 溜めの一覧 → 置き場に置く1ファイル
 * @param {{ id: string, run: string, flow: string, ev: any }[]} entries
 * @param {{ device: string, app: string }} meta
 */
export function buildFile(entries, meta) {
  const runs = [];
  const byRun = new Map();
  for (const e of entries) {
    let r = byRun.get(e.run);
    if (!r) { r = { run: e.run, flow: e.flow, events: [] }; byRun.set(e.run, r); runs.push(r); }
    r.events.push({ ...e.ev, t: iso(e.ev.t) });
  }
  const first = iso(entries[0].ev.t);
  const [y, m, d] = first.slice(0, 10).split('-');
  const dev = String(meta.device).replace(/[^\w-]/g, '');
  const name = `${dev}-${hash12(entries.map((e) => e.id).join('|'))}`;
  return {
    path: `records/${y}/${m}/${d}/${name}.json`,
    body: { schema: 1, device: meta.device, app: meta.app, runs },
  };
}

/**
 * @param {{ store: { get: (k:string)=>any, set: (k:string, v:any)=>any },
 *   remote: { ready: ()=>boolean, put: (path:string, json:any, msg?:string)=>Promise<{ok:boolean, exists?:boolean, status:number}> },
 *   meta: () => { device: string, app: string }, onChange?: (n:number)=>void }} deps
 */
export function makeOutbox(deps) {
  const { store, remote } = deps;
  /** @type {Promise<any> | null} */
  let busy = null;
  let last = { status: 0, at: 0 };
  const list = () => /** @type {any[]} */ (store.get('outbox') || []);
  const changed = () => deps.onChange?.(list().length);

  return {
    /** 出来事を1つ溜める。同じ id は2回入れない */
    add(ev, run, flow, idx) {
      if (!ev || ev.k === 'cue' || !run) return;
      const id = `${run}:${idx}`;
      const cur = list();
      if (cur.some((e) => e.id === id)) return;
      cur.push({ id, run, flow, at: ev.t, ev });
      store.set('outbox', cur);
      changed();
    },
    count: () => list().length,
    /** いちばん古い溜めの時刻（無ければ null） */
    oldest() { const l = list(); return l.length ? l[0].at : null; },
    get last() { return last; },
    /** 溜めを全部まとめて送る。送っている途中に呼ばれたら、その終わりを待つ */
    flush(now = 0) {
      if (busy) return busy;
      busy = (async () => {
        const snap = list().slice(0, MAX_PER_FILE);
        if (!snap.length) return { sent: 0, status: 0 };
        if (!remote.ready()) { last = { status: -1, at: now }; return { sent: 0, status: -1 }; }
        const { path, body } = buildFile(snap, deps.meta());
        let res;
        try { res = await remote.put(path, body, `records ${snap.length}`); } catch { res = { ok: false, status: 0 }; }
        last = { status: res.status, at: now };
        if (!res.ok && !res.exists) return { sent: 0, status: res.status };
        const ids = new Set(snap.map((e) => e.id));
        store.set('outbox', list().filter((e) => !ids.has(e.id)));
        changed();
        return { sent: snap.length, status: res.status, path };
      })().finally(() => { busy = null; });
      return busy;
    },
  };
}
