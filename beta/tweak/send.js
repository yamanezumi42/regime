// @ts-check
// 直しモード：送る係（SPEC_直しモード §3-5）。溜め（store の 'tweak.box'）へ入れてから、記録の置き場へ put。
// 置き場との通信は今の ports/remote_github.js（app.recRemote）をそのまま使う。
// 送る前に、鍵・合言葉が中身に入っていないかを確かめる（入っていれば送らない）。
import { buildTweak, isClean, makeTweakBox } from '../core/tweak.js';

/** @type {WeakMap<any, ReturnType<typeof makeTweakBox>>} */
const boxes = new WeakMap();

export function boxOf(app) {
  let b = boxes.get(app);
  if (!b) {
    b = makeTweakBox({ store: app.store, remote: app.recRemote, onChange: (n) => app.bus.emit('tweak.box', n) });
    boxes.set(app, b);
  }
  return b;
}

/** 端末にしまった秘密（比べるためだけ。外へ出さない） */
const secretsOf = (app) => [app.store.get('key'), app.store.get('key.push')];

/**
 * 送る物を組み、秘密を確かめ、溜めへ入れて送る
 * @returns {Promise<{ id: string|null, status: number, sent: number }>} status -9＝秘密が入っていたので送らない
 */
export async function sendTweak(app, o) {
  const rec = buildTweak({
    t: app.clock.now(), device: app.settings.device, app: app.version?.ver || '', beta: !!app.beta, ...o,
  });
  if (!isClean(JSON.stringify(rec.body), secretsOf(app))) return { id: null, status: -9, sent: 0 };
  const box = boxOf(app);
  box.add(rec);
  const r = await box.flush();
  return { id: rec.id, status: r.status, sent: r.sent };
}

/** 溜めに残っている物を送る（起動の時・裏に回る時・電波が戻った時） */
export function flush(app) { return boxOf(app).flush(); }
