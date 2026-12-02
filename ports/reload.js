// @ts-check
// 手で取り直す（ホーム左上・2026-12-02 本人）。未送信を送ってみて、端末の保存を書き終えてから、
// 新しい版（sw.js）があれば取り込み、開き直す。開き直すとルーティン・予定は置き場から読み直される。
// 未送信の記録・直しは端末の保存（IndexedDB・溜めは localStorage にも）に残るので、開き直しで消えない。

/** 約束を ms で打ち切る（打ち切ったら fallback） */
export function within(p, ms, fallback = null, wait = (f, t) => setTimeout(f, t)) {
  return new Promise((res) => {
    let done = false;
    const end = (v) => { if (!done) { done = true; res(v); } };
    wait(() => end(fallback), ms);
    Promise.resolve(p).then(end, () => end(fallback));
  });
}

/** 入れている途中の SW が「入れ終わり」か「捨てられた」になるまで待つ */
function installed(sw) {
  return new Promise((res) => {
    if (!sw || sw.state !== 'installing') { res(sw?.state); return; }
    sw.addEventListener('statechange', () => { if (sw.state !== 'installing') res(sw.state); });
  });
}

/**
 * @param {{
 *   sw?: any,                 // navigator.serviceWorker（無ければ版は見ない）
 *   send: () => any,          // 未送信を送る（電波なしでも進む）
 *   flushed: () => any,       // 端末の保存を書き終えるまで待つ
 *   reload: () => void,       // 開き直す
 *   wait?: (f: () => void, ms: number) => any,
 * }} o
 * @returns {Promise<{ fresh: boolean }>} fresh＝新しい版を取り込んだ
 */
export async function reloadApp(o) {
  const wait = o.wait || ((f, ms) => setTimeout(f, ms));
  await within(o.send(), 6000, null, wait);
  await within(o.flushed(), 3000, null, wait);
  let fresh = false;
  const reg = o.sw ? await within(o.sw.getRegistration(), 3000, null, wait) : null;
  if (reg) {
    await within(reg.update(), 8000, null, wait);
    if (reg.installing) await within(installed(reg.installing), 30000, null, wait);
    if (reg.waiting) {
      fresh = true;
      const changed = new Promise((res) => o.sw.addEventListener('controllerchange', res, { once: true }));
      reg.waiting.postMessage('skip');
      await within(changed, 4000, null, wait);
    }
  }
  await within(o.flushed(), 3000, null, wait);
  o.reload();
  return { fresh };
}
