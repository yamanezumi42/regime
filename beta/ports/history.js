// @ts-check
// 端末に残す記録（SPEC §6-6 の4）：結果・集計・繰り越しを電波なしで出すため。月ごとに分けて持つ。
// 形：store の 'hist:YYYY-MM' ＝ [{ run, flow, events: [{ t(ms), k, … }] }]。'hist:months' ＝ 月の一覧。
// 何か月分を持つかは §10-17（案のまま試す）：KEEP_MONTHS。

const KEEP_MONTHS = 24;

const monthOf = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** @param {{ get: (k: string) => any, set: (k: string, v: any) => any, del: (k: string) => void }} store */
export function makeHistory(store) {
  const months = () => /** @type {string[]} */ (store.get('hist:months') || []);
  /** 流れの id（run）ごとに、始まりの月の箱へ入れる */
  const where = new Map();

  return {
    /** 出来事を1つ足す（cue は足さない） */
    add(ev, run, flow) {
      if (!ev || ev.k === 'cue' || !run) return;
      let m = where.get(run);
      if (!m) {
        m = monthOf(ev.t);
        for (const x of months()) {
          if ((store.get(`hist:${x}`) || []).some((r) => r.run === run)) { m = x; break; }
        }
        where.set(run, m);
      }
      const list = store.get(`hist:${m}`) || [];
      let r = list.find((x) => x.run === run);
      if (!r) { r = { run, flow, events: [] }; list.push(r); }
      if (r.events.some((e) => e.t === ev.t && e.k === ev.k && e.item === ev.item)) return;
      r.events.push(ev);
      store.set(`hist:${m}`, list);
      const ms = months();
      if (!ms.includes(m)) {
        ms.push(m);
        ms.sort();
        while (ms.length > KEEP_MONTHS) store.del(`hist:${ms.shift()}`);
        store.set('hist:months', ms);
      }
    },
    /** 全部の流れ（古い順） */
    runs() {
      return months().flatMap((m) => store.get(`hist:${m}`) || []);
    },
  };
}
