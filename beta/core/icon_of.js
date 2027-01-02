// @ts-check
// 行・流れ・タスク・クエスト → 絵の名前（2027-01-01）。表＝data/icons.json（rows＝部品と行の id・flows・parts・rowRule＝名前の決まり）。
// 無い行は行の種類、それも無ければ名前の決まり、それも無ければ汎用。DOM は使わない。

/** @param {any} doc data/icons.json（読めなければ null） */
export function makeIcons(doc) {
  const d = doc || {};
  const none = d.fallback || 'hanyou';
  const has = (o, k) => !!o && typeof k === 'string' && Object.hasOwn(o, k);
  const rules = (list) => (list || []).map(([re, name]) => [new RegExp(re), name]);
  const rowRule = rules(d.rowRule);
  const taskRule = rules(d.taskRule);
  const byName = (list, name) => (list.find(([re]) => re.test(String(name || ''))) || [])[1] || '';
  return {
    none,
    flow: (id, r) => (has(d.flows, id) ? d.flows[id] : byName(rowRule, r?.name) || (r?.day && d.flows?._day) || none),
    /** 列の1行（core/flatten.js の Step） */
    row(s) {
      if (!s) return none;
      if (s.rest || (s.pomo && s.pomo.phase !== 'work')) return 'kyukei'; // ポモドーロの休みも休憩の絵（本の絵は集中だけ）
      if (s.prep) return 'junbi';
      if (has(d.parts, s.part)) return d.parts[s.part];
      if (has(d.parts, s.kind)) return d.parts[s.kind];
      const mine = d.rows?.[s.routine];
      const id = s.id || String(s.addr || '').split('/').pop();
      if (has(mine, id)) return mine[id];
      return byName(rowRule, s.name) || (has(d.flows, s.routine) ? d.flows[s.routine] : none);
    },
    task: (t) => byName(taskRule, t?.name) || (has(d.taskTag, t?.tag) ? d.taskTag[t.tag] : none),
    quest: (id) => (has(d.quests, id) ? d.quests[id] : none),
  };
}
