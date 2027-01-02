// @ts-check
// 置き場との通信係（SPEC §6-6）。置き場とのやりとりはこのファイルだけ。
// 約束：ready()・put(path, json, msg)・get(path)・list(dir)・read(path)・write(path, json, sha, msg)・commits(path)・getAt(path, ref)。別の置き場へ移る時は同じ約束の remote_xxx.js を作る。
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
  const headers = () => {
    const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    const t = o.token();
    if (t) h.Authorization = `Bearer ${t}`;
    return h;
  };
  const q = (ref) => (ref ? `?ref=${encodeURIComponent(ref)}` : (o.branch ? `?ref=${encodeURIComponent(o.branch)}` : ''));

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
    /** 中身と版（sha）。無ければ { status: 404 }。読めなければ status だけ */
    async read(path, ref = '') {
      const r = await f(url(path) + q(ref), { headers: headers(), cache: 'no-store' });
      if (!r.ok) return { status: r.status, json: null, sha: null };
      const j = await r.json();
      return { status: r.status, json: j && j.content ? JSON.parse(unb64(j.content)) : null, sha: j.sha || null };
    },
    /** 変わった時だけ中身を読む（ETag）。変わっていなければ status 304（GitHub の回数に数えない）。left＝残りの回数 */
    async peek(path, etag = '') {
      const r = await f(url(path) + q(''), { headers: { ...headers(), ...(etag ? { 'If-None-Match': etag } : {}) }, cache: 'no-store',
        ...(typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {}) });
      const left = r.headers?.get('x-ratelimit-remaining');
      const out = { status: r.status, json: null, etag, left: left == null ? null : Number(left) };
      if (!r.ok) return out;
      const j = await r.json();
      return { ...out, json: j && j.content ? JSON.parse(unb64(j.content)) : null, etag: r.headers?.get('etag') || '' };
    },
    /** 書く。sha＝読んだ版（新しいファイルは null）。409/422＝間に誰かが書いた */
    async write(path, json, sha, msg = 'edit') {
      const body = { message: msg, content: b64(`${JSON.stringify(json, null, 2)}\n`) };
      if (sha) body.sha = sha;
      if (o.branch) body.branch = o.branch;
      const r = await f(url(path), { method: 'PUT', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      let newSha = null;
      if (r.ok) { try { newSha = (await r.json())?.content?.sha || null; } catch { newSha = null; } }
      return { ok: r.ok, status: r.status, sha: newSha };
    },
    /** そのファイルの版の一覧（新しい順）：[{ sha, at, msg }] */
    async commits(path, n = 30) {
      const u = `${API}/repos/${o.repo}/commits?path=${encodeURIComponent(path)}&per_page=${n}`;
      const r = await f(u, { headers: headers(), cache: 'no-store' });
      if (!r.ok) return { status: r.status, list: [] };
      const j = await r.json();
      const list = Array.isArray(j) ? j.map((c) => ({ sha: c.sha, at: c.commit?.committer?.date || c.commit?.author?.date || '', msg: c.commit?.message || '' })) : [];
      return { status: r.status, list };
    },
    async list(dir) {
      const r = await f(url(dir), { headers: headers(), cache: 'no-store' });
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j) ? j.map((x) => ({ name: x.name, path: x.path, type: x.type, ...(x.sha ? { sha: x.sha } : {}) })) : [];
    },
  };
}
