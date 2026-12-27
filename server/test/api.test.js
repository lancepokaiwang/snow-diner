import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, cleanup } from '../src/api.js';
import { makeDB } from './d1.js';

const T0 = Date.UTC(2027, 0, 10, 12);
const DAY = 86400000;
const SAVE = { v: 1, t: 100, free: null, run: null, meta: { lv: 2 } };

function setup(extra = {}) {
  const env = { DB: makeDB(), ORIGINS: 'https://a.example,https://b.example', ...extra };
  const call = async (method, path, o = {}) => {
    const headers = { Origin: o.origin ?? 'https://a.example', 'CF-Connecting-IP': o.ip ?? '1.1.1.1', ...o.headers };
    if (o.token) headers.Authorization = `Bearer ${o.token}`;
    if (o.rev !== undefined) headers['If-Match'] = String(o.rev);
    const body = o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body));
    const r = await handle(new Request('https://api.example' + path, { method, headers, body }), env, o.now ?? T0);
    const text = await r.text();
    return { status: r.status, json: text ? JSON.parse(text) : null, headers: r.headers };
  };
  const create = async (body = SAVE, o = {}) => (await call('POST', '/save', { body, ...o })).json.token;
  const pair = async (token, o = {}) => (await call('POST', '/pair', { token, ...o })).json.code;
  const claim = (code, o = {}) => call('POST', '/pair/claim', { body: { code }, ...o });
  return { env, call, create, pair, claim };
}
const sized = (n, ch = 'a') => {
  const base = JSON.stringify({ v: 1, t: 1, x: '' });
  return base.slice(0, -2) + ch.repeat((n - base.length) / Buffer.byteLength(ch)) + '"}';
};

test('建立後可讀回', async () => {
  const { call } = setup();
  const r = await call('POST', '/save', { body: SAVE });
  assert.equal(r.status, 201);
  assert.equal(r.json.rev, 1);
  const g = await call('GET', '/save', { token: r.json.token });
  assert.equal(g.status, 200);
  assert.deepEqual(g.json, { rev: 1, data: SAVE });
});

test('資料庫不含原始金鑰與短碼', async () => {
  const { env, create, pair } = setup();
  const token = await create();
  const code = await pair(token);
  const dump = JSON.stringify(['saves', 'devices', 'pairs', 'daily'].map(env.DB.rows));
  assert.ok(token.length >= 43);
  assert.ok(!dump.includes(token));
  assert.ok(!dump.includes(code));
});

test('寫入會增加版本', async () => {
  const { call, create } = setup();
  const token = await create();
  const r = await call('PUT', '/save', { token, rev: 1, body: { ...SAVE, t: 200 } });
  assert.deepEqual([r.status, r.json], [200, { rev: 2 }]);
  assert.equal((await call('GET', '/save', { token })).json.data.t, 200);
});

test('舊版本寫入回 409，內容不變', async () => {
  const { call, create } = setup();
  const token = await create();
  await call('PUT', '/save', { token, rev: 1, body: { ...SAVE, t: 200 } });
  const r = await call('PUT', '/save', { token, rev: 1, body: { ...SAVE, t: 300 } });
  assert.equal(r.status, 409);
  assert.deepEqual(r.json, { error: 'conflict', rev: 2, data: { ...SAVE, t: 200 } });
  assert.equal((await call('GET', '/save', { token })).json.data.t, 200);
});

test('沒帶或帶錯 If-Match 回 400，內容不變', async () => {
  const { call, create } = setup();
  const token = await create();
  for (const rev of [undefined, 'abc', '*'])
    assert.equal((await call('PUT', '/save', { token, rev, body: { ...SAVE, t: 9 } })).status, 400);
  assert.equal((await call('GET', '/save', { token })).json.rev, 1);
});

test('金鑰錯誤或缺少都是 401', async () => {
  const { call } = setup();
  for (const token of [undefined, 'nope'])
    for (const [m, p] of [['GET', '/save'], ['PUT', '/save'], ['DELETE', '/save'], ['DELETE', '/device'], ['POST', '/pair']]) {
      const r = await call(m, p, { token, rev: 1, body: m === 'PUT' ? SAVE : undefined });
      assert.deepEqual([m, p, r.status, r.json.error], [m, p, 401, 'unauthorized']);
    }
});

test('未知路徑回 404', async () => {
  const { call } = setup();
  assert.equal((await call('GET', '/x')).status, 404);
  assert.equal((await call('GET', '/pair')).status, 404);
});

test('配對後兩把金鑰讀到同一份存檔', async () => {
  const { call, create, pair, claim } = setup();
  const a = await create();
  const code = await pair(a);
  assert.match(code, /^[2-9A-HJKMNP-Z]{8}$/);
  const r = await claim(code);
  assert.equal(r.status, 200);
  assert.notEqual(r.json.token, a);
  assert.deepEqual([r.json.rev, r.json.data], [1, SAVE]);
  for (const token of [a, r.json.token]) assert.equal((await call('GET', '/save', { token })).status, 200);
});

test('短碼不分大小寫，忽略空白與連字號', async () => {
  const { create, pair, claim } = setup();
  const c = await pair(await create());
  assert.equal((await claim(` ${c.slice(0, 4).toLowerCase()}-${c.slice(4)} `)).status, 200);
});

test('短碼只能用一次', async () => {
  const { create, pair, claim } = setup();
  const c = await pair(await create());
  await claim(c);
  const r = await claim(c);
  assert.deepEqual([r.status, r.json.error], [404, 'bad_code']);
});

test('短碼 10 分鐘過期', async () => {
  const { create, pair, claim } = setup();
  const a = await create();
  assert.equal((await claim(await pair(a), { now: T0 + 600000 })).status, 404);
  assert.equal((await claim(await pair(a), { now: T0 + 599999 })).status, 200);
});

test('重新產生短碼後舊碼失效', async () => {
  const { create, pair, claim } = setup();
  const a = await create();
  const old = await pair(a);
  const now = await pair(a);
  assert.equal((await claim(old)).status, 404);
  assert.equal((await claim(now)).status, 200);
});

test('短碼格式錯誤不會出錯', async () => {
  const { call, claim } = setup();
  for (const c of [undefined, 5, '', 'ABC', {}]) assert.equal((await claim(c)).status, 404);
  assert.equal((await call('POST', '/pair/claim', { raw: '{' })).status, 404);
  assert.equal((await call('POST', '/pair/claim', { raw: 'null' })).status, 404);
});

test('最多 20 台裝置，滿了不消耗短碼', async () => {
  const { call, create, pair, claim } = setup();
  const a = await create();
  let last;
  for (let i = 0; i < 19; i++) last = (await claim(await pair(a))).json.token;
  const c = await pair(a);
  const r = await claim(c);
  assert.deepEqual([r.status, r.json.error], [409, 'device_limit']);
  assert.equal((await call('DELETE', '/device', { token: last })).status, 204);
  assert.equal((await claim(c)).status, 200);
});

test('解除其中一台不影響另一台', async () => {
  const { call, create, pair, claim } = setup();
  const a = await create();
  const b = (await claim(await pair(a))).json.token;
  assert.equal((await call('DELETE', '/device', { token: b })).status, 204);
  assert.equal((await call('GET', '/save', { token: b })).status, 401);
  assert.equal((await call('GET', '/save', { token: a })).status, 200);
});

test('解除最後一台會刪除該存檔，不影響別人的', async () => {
  const { env, call, create, pair } = setup();
  const other = await create();
  await pair(other);
  const a = await create();
  await pair(a);
  await call('DELETE', '/device', { token: a });
  assert.deepEqual(['saves', 'devices', 'pairs'].map((t) => env.DB.rows(t).length), [1, 1, 1]);
  assert.equal((await call('GET', '/save', { token: other })).status, 200);
});

test('刪除存檔後所有裝置都失效', async () => {
  const { env, call, create, pair, claim } = setup();
  const other = await create();
  const a = await create();
  const b = (await claim(await pair(a))).json.token;
  await pair(a);
  assert.equal((await call('DELETE', '/save', { token: b })).status, 204);
  for (const token of [a, b]) assert.equal((await call('GET', '/save', { token })).status, 401);
  assert.deepEqual(['saves', 'devices', 'pairs'].map((t) => env.DB.rows(t).length), [1, 1, 0]);
  assert.equal((await call('GET', '/save', { token: other })).status, 200);
});

test('大小以位元組計算，上限 60,000', async () => {
  const { call, create } = setup();
  const token = await create();
  const put = (raw, rev, headers) => call('PUT', '/save', { token, rev, raw, headers });
  assert.equal(Buffer.byteLength(sized(60000)), 60000);
  assert.equal((await put(sized(60000), 1)).status, 200);
  assert.equal((await put(sized(60001), 2)).status, 413);
  const zh = sized(60002, '雪');
  assert.ok(zh.length < 60000 && Buffer.byteLength(zh) > 60000);
  assert.equal((await put(zh, 2)).status, 413);
  assert.equal((await put(sized(60001), 2, { 'Content-Length': '10' })).status, 413);
  assert.equal((await call('POST', '/save', { raw: sized(60001) })).status, 413);
});

test('內容驗證', async () => {
  const { call, create } = setup();
  const token = await create();
  for (const raw of ['', '{', '[]', 'null', '5', '{"v":2,"t":1}', '{"v":1,"t":"1"}', '{"v":1,"t":1e999}', '{"v":1}']) {
    assert.deepEqual([raw, (await call('POST', '/save', { raw })).status], [raw, 400]);
    assert.deepEqual([raw, (await call('PUT', '/save', { token, rev: 1, raw })).status], [raw, 400]);
  }
});

test('每天最多建立 500 份，換日後恢復', async () => {
  const { env, call } = setup();
  for (let i = 0; i < 500; i++) assert.equal((await call('POST', '/save', { body: SAVE })).status, 201);
  const r = await call('POST', '/save', { body: SAVE });
  assert.deepEqual([r.status, r.json.error, env.DB.rows('saves').length], [429, 'daily_limit', 500]);
  assert.equal((await call('POST', '/save', { body: SAVE, now: T0 + DAY })).status, 201);
});

test('限流依來源套用在建立與領取', async () => {
  const keys = [];
  const RL = { limit: async ({ key }) => (keys.push(key), { success: false }) };
  const { call, claim } = setup({ RL });
  const a = await call('POST', '/save', { body: SAVE, ip: '9.9.9.9' });
  assert.deepEqual([a.status, a.json.error], [429, 'rate_limited']);
  assert.equal((await claim('ABCDEFGH', { ip: '9.9.9.9' })).status, 429);
  assert.ok(keys.length === 2 && keys.every((k) => k.includes('9.9.9.9')));
});

test('CORS', async () => {
  const { call } = setup();
  const acao = async (origin, method = 'GET') => (await call(method, '/save', { origin })).headers.get('Access-Control-Allow-Origin');
  for (const o of ['https://a.example', 'https://b.example', 'http://localhost:3000']) assert.equal(await acao(o), o);
  for (const o of ['https://evil.example', 'null', 'http://localhost.evil.example', 'https://a.example.evil.example']) assert.equal(await acao(o), null);
  const p = await call('OPTIONS', '/save');
  assert.equal(p.status, 204);
  assert.equal(p.headers.get('Access-Control-Allow-Headers'), 'authorization, content-type, if-match');
  assert.equal(p.headers.get('Access-Control-Allow-Methods'), 'GET, POST, PUT, DELETE');
  assert.equal(p.headers.get('Access-Control-Max-Age'), '86400');
});

test('所有回應都不快取，錯誤也有 CORS 標頭', async () => {
  const { call, create } = setup();
  const token = await create();
  for (const o of [{ token }, {}]) {
    const r = await call('GET', '/save', o);
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://a.example');
    assert.equal(r.headers.get('Vary'), 'Origin');
  }
});

test('資料庫出錯時不洩漏訊息', async () => {
  const { call } = setup({ DB: { prepare: () => { throw new Error('secret detail'); } } });
  const r = await call('GET', '/save', { token: 'x' });
  assert.deepEqual([r.status, r.json], [500, { error: 'server_error' }]);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://a.example');
});

test('清理過期資料', async () => {
  const { env, call, create, pair } = setup();
  const old = await create(SAVE, { now: T0 - 366 * DAY });
  const keep = await create(SAVE, { now: T0 - 364 * DAY });
  await pair(old, { now: T0 - 366 * DAY });
  await pair(keep, { now: T0 - 600001 });
  await create(SAVE, { now: T0 });
  await cleanup(env, T0);
  assert.equal((await call('GET', '/save', { token: old })).status, 401);
  assert.equal((await call('GET', '/save', { token: keep })).status, 200);
  assert.deepEqual(['saves', 'devices', 'pairs', 'daily'].map((t) => env.DB.rows(t).length), [2, 2, 0, 1]);
});

test('領取時可自帶金鑰，回應遺失也能用它確認', async () => {
  const { env, call, create, pair } = setup();
  const c = await pair(await create());
  const token = 'A'.repeat(42) + '_';
  const r = await call('POST', '/pair/claim', { body: { code: c, token } });
  assert.deepEqual([r.status, r.json.token], [200, token]);
  assert.equal((await call('GET', '/save', { token })).status, 200);
  assert.ok(!JSON.stringify(env.DB.rows('devices')).includes(token));
});

test('自帶的金鑰格式不對就拒絕，不消耗短碼', async () => {
  const { call, create, pair, claim } = setup();
  const c = await pair(await create());
  for (const token of ['', 'short', 'A'.repeat(42), 'A'.repeat(44), 'A'.repeat(42) + '!', 5, null])
    assert.deepEqual([token, (await call('POST', '/pair/claim', { body: { code: c, token } })).status], [token, 400]);
  assert.equal((await claim(c)).status, 200);
});
