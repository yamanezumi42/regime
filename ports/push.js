// @ts-check
// 通知の送り係との通信（SPEC §3-17・§6-10・連動_通知.md）。送り係とのやりとりはこのファイルだけ。
// 合言葉は IndexedDB の 'key.push' にだけ置く（GitHub の鍵と同じ扱い）。画面・記録・localStorage・ログ・返り値に出さない。
// subscribe は必ず本人のタップの中で呼ぶ（最初に Notification.requestPermission を呼ぶため）。

import { copySecret } from './clip.js';

export const PUSH_URL = 'https://regime-push.mj-room.workers.dev';
export const KEY = 'key.push';
export const BASES = { prod: 'https://yamanezumi42.github.io/regime/', beta: 'https://yamanezumi42.github.io/regime/beta/' };
/** 返り値の status：-1＝許可されなかった・-2＝合言葉なし・-3＝この端末では使えない・0＝通信できない */
export const NO_PERM = -1;
export const NO_KEY = -2;
export const NO_SUPPORT = -3;

/** VAPID の公開鍵（b64url）→ バイト列 */
export function b64urlBytes(s) {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const sameBytes = (a, b) => {
  if (!a || !b) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

/**
 * 決めた時刻（設定に置いた一覧）→ 送り係の形。部品「時刻のきっかけ」が切なら全部切で送る
 * @param {any[]} alarms [{ id, at, days, flow, on }]
 * @param {(id: string) => string} nameOf 流れの名前（通知の本文）
 */
export function scheduleOf(alarms, nameOf, partOn = true) {
  return (alarms || []).slice(0, 20).map((a) => ({
    id: a.id, at: a.at, days: a.days, flow: a.flow, on: !!(partOn && a.on), title: 'リジーム', body: nameOf(a.flow) || a.flow,
  }));
}

/**
 * @param {{ store: any, beta: boolean, device: () => string, fetchFn?: typeof fetch,
 *   sw?: () => Promise<any>, perm?: () => Promise<string>, url?: string }} o
 */
export function makePush(o) {
  const f = o.fetchFn || ((...a) => fetch(...a));
  const url = o.url || PUSH_URL;
  const key = () => o.store.get(KEY);
  const sw = o.sw || (() => (typeof navigator !== 'undefined' && navigator.serviceWorker ? navigator.serviceWorker.ready : Promise.resolve(null)));
  const perm = o.perm || (() => Notification.requestPermission());

  /** 合言葉つきで呼ぶ。返り値に合言葉は入れない */
  async function call(method, path, body) {
    const k = key();
    if (!k) return { ok: false, status: NO_KEY, json: null };
    /** @type {Record<string, string>} */
    const h = { Authorization: `Bearer ${k}` };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    try {
      const r = await f(url + path, { method, headers: h, cache: 'no-store', ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
      let json = null;
      try { json = await r.json(); } catch { json = null; }
      return { ok: r.ok, status: r.status, json };
    } catch { return { ok: false, status: 0, json: null }; }
  }

  return {
    hasKey: () => !!key(),
    setKey: (v) => o.store.set(KEY, String(v)),
    clearKey: () => o.store.del(KEY),
    /** 合言葉をクリップボードへ（本人の求め・2026-12-22）。返すのは写せたかだけ */
    copyKey: (clip) => copySecret(key, clip),
    /** 購読：許可 → /vapid → pushManager.subscribe → /subscribe */
    async subscribe() {
      if (!key()) return { ok: false, status: NO_KEY };
      let p = 'default';
      try { p = await perm(); } catch { p = 'denied'; }
      if (p !== 'granted') return { ok: false, status: NO_PERM };
      try {
        const reg = await sw();
        if (!reg || !reg.pushManager) return { ok: false, status: NO_SUPPORT };
        const v = await f(`${url}/vapid`, { cache: 'no-store' });
        if (!v.ok) return { ok: false, status: v.status };
        const pub = b64urlBytes((await v.json()).pub);
        let sub = await reg.pushManager.getSubscription();
        if (sub && !sameBytes(sub.options?.applicationServerKey, pub)) { await sub.unsubscribe().catch(() => {}); sub = null; }
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pub });
        const r = await call('POST', '/subscribe', { subscription: sub.toJSON(), base: o.beta ? BASES.beta : BASES.prod, device: o.device() });
        return { ok: r.ok, status: r.status };
      } catch { return { ok: false, status: 0 }; }
    },
    /** 購読をやめる（送り係から消し、端末の購読も切る） */
    async unsubscribe() {
      try {
        const reg = await sw();
        const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
        if (!sub) return { ok: true, status: 200 };
        const r = await call('POST', '/unsubscribe', { endpoint: sub.endpoint });
        await sub.unsubscribe().catch(() => {});
        return { ok: r.ok, status: r.status };
      } catch { return { ok: false, status: 0 }; }
    },
    getSchedule: () => call('GET', '/schedule'),
    /** 決めた時刻を丸ごと置き換える */
    setSchedule: (list) => call('PUT', '/schedule', { schedule: list }),
    /** 今すぐ全部の購読へ試しに送る */
    test: (x = {}) => call('POST', '/test', x),
  };
}
