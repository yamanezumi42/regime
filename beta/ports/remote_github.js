// @ts-check
// 置き場との通信係（SPEC §6-6）。置き場とのやりとりはこのファイルだけ。
// 約束：ready()・put(path, json, msg)・get(path)・list(dir)。別の置き場へ移る時は同じ約束の remote_xxx.js を作る。
// 鍵は token() で毎回受け取る。鍵をログ・返り値・例外の文に入れない。

const API = 'https://api.github.com';

/** 文字列（UTF-8）→ base64 */
export function b64(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** base64 → 文字列（UTF-8） */
function unb64(s) {
  const bin = atob(String(s).replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * @param {{ repo: string, token: () => (string|null), fetchFn?: typeof fetch, branch?: string }} o
 */
export function makeRemote(o) {
  const f = o.fetchFn || ((...a) => fetch(...a));
  const url = (path) => `${API}/repos/${o.repo}/contents/${String(path).split('/').map(encodeURIComponent).join('/')}`;
  const headers = () => ({
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${o.token()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  });

  return {
    ready: () => !!o.token(),
    /** 新しいファイルを作る。201＝作った。exists＝同じ名前がもうある（＝前に送った物） */
    async put(path, json, msg = 'add') {
      const body = { message: msg, content: b64(JSON.stringify(json, null, 1) + '\n') };
      if (o.branch) body.branch = o.branch;
      const r = await f(url(path), { method: 'PUT', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status !== 422) return { ok: r.status === 201 || r.status === 200, exists: false, status: r.status };
      // 422 はほかの理由でも返る。本当に同じ名前があるかを読んで確かめる
      const g = await f(url(path), { method: 'HEAD', headers: headers() });
      return { ok: false, exists: g.status === 200, status: r.status };
    },
    async get(path) {
      const r = await f(url(path), { headers: headers() });
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.content ? JSON.parse(unb64(j.content)) : null;
    },
    async list(dir) {
      const r = await f(url(dir), { headers: headers() });
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j) ? j.map((x) => ({ name: x.name, path: x.path, type: x.type })) : [];
    },
  };
}
