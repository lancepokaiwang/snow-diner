// 連線物件的測試：不開瀏覽器，用假的 fetch 編排回應
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/js/09b-cloud-link.js', import.meta.url), 'utf8');
const box = vm.createContext({ TextEncoder });
vm.runInContext(src + '\n;globalThis.makeCloudLink = makeCloudLink;', box);

const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
function setup(link = null, shared) {
  const st = shared || { link };
  const env = { st, calls: [], plan: [], deferred: [], time: 1e6, snaps: [], errs: [], made: 0 };
  env.link = box.makeCloudLink({
    api: 'http://api',
    load: () => st.link,
    store: (v) => (st.link = v && JSON.parse(JSON.stringify(v))),
    now: () => env.time,
    defer: (f) => env.deferred.push(f),
    newToken: () => 'mine' + ++env.made,
    fetch: async (url, o) => {
      env.calls.push({ url, ...o, sent: st.link && [...(st.link.sent || [])] });
      const r = await env.plan.shift();
      if (!r) throw new Error('沒有安排回應：' + o.method + ' ' + url);
      if (r === 'drop') throw new TypeError('Failed to fetch');
      return { status: r[0], ok: r[0] < 300, json: async () => JSON.parse(JSON.stringify(r[1])) };
    },
  });
  env.flush = () => env.deferred.splice(0).forEach((f) => f());
  env.listen = async (...plan) => {
    env.plan.push(...plan);
    env.link.onSnapshot((q) => env.snaps.push(q), (e) => env.errs.push(e));
    await new Promise((r) => setImmediate(r));
  };
  return env;
}
const L = (rev = 1, sent = []) => ({ token: 'tok', rev, sent });
const save = (t) => ({ v: 1, t });

test('建立後記住金鑰', async () => {
  const e = setup();
  assert.equal(e.link.linked(), false);
  e.plan.push([201, { token: 'tok', rev: 1 }]);
  await e.link.create(save(5));
  same(e.st.link, L());
  assert.equal(e.link.linked(), true);
  same([e.calls[0].method, e.calls[0].url, JSON.parse(e.calls[0].body)], ['POST', 'http://api/save', save(5)]);
});

test('上傳帶金鑰與版本，金鑰不在網址', async () => {
  const e = setup(L());
  e.plan.push([200, { rev: 2 }]);
  await e.link.set(save(5));
  const c = e.calls[0];
  assert.equal(c.headers.Authorization, 'Bearer tok');
  assert.equal(c.headers['If-Match'], '1');
  assert.ok(!c.url.includes('tok'));
  same(c.sent, [[5, 0]]);
  same(e.st.link, L(2));
});

test('回應遺失後重試，不當成衝突', async () => {
  const e = setup(L());
  await e.listen([200, { rev: 1, data: save(1) }]);
  e.plan.push('drop', 'drop', [409, { error: 'conflict', rev: 2, data: save(10) }], [200, { rev: 3 }]);
  await assert.rejects(e.link.set(save(10)), (x) => x.status === 0);
  await assert.rejects(e.link.set(save(20)));
  same(e.st.link.sent, [[10, 0], [20, 0]]);
  await e.link.set(save(30));
  assert.equal(e.calls.at(-1).headers['If-Match'], '2');
  same(e.st.link, L(3));
  e.flush();
  assert.equal(e.snaps.length, 1);
});

test('真正的衝突：失敗，稍後才通知', async () => {
  const e = setup(L());
  await e.listen([200, { rev: 1, data: save(1) }]);
  e.plan.push([409, { error: 'conflict', rev: 4, data: save(99) }]);
  await assert.rejects(e.link.set(save(10)), (x) => x.status === 409);
  assert.equal(e.snaps.length, 1);
  e.flush();
  assert.equal(e.snaps.length, 2);
  const q = e.snaps[1];
  same([q.exists, q.data(), q.metadata], [true, save(99), { fromCache: false, mine: false, rev: 4, sent: [[10, 0]] }]);
  // 還沒處理的版本不可承認，否則下次上傳會蓋掉對方
  assert.equal(e.st.link.rev, 1);
  e.link.accept(4);
  same(e.st.link, L(4));
});

test('重送又遇到 409 就不再重送', async () => {
  const e = setup(L(1, [[10, 0]]));
  e.plan.push([409, { rev: 2, data: save(10) }], [409, { rev: 3, data: save(77) }]);
  await assert.rejects(e.link.set(save(20)), (x) => x.status === 409);
  assert.equal(e.calls.length, 2);
  assert.equal(e.st.link.rev, 2);
});

test('下載時認出自己送過的存檔', async () => {
  const e = setup(L(1, [[10, 0], [20, 0]]));
  await e.listen([200, { rev: 2, data: save(20) }]);
  assert.equal(e.snaps[0].metadata.mine, true);
  const f = setup(L(1, [[10, 0]]));
  await f.listen([200, { rev: 2, data: save(11) }]);
  assert.equal(f.snaps[0].metadata.mine, false);
  same(f.st.link, L(1, [[10, 0]]));
});

test('未確認的紀錄最多 20 筆，保留最新', async () => {
  const e = setup(L());
  for (let t = 1; t <= 25; t++) {
    e.plan.push('drop');
    await assert.rejects(e.link.set(save(t)));
  }
  same(e.st.link.sent, Array.from({ length: 20 }, (_, i) => [i + 6, 0]));
});

test('401 會解除連接並通知', async () => {
  const e = setup(L());
  await e.listen([200, { rev: 1, data: save(1) }]);
  e.plan.push([401, { error: 'unauthorized' }]);
  await assert.rejects(e.link.set(save(5)), (x) => x.status === 401);
  assert.equal(e.st.link, null);
  assert.equal(e.link.linked(), false);
  assert.equal(e.errs.length, 0);
  e.flush();
  assert.equal(e.errs[0].gone, true);
});

test('下載失敗會通知但不解除連接', async () => {
  const e = setup(L());
  await e.listen('drop');
  e.flush();
  assert.ok(e.errs.length === 1 && !e.errs[0].gone);
  assert.equal(e.link.linked(), true);
});

test('兩個分頁各記各的版本', async () => {
  const a = setup(L());
  const b = setup(null, a.st);
  a.plan.push([200, { rev: 2 }]);
  await a.link.set(save(5));
  b.plan.push([409, { rev: 2, data: save(5) }]);
  await assert.rejects(b.link.set(save(6)));
  assert.equal(b.calls[0].headers['If-Match'], '1');
});

test('損壞的連接資料視為未連接', () => {
  for (const bad of [null, [], 'x', { token: 5 }, { token: 'x', rev: 'a' }, { token: '', rev: 1 }]) assert.equal(setup(bad).link.linked(), false);
  assert.equal(setup({ token: 'x', rev: 1, sent: 'bad' }).link.linked(), true);
});

test('下載至少間隔 30 秒，可強制', async () => {
  const e = setup(L());
  const ok = [200, { rev: 1, data: save(1) }];
  await e.listen(ok);
  e.time += 29000;
  await e.link.refresh();
  assert.equal(e.calls.length, 1);
  e.time += 1000;
  e.plan.push(ok, ok);
  await e.link.refresh();
  assert.equal(e.calls.length, 2);
  await e.link.refresh(true);
  assert.equal(e.calls.length, 3);
});

test('內容不超過 60,000 位元組就用 keepalive', async () => {
  const e = setup(L());
  e.plan.push([200, { rev: 2 }], [200, { rev: 3 }], [200, { rev: 4 }]);
  await e.link.set(save(1));
  await e.link.set({ ...save(2), x: '雪'.repeat(20000) });
  await e.link.set(save(3));
  same(e.calls.map((c) => !!c.keepalive), [true, false, true]);
});

test('領取、產生短碼、解除與刪除', async () => {
  const e = setup();
  e.plan.push([404, { error: 'bad_code' }], [200, { token: 'tok', rev: 7, data: save(3) }]);
  await assert.rejects(e.link.claim('x'), (x) => x.status === 404 && x.code === 'bad_code');
  assert.equal(e.st.link, null);
  same(await e.link.claim('abcd-efgh'), save(3));
  same(e.st.link, L(0)); // 領取的存檔還沒處理，版本要等 accept
  e.link.accept(7);
  same(e.st.link, L(7));
  e.plan.push([201, { code: 'ABCDEFGH', expires: 9 }], 'drop', [204], [204]);
  same(await e.link.pair(), { code: 'ABCDEFGH', expires: 9 });
  await assert.rejects(e.link.unlink());
  assert.equal(e.link.linked(), true);
  await e.link.unlink();
  assert.equal(e.st.link, null);
  e.st.link = L();
  const f = setup(L());
  f.plan.push([204]);
  await f.link.remove();
  same([f.calls[0].method, f.calls[0].url, f.st.link], ['DELETE', 'http://api/save', null]);
});

test('下載途中若有上傳，丟掉過時的下載結果', async () => {
  const e = setup(L());
  await e.listen([200, { rev: 1, data: save(1) }]);
  e.plan.push([200, { rev: 1, data: save(1) }]);
  const g = e.link.refresh(true);
  e.plan.push([200, { rev: 2 }]);
  const s = e.link.set(save(5));
  await Promise.all([g, s]);
  assert.equal(e.st.link.rev, 2);
  assert.equal(e.snaps.length, 1);
});

test('記下每次送出的內容指紋', async () => {
  const e = setup(L());
  e.plan.push('drop');
  await assert.rejects(e.link.set(save(5), { sig: 77 }));
  same(e.st.link.sent, [[5, 77]]);
});

test('解除連接後，遲到的上傳結果不影響新的連接', async () => {
  const e = setup(L());
  let late;
  e.plan.push(new Promise((r) => (late = r)), [204], [200, { token: 'new', rev: 3, data: save(1) }]);
  const old = e.link.set(save(5)).catch(() => {});
  await e.link.unlink();
  await e.link.claim('x');
  e.link.accept(3);
  late([200, { rev: 2 }]);
  await old;
  same(e.st.link, { token: 'new', rev: 3, sent: [] });
});

test('別的分頁換了新連接時，舊分頁的 401 不會刪掉它', async () => {
  const e = setup(L());
  e.st.link = { token: 'new', rev: 1, sent: [] };
  e.plan.push([401, {}]);
  await assert.rejects(e.link.set(save(5)));
  same(e.st.link, { token: 'new', rev: 1, sent: [] });
  assert.equal(e.link.linked(), false);
});

const claimed = [200, { rev: 3, data: save(1) }];
const paths = (e) => e.calls.map((c) => c.method + ' ' + c.url.slice(10));

test('領取成功但回應遺失：自動確認並接上', async () => {
  const e = setup();
  e.plan.push('drop', claimed);
  same(await e.link.claim('ABCD'), save(1));
  same(paths(e), ['POST /pair/claim', 'GET /save']);
  same(JSON.parse(e.calls[0].body), { code: 'ABCD', token: 'mine1' });
  assert.equal(e.calls[1].headers.Authorization, 'Bearer mine1');
  same(e.st.link, { token: 'mine1', rev: 0, sent: [] });
});

test('領取沒送達：短碼還能用，不影響本機', async () => {
  const e = setup();
  e.plan.push('drop', [401, {}]);
  await assert.rejects(e.link.claim('ABCD'), (x) => x.status === 0 && !x.gone);
  assert.equal(e.st.link, null);
  e.flush();
  assert.equal(e.errs.length, 0);
  e.plan.push([200, { token: 'mine2', rev: 3, data: save(1) }]);
  await e.link.claim('ABCD');
  assert.equal(e.st.link.token, 'mine2');
});

test('一直斷線：下次先確認上次的結果，不重複領取', async () => {
  const e = setup();
  e.plan.push('drop', 'drop');
  await assert.rejects(e.link.claim('ABCD'), (x) => x.status === 0);
  e.plan.push(claimed);
  same(await e.link.claim('ab-cd'), save(1));
  same(paths(e).slice(2), ['GET /save']);
  assert.equal(e.st.link.token, 'mine1');
});

test('改用別的短碼時，先釋放上次可能領到的裝置', async () => {
  const e = setup();
  e.plan.push('drop', 'drop');
  await assert.rejects(e.link.claim('ABCD'));
  e.plan.push([204], [200, { token: 'mine2', rev: 1, data: save(9) }]);
  same(await e.link.claim('WXYZ'), save(9));
  same(paths(e).slice(2), ['DELETE /device', 'POST /pair/claim']);
  assert.equal(e.calls[2].headers.Authorization, 'Bearer mine1');
});
