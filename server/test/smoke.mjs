// 對實際執行中的伺服器走一遍。用法：node test/smoke.mjs [網址]，結束時會刪除自己建立的存檔
import assert from 'node:assert/strict';
const api = process.argv[2] || 'http://localhost:8787';
const call = async (method, path, { token, rev, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (rev) headers['If-Match'] = String(rev);
  const r = await fetch(api + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: r.status, json: r.status === 204 ? null : await r.json() };
};
const save = (t) => ({ v: 1, t, free: null, run: null, meta: { lv: 1, name: '雪原' } });
const codes = [];
const step = async (...a) => {
  const r = await call(...a);
  codes.push(r.status);
  return r;
};
const { token } = (await step('POST', '/save', { body: save(1) })).json;
try {
  assert.deepEqual((await step('GET', '/save', { token })).json, { rev: 1, data: save(1) });
  await step('PUT', '/save', { token, rev: 1, body: save(2) });
  assert.equal((await step('PUT', '/save', { token, rev: 1, body: save(3) })).json.data.t, 2);
  const { code } = (await step('POST', '/pair', { token })).json;
  assert.equal((await step('POST', '/pair/claim', { body: { code } })).json.data.t, 2);
} finally {
  await step('DELETE', '/save', { token });
}
await step('GET', '/save', { token });
console.log(codes.join(' '));
assert.deepEqual(codes, [201, 200, 200, 409, 201, 200, 204, 401]);
console.log('通過');
