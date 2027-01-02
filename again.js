// @ts-check
// 途中でやめた流れの続き（計算は core/reopen.js・控えは session.js が store 'half' に流れごとに1つ・2027-01-01）。
import { canReopen, leftOf } from './core/reopen.js';

/** @param {any} app */
export function makeAgain(app) {
  const all = () => Object.values(app.store.get('half') || {}).filter((st) => canReopen(st, app.clock.now()));
  const view = (st) => ({ id: st.flow, step: st.steps[st.idx], left: st.cut.left * 1000, all: leftOf(st), at: st.cut.t });
  return {
    /** 続けられる流れ（やめたのが新しい順） */
    list: () => all().map(view).sort((a, b) => b.at - a.at),
    get(id) { const st = all().find((x) => x.flow === id); return st ? view(st) : null; },
    async go(id) {
      const st = all().find((x) => x.flow === id);
      if (!st) return app.startFlow(id);
      app.audio.unlock();
      await app.ready(st.steps);
      await app.cover; // 覆いの動きが終わってから数え始める（main.js の startFlow と同じ）
      app.cover = null;
      if (app.session.reopen(id)) app.go('run');
    },
  };
}
