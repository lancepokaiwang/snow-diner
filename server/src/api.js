/* 《雪原食堂》同步 API。只存金鑰與短碼的雜湊；存檔內容由遊戲端的 vet() 過濾，這裡只檢查外形與大小 */
const MAX_BYTES = 60000,
  MAX_DEVICES = 20,
  MAX_DAILY = 500,
  PAIR_MS = 10 * 60 * 1000,
  DAY_MS = 86400000,
  KEEP_DAYS = 365,
  ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

class Fail extends Error {
  constructor(status, code, extra = '') {
    super(code);
    Object.assign(this, { status, code, extra });
  }
}
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
const newToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
/* 捨棄除不盡的尾段，讓每個字元機率相同 */
function newCode() {
  const top = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < 8)
    for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < top && out.length < 8) out += ALPHABET[b % ALPHABET.length];
  return out;
}
async function sha(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/* 邊讀邊計算，不相信 Content-Length */
async function readBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader(),
    parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Fail(413, 'too_large');
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return new TextDecoder().decode(all);
}
async function readSave(request) {
  const text = await readBody(request);
  let b = null;
  try {
    b = JSON.parse(text);
  } catch {}
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.v !== 1 || !Number.isFinite(b.t)) throw new Fail(400, 'bad_save');
  return text;
}
async function auth(request, env) {
  const token = /^Bearer (\S+)$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) throw new Fail(401, 'unauthorized');
  const hash = await sha(token),
    row = await env.DB.prepare('SELECT save_id FROM devices WHERE token_hash = ?').bind(hash).first();
  if (!row) throw new Fail(401, 'unauthorized');
  return { hash, id: row.save_id };
}
async function limit(request, env, name) {
  if (!env.RL) return;
  const { success } = await env.RL.limit({ key: `${name}:${request.headers.get('CF-Connecting-IP') || ''}` });
  if (!success) throw new Fail(429, 'rate_limited');
}
const current = (env, id) => env.DB.prepare('SELECT rev, data FROM saves WHERE id = ?').bind(id).first();
const json = (status, value) => ({ status, body: JSON.stringify(value) });

const ROUTES = {
  async 'POST /save'(request, env, now) {
    await limit(request, env, 'save');
    const data = await readSave(request);
    const day = await env.DB.prepare(
      'INSERT INTO daily (day, created) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET created = created + 1 WHERE created < ?',
    )
      .bind(dayOf(now), MAX_DAILY)
      .run();
    if (!day.meta.changes) throw new Fail(429, 'daily_limit');
    const token = newToken(),
      id = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO saves (id, rev, data, updated) VALUES (?, 1, ?, ?)').bind(id, data, now),
      env.DB.prepare('INSERT INTO devices (token_hash, save_id) VALUES (?, ?)').bind(await sha(token), id),
    ]);
    return json(201, { token, rev: 1 });
  },
  async 'GET /save'(request, env) {
    const row = await current(env, (await auth(request, env)).id);
    if (!row) throw new Fail(401, 'unauthorized');
    return { status: 200, body: `{"rev":${row.rev},"data":${row.data}}` };
  },
  async 'PUT /save'(request, env, now) {
    const { id } = await auth(request, env),
      tag = request.headers.get('If-Match') || '';
    if (!/^\d{1,15}$/.test(tag)) throw new Fail(400, 'bad_save');
    const rev = Number(tag),
      data = await readSave(request);
    const r = await env.DB.prepare('UPDATE saves SET rev = rev + 1, data = ?, updated = ? WHERE id = ? AND rev = ?')
      .bind(data, now, id, rev)
      .run();
    if (r.meta.changes) return json(200, { rev: rev + 1 });
    const row = await current(env, id);
    if (!row) throw new Fail(401, 'unauthorized');
    throw new Fail(409, 'conflict', `,"rev":${row.rev},"data":${row.data}`);
  },
  async 'DELETE /save'(request, env) {
    const { id } = await auth(request, env);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM pairs WHERE save_id = ?').bind(id),
      env.DB.prepare('DELETE FROM devices WHERE save_id = ?').bind(id),
      env.DB.prepare('DELETE FROM saves WHERE id = ?').bind(id),
    ]);
    return { status: 204 };
  },
  async 'DELETE /device'(request, env) {
    const { id, hash } = await auth(request, env),
      gone = 'NOT EXISTS (SELECT 1 FROM devices WHERE save_id = ?)';
    await env.DB.batch([
      env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(hash),
      env.DB.prepare(`DELETE FROM pairs WHERE save_id = ? AND ${gone}`).bind(id, id),
      env.DB.prepare(`DELETE FROM saves WHERE id = ? AND ${gone}`).bind(id, id),
    ]);
    return { status: 204 };
  },
  async 'POST /pair'(request, env, now) {
    const { id } = await auth(request, env),
      code = newCode(),
      expires = now + PAIR_MS;
    await env.DB.prepare('INSERT OR REPLACE INTO pairs (save_id, code_hash, expires) VALUES (?, ?, ?)')
      .bind(id, await sha(code), expires)
      .run();
    return json(201, { code, expires });
  },
  async 'POST /pair/claim'(request, env, now) {
    await limit(request, env, 'claim');
    const bad = () => new Fail(404, 'bad_code');
    let code, token;
    try {
      ({ code, token = newToken() } = JSON.parse(await readBody(request)));
    } catch (e) {
      throw e instanceof Fail ? e : bad();
    }
    // 裝置可以自帶金鑰，回應遺失時才能用它確認這次領取有沒有成功
    if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) throw new Fail(400, 'bad_token');
    if (typeof code !== 'string') throw bad();
    code = code.toUpperCase().replace(/[\s-]/g, '');
    if (code.length !== 8) throw bad();
    const hash = await sha(code),
      found = await env.DB.prepare(
        'SELECT (SELECT COUNT(*) FROM devices d WHERE d.save_id = p.save_id) AS n FROM pairs p WHERE code_hash = ? AND expires > ?',
      )
        .bind(hash, now)
        .first();
    if (!found) throw bad();
    if (found.n >= MAX_DEVICES) throw new Fail(409, 'device_limit');
    // 真正的一次性由這個 DELETE 保證，上面的查詢只是先擋掉裝置已滿的情況
    const used = await env.DB.prepare('DELETE FROM pairs WHERE code_hash = ? AND expires > ? RETURNING save_id').bind(hash, now).first();
    const row = used && (await current(env, used.save_id));
    if (!row) throw bad();
    await env.DB.prepare('INSERT INTO devices (token_hash, save_id) VALUES (?, ?)')
      .bind(await sha(token), used.save_id)
      .run();
    return { status: 200, body: `{"token":"${token}","rev":${row.rev},"data":${row.data}}` };
  },
};

function headersFor(request, env) {
  const h = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' }),
    origin = request.headers.get('Origin') || '',
    list = (env.ORIGINS || '').split(',').map((s) => s.trim());
  if (origin && (list.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin))) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    h.set('Access-Control-Allow-Headers', 'authorization, content-type, if-match');
    h.set('Access-Control-Max-Age', '86400');
  }
  return h;
}

export async function handle(request, env, now = Date.now()) {
  const headers = headersFor(request, env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  let r;
  try {
    const key = `${request.method} ${new URL(request.url).pathname}`;
    if (!Object.hasOwn(ROUTES, key)) throw new Fail(404, 'not_found');
    r = await ROUTES[key](request, env, now);
  } catch (e) {
    r =
      e instanceof Fail
        ? { status: e.status, body: `{"error":"${e.code}"${e.extra}}` }
        : { status: 500, body: '{"error":"server_error"}' };
  }
  if (r.body) headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(r.body ?? null, { status: r.status, headers });
}

export async function cleanup(env, now = Date.now()) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM saves WHERE updated < ?').bind(now - KEEP_DAYS * DAY_MS),
    env.DB.prepare('DELETE FROM devices WHERE save_id NOT IN (SELECT id FROM saves)'),
    env.DB.prepare('DELETE FROM pairs WHERE expires <= ? OR save_id NOT IN (SELECT id FROM saves)').bind(now),
    env.DB.prepare('DELETE FROM daily WHERE day < ?').bind(dayOf(now - DAY_MS)),
  ]);
}
