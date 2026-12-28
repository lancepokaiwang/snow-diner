// 卡片、目標與成就的規則測試：不開瀏覽器，把規則檔載入同一個作用域執行
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../src/js/', import.meta.url);
const file = (n) => readFileSync(new URL(n, dir), 'utf8');
const all = readdirSync(dir).sort().map(file).join('\n');
// 只取出一個最外層的宣告，讓抽卡用的是正式程式，不必載入整個 3D 場景
const pick = (n, re) => {
  const m = re.exec(file(n));
  assert.ok(m, `${n} 找不到 ${re}`);
  return m[0];
};

const STUB = `
var V = (x, y, z) => ({ x, y, z }), pilePos = V(0, 0, 0), onTitle = false, order = null, workers = [];
var sfx = () => {}, touch = () => {}, toast = () => {}, disk = {}, read = (k) => disk[k];
var matchMedia = () => ({ matches: false }), location = { hostname: 'test' }, setTimeout = () => {};
var localStorage = { getItem: () => null, setItem() {} };
var node = { classList: { add() {}, remove() {} } }, $ = () => node, document = { createElement: () => ({}) };
`;
function game() {
  const box = vm.createContext({});
  vm.runInContext(
    [
      STUB,
      ...['01-settings.js', '02-i18n.js', '05-rules.js'].map(file),
      // 後半段是讀檔與建立場景物件，這裡用不到
      pick('06-achievements.js', /^[\s\S]*?^const saveMeta = [\s\S]*?^\};/m),
      pick('11-run-flow.js', /^const used2 = .*$/m),
      pick('11-run-flow.js', /^const UPODDS = .*$/m),
      pick('11-run-flow.js', /^function roll\(\) \{[\s\S]*?^\}/m),
      file('11b-tomorrow.js'),
      'S = freshRun(); popping = true;',
    ].join('\n;'),
    box,
  );
  // 結果轉成一般物件，才能和這邊的值比較
  return (code) => {
    const v = vm.runInContext(code, box);
    return v === undefined ? v : JSON.parse(JSON.stringify(v));
  };
}
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m || ''} 得到 ${a}，應為 ${b}`);
const hold = (g, rar) =>
  g(`S.run.cards = ${JSON.stringify(Object.keys(rar))}; S.run.rar = ${JSON.stringify(rar)}; recalc(); 1`);

/* ---------- 資料 ---------- */
test('卡片共 120 張，編號與名稱都不重複', () => {
  const c = game()('CARDS.map((c) => [c.id, c.n])');
  assert.equal(c.length, 120);
  assert.equal(new Set(c.map((q) => q[0])).size, 120);
  assert.equal(new Set(c.map((q) => q[1])).size, 120);
});

test('每張卡的說明空格數等於數值列數，每列都有四個稀有度', () => {
  for (const c of game()('CARDS')) {
    assert.equal(c.d.split('{}').length - 1, c.v.length, c.id);
    for (const row of c.v) {
      assert.equal(row.length, 4, c.id);
      assert.ok(row.every(Number.isFinite), c.id);
    }
  }
});

test('稀有度越高越強：同一列數值只會往同一個方向變', () => {
  for (const c of game()('CARDS'))
    for (const r of c.v) {
      const up = r.every((x, i) => !i || x >= r[i - 1]),
        down = r.every((x, i) => !i || x <= r[i - 1]);
      assert.ok((up || down) && r[0] !== r[3], `${c.id} ${r}`);
    }
});

test('卡片用到的效果與條件都存在，數值索引沒有超出範圍', () => {
  const g = game(),
    ok = new Set([...g('MK'), ...[...all.matchAll(/flat\('(\w+)'\)/g)].map((m) => m[1])]),
    cond = new Set(g('Object.keys(COND)'));
  for (const c of g('CARDS'))
    for (const [st, co, x] of c.m || []) {
      assert.ok(ok.has(st), `${c.id} 的效果 ${st} 沒有人使用`);
      assert.ok(!co || cond.has(co), `${c.id} 的條件 ${co} 不存在`);
      assert.ok(typeof x === 'number' || c.v[+x], `${c.id} 的索引 ${x}`);
    }
});

test('觸發型卡片的時機都有程式會呼叫', () => {
  const fired = new Set([...all.matchAll(/payout\('(\w+)'/g)].map((m) => m[1]));
  for (const c of game()('CARDS.filter((c) => c.t)')) assert.ok(fired.has(c.t), `${c.id} ${c.t}`);
});

test('沒有通用效果的卡片，都有專屬程式讀取它', () => {
  for (const c of game()('CARDS.filter((c) => !c.m && !c.t)'))
    assert.match(all, new RegExp(`(has|cardV)\\('${c.id}'`), c.id);
});

test('卡片與成就切到英文後沒有殘留中文', () => {
  const left = game()(`CFG.lang = 'en';
    [...CARDS.flatMap((c) => [c.n, ...[0, 1, 2, 3].map((q) => cardDesc(c, q))]),
     ...ACH.flatMap((a) => [a.n, a.d]), ...SKINS.flatMap((k) => [k.n, k.d])].filter((t) => han.test(tr(t)))`);
  assert.deepEqual(left, []);
});

test('卡片名稱與數值翻成英文後數字不變', () => {
  const bad = game()(`CFG.lang = 'en';
    CARDS.filter((c) => c.v.some((r) => !tr(cardDesc(c, 2)).replace(/,/g, '').includes(String(r[2])))).map((c) => c.id)`);
  assert.deepEqual(bad, []);
});

/* ---------- 卡片效果 ---------- */
test('同一種效果的百分比先相加再計算', () => {
  const g = game();
  hold(g, { x01: 0, x87: 0 });
  near(g('MX.price'), 1.4);
});

test('單日與雙日特賣同時持有時，單雙日各自生效並扣掉另一張', () => {
  const g = game();
  hold(g, { x26: 0, x27: 0 });
  for (const d of [1, 2]) near(g(`S.run.day = ${d}; recalc(); MX.price`), 1.26, `第 ${d} 天`);
});

test('倍率最低到 0.2，不會變成零或負數', () => {
  const g = game();
  near(g(`CARD.x01.m = [['price', '', -500]]; S.run.cards = ['x01']; recalc(); MX.price`), 0.2);
});

test('早鳥與衝刺只在各自的時段加價，其餘時間打 9 折', () => {
  const g = game();
  hold(g, { early: 1, last: 1 });
  assert.deepEqual(g('[90, 61, 60, 20, 19, 1].map((t) => ((S.run.t = t), unit(false)))'), [19, 19, 9, 9, 21, 21]);
});

test('一人廚房售價加倍，湯與魚排都算', () => {
  const g = game();
  assert.deepEqual(g('[unit(false), unit(true)]'), [10, 30]);
  hold(g, { solo: 3 });
  assert.deepEqual(g('[unit(false), unit(true)]'), [20, 60]);
});

test('卡片升級：每級加強兩成，越低越好的數值則下降', () => {
  const g = game();
  hold(g, { x01: 3, solo: 3, wage: 1 });
  const at = (id) => g(`[1, 2, 5].map((L) => ((S.run.clv = { ${id}: L }), cardV('${id}')))`);
  assert.deepEqual(at('x01'), [32, 38, 58]);
  assert.deepEqual(at('solo'), [2, 2.2, 2.8]);
  assert.deepEqual(at('wage'), [15, 13.1, 7.2]);
});

test('有上限的卡片升滿也不會超過上限', () => {
  const g = game();
  assert.deepEqual(
    g(`[['full', 0, 25], ['thrift', 0, 75], ['dice', 0, 40], ['luck', 1, 90]]
      .filter(([id, i, max]) => cval(CARD[id], i, 3, 5) > max).map((q) => q[0])`),
    [],
  );
  assert.deepEqual(
    g(`CARDS.filter((c) => (c.m || []).some(([st, , x]) => NEG.has(st) && typeof x === 'string' && cval(c, +x, 3, 5) > 75)).map((c) => c.id)`),
    [],
  );
});

test('觸發型卡片依次數給錢並計入當日營收；標題畫面不給', () => {
  const g = game();
  hold(g, { x33: 0 });
  const want = g(`Math.round(cardV('x33') * 3 * unit(false))`);
  assert.ok(want > 0);
  assert.deepEqual(g(`payout('sold', 3); [S.cash, S.run.earned]`), [want, want]);
  assert.deepEqual(g(`payout('cut'); [S.cash, S.run.earned]`), [want, want], '別種時機不該觸發');
  assert.deepEqual(g(`onTitle = true; payout('sold', 3); [S.cash, S.run.earned]`), [want, want]);
});

/* ---------- 相剋相配與抽卡 ---------- */
test('相剋與相配提示', () => {
  const g = game();
  hold(g, { early: 1, x17: 1 });
  assert.deepEqual(g('relation(CARD.last)'), ['good', '✨ ', 'early']);
  assert.deepEqual(g('relation(CARD.x18)'), ['bad', '⚠️ ', 'x17']);
  assert.equal(g('relation(CARD.combo)'), null);
});

test('沒有烤台時魚排類不進卡池，有烤台就會', () => {
  const g = game();
  assert.equal(g('dead(CARD.chef)'), true);
  assert.equal(g('S.own.grill = true; dead(CARD.chef)'), false);
});

test('抽卡：三張不重複、只出已解鎖的卡、由低到高排', () => {
  const g = game();
  const bad = g(`const out = []; META.lv = 2;
    for (let i = 0; i < 300; i++) {
      roll(); const o = S.run.offer;
      if (o.length !== 3 || new Set(o.map((c) => c.id)).size !== 3 || o.some((c) => CARD[c.id].lv >= 2)
        || o.some((c, i) => i && c.r < o[i - 1].r)) out.push(o);
    } out`);
  assert.deepEqual(bad, []);
});

test('抽卡：一人廚房之後不會再出現助手類', () => {
  const seen = game()(`META.lv = 7; S.own.helper = S.own.grill = true; workers = [{ id: 'helper' }];
    S.run.cards = ['solo']; const n = new Set();
    for (let i = 0; i < 600; i++) { roll(); S.run.offer.forEach((o) => n.add(o.id)); }
    [n.size, [...n].filter((id) => tagsOf(CARD[id]).has('staffish') || tagsOf(CARD[id]).has('team'))]`);
  assert.ok(seen[0] > 60, `只抽到 ${seen[0]} 種`);
  assert.deepEqual(seen[1], []);
});

test('抽卡：已有的卡只以更高稀有度出現，地下錢莊不重複', () => {
  // 縮到只剩四張，每種可能都抽得到
  const seen = game()(`CARDS.splice(0, CARDS.length, ...['x01', 'loan', 'combo', 'x02'].map((id) => CARD[id]));
    S.run.cards = ['x01', 'loan', 'combo']; S.run.rar = { x01: 1, loan: 0, combo: 3 };
    const out = new Set(); for (let i = 0; i < 2000; i++) { roll(); const o = S.run.offer; o.forEach((c) => out.add(c.id + c.r));
      if (new Set(o.map((c) => c.id)).size < o.length) out.add('同一張重複'); }
    [...out].sort()`);
  assert.deepEqual(seen, ['x012', 'x013', 'x020', 'x021', 'x022', 'x023']);
});

// 回傳 [有升級卡的比例, 一次出現兩張以上升級卡的次數, 張數不對或重複的次數]
const upgrades = (g, lv, own, rar) =>
  g(`META.lv = ${lv}; (() => { const N = 4000; let hit = 0, multi = 0, bad = 0;
    for (let i = 0; i < N; i++) {
      S.run.cards = CARDS.filter((c) => c.lv < META.lv && c.id !== 'loan' && !dead(c)).map((c) => [Math.random(), c.id])
        .sort((a, b) => a[0] - b[0]).slice(0, ${own}).map((c) => c[1]);
      S.run.rar = Object.fromEntries(S.run.cards.map((id) => [id, ${rar}])); roll();
      const o = S.run.offer, n = o.filter((c) => S.run.cards.includes(c.id)).length;
      hit += n > 0; multi += n > 1; bad += o.length !== 3 || new Set(o.map((c) => c.id)).size !== 3;
    } return [hit / N, multi, bad]; })()`);

test('抽卡：約四次有一次出現已有卡片的升級版，每次最多一張', () => {
  for (const lv of [1, 7]) {
    const [rate, multi, bad] = upgrades(game(), lv, 6, 0);
    assert.ok(rate > 0.19 && rate < 0.29, `難度 ${lv} 比例 ${rate}`);
    assert.deepEqual([multi, bad], [0, 0]);
  }
});

test('抽卡：已有的卡都是傳說時，不會出現升級版', () => {
  assert.deepEqual(upgrades(game(), 7, 6, 3), [0, 0, 0]);
});

test('稀有度機率每一列加起來是 100，加碼越多傳說越多', () => {
  const o = game()('ODDS');
  for (const r of o) assert.equal(r.reduce((a, b) => a + b), 100);
  assert.ok(o.every((r, i) => !i || r[3] > o[i - 1][3]));
});

/* ---------- 每日目標 ---------- */
test('難度 1 的七天目標', () => {
  assert.deepEqual(game()('[1, 2, 3, 4, 5, 6, 7].map((d) => goal(d))'), [550, 1300, 2600, 5000, 10500, 19000, 8000]);
});

test('難度、地下錢莊、老闆娘與卡片都會提高目標', () => {
  const g = game();
  assert.deepEqual(g('S.run.lv = 6; [goal(1), goal(4)]'), [690, 10000], '難度倍率到第 4 天才全額生效');
  assert.equal(g('S.run.lv = 1; S.run.kit = "boss"; goal(4)'), 5500);
  g('S.run.kit = "std"');
  hold(g, { loan: 0 });
  assert.equal(g('goal(4)'), 5750);
  hold(g, { x87: 0 });
  assert.equal(g('goal(4)'), 5400);
});

test('無盡營業的目標不超過上限，上限隨最佳單日營收提高', () => {
  const g = game();
  assert.equal(g('goal(8)'), 48000);
  assert.equal(g('goal(27)'), 200000);
  assert.equal(g('S.run.bestDay = 1e6; goal(27)'), 600000);
});

/* ---------- 成就 ---------- */
test('成就編號不重複，每個統計都有程式會記錄', () => {
  const a = game()('ACH');
  assert.equal(a.length, 47);
  assert.equal(new Set(a.map((q) => q.id)).size, 47);
  const kept = new Set([...all.matchAll(/\b(?:bump|hi)\('(\w+)'/g)].map((m) => m[1]));
  for (const q of a) {
    assert.ok(kept.has(q.k), `${q.id} 的統計 ${q.k} 沒有人記錄`);
    assert.ok(q.g > 0, q.id);
  }
});

test('每個成就都是差一點不給、剛好達到就給，而且只給一次', () => {
  for (const a of game()('ACH')) {
    const g = game(),
      got = () => g(`!!META.ach?.['${a.id}']`);
    g(`hi('${a.k}', ${a.g - 0.5})`);
    assert.equal(got(), false, a.id);
    g(`hi('${a.k}', ${a.g})`);
    assert.equal(got(), true, a.id);
    const pops = `popQ.filter((q) => q[2] === ACH.find((x) => x.id === '${a.id}').n && q[1] === '成就達成！').length`;
    g(`bump('${a.k}')`);
    assert.equal(g(pops), 1, a.id);
  }
});

test('累計類相加、最高紀錄類只取最大值', () => {
  const g = game();
  assert.equal(g(`bump('sold', 3); bump('sold'); META.st.sold`), 4);
  assert.equal(g(`hi('carry', 20); hi('carry', 12); META.st.carry`), 20);
});

test('標題畫面的示範不計入成就，切換語言例外', () => {
  const g = game();
  assert.deepEqual(g(`onTitle = true; bump('sold', 5000); META.st || {}`), {});
  assert.equal(g(`bump('lang', 1, true); META.st.lang`), 1);
});

test('服裝依成就解鎖：數量型看總數，指定型看那一個成就', () => {
  const g = game();
  assert.equal(g('ACH.filter((a) => SKINS.some((k) => k.a === a.id)).length'), g('SKINS.filter((k) => k.a).length'));
  const bad = g(`SKINS.filter((k) => {
    const ids = ACH.map((a) => a.id), set = (l) => (META.ach = Object.fromEntries(l.map((i) => [i, 1])));
    if (k.a) { set(ids.filter((i) => i !== k.a)); if (skinOK(k)) return true; set([k.a]); return !skinOK(k); }
    if (k.q) { set(ids.slice(0, k.q - 1)); if (skinOK(k)) return true; }
    set(ids.slice(0, k.q)); return !skinOK(k);
  }).map((k) => k.id)`);
  assert.deepEqual(bad, []);
});

test('舊存檔補發應得的成就，不跳通知，再跑一次不重複', () => {
  const g = game();
  g(`META = { lv: 4, best: 0, col: { x01: 3, x02: 1 } }; disk[KEY] = { served: 1200, own: { pond: true }, dv: { bag: 5 } }; backfill()`);
  const ids = g('Object.keys(META.ach).sort()');
  assert.deepEqual(ids, ['day3', 'dev5', 'first', 'king1', 'leg1', 'lv3', 'pond', 'sold1k', 'win1']);
  assert.deepEqual(g('[META.st.lvw, META.st.leg, META.st.cards]'), [3, 1, 2]);
  assert.deepEqual(g('popQ'), []);
  assert.deepEqual(g('backfill(); Object.keys(META.ach).sort()'), ids);
});

/* ---------- 明天二選一 ---------- */
test('二選一：難度 1 最多選兩次平穩，之後兩個選項都有事件', () => {
  const g = game();
  assert.deepEqual(g('makeRoad(2)[0]'), { ev: [], rw: '' });
  assert.equal(g('makeRoad(2)[1].ev.length'), 1);
  assert.ok(g("['card','rare'].includes(makeRoad(2)[1].rw)"));
  assert.ok(g('S.run.calm = 2; makeRoad(4).every((o) => o.ev.length === 1 && o.rw)'));
});

test('二選一：難度 2～4 各一種、難度 5 以上各兩種，事件不重複，兩種獎勵各一次', () => {
  for (const [lv, n] of [
    [2, 1],
    [4, 1],
    [5, 2],
    [6, 2],
  ]) {
    const bad = game()(`S.run.lv = ${lv}; S.own.grill = S.own.helper = S.own.waiter = true; const bad = [];
      for (let i = 0; i < 500; i++) { if (i % 3) S.run.bag = []; const r = makeRoad(3), e = r.flatMap((o) => o.ev);
        if (r.some((o) => o.ev.length !== ${n}) || new Set(e).size !== e.length
          || r.map((o) => o.rw).sort().join() !== 'card,rare'
          || r.some((o) => EVBAN.some((b) => b.every((k) => o.ev.includes(k))))) bad.push(r); } bad`);
    assert.deepEqual(bad, [], `難度 ${lv}`);
  }
});

test('事件條件：沒有烤台不出現換口味；助手不足兩位或有一人廚房不出現停電', () => {
  const kinds = (own, cards = []) =>
    game()(`Object.assign(S.own, ${JSON.stringify(own)}); S.run.cards = ${JSON.stringify(cards)};
    const s = new Set(); for (let i = 0; i < 400; i++) { S.run.bag = []; drawEvents(1).forEach((k) => s.add(k)); } [...s].sort()`);
  const base = ['fox', 'haul', 'jam', 'rush', 'seal', 'storm'];
  assert.deepEqual(kinds({}), base);
  assert.deepEqual(kinds({ helper: true }), base);
  assert.deepEqual(kinds({ helper: true, waiter: true }, ['solo']), base);
  assert.deepEqual(kinds({ grill: true, helper: true, waiter: true }), [...base, 'dark', 'taste'].sort());
});

test('難度 1 一輪五天的事件不重複', () => {
  assert.deepEqual(
    game()(`const bad = []; for (let i = 0; i < 300; i++) { S = freshRun(); S.run.calm = 2; const e = [];
    for (let d = 2; d <= 6; d++) { planDay(d); takeRoad(i % 2); e.push(...S.run.next); }
    if (new Set(e).size !== 5) bad.push(e); } bad`),
    [],
  );
});

test('選定明天：寫入事件與獎勵，選平穩會計次', () => {
  const g = game();
  const [o, next, rw, road, calm] = g(
    'planDay(2); const o = S.run.road[1]; takeRoad(1); [o, S.run.next, S.run.nextRw, S.run.road, S.run.calm]',
  );
  assert.deepEqual([next, rw, road, calm], [o.ev, o.rw, [], 0]);
  assert.deepEqual(g('planDay(3); takeRoad(0); [S.run.next, S.run.nextRw, S.run.calm]'), [[], '', 1]);
});

test('魚王日沒有二選一', () => {
  assert.deepEqual(game()('planDay(7); [S.run.next, S.run.road]'), [['boss'], []]);
});

test('獎勵：達標才發，加碼失敗一起失去', () => {
  const r = (rw, picks) =>
    game()(`Object.assign(S.run, { rw: '${rw}', picks: ${picks}, od: 0 }); grantReward(); [S.run.picks, S.run.od, S.run.rw]`);
  assert.deepEqual(r('card', 1), [2, 0, '']);
  assert.deepEqual(r('rare', 1), [1, 1, '']);
  assert.deepEqual(r('card', 0), [0, 0, '']);
});

test('舊存檔袋子裡的 none 會被略過', () => {
  assert.equal(game()("S.run.bag = ['none']; drawEvents(1).includes('none')"), false);
});

/* ---------- 新事件 ---------- */
const evDay = (g, k, t = 80) => g(`S.run.ev = ['${k}']; S.run.t = ${t}; S.own.grill = true; recalc(); 1`);
test('大豐收售價 7 折、停電售價 +30%', () => {
  const g = game();
  evDay(g, 'haul');
  assert.deepEqual(g('[unit(false), unit(true)]'), [7, 21]);
  evDay(g, 'dark');
  assert.deepEqual(g('[unit(false), unit(true)]'), [13, 39]);
});

test('換口味：每 15 秒交換，先湯後魚排', () => {
  const g = game();
  evDay(g, 'taste', 80);
  assert.deepEqual(g('[unit(false), unit(true)]'), [16, 18]);
  evDay(g, 'taste', 70);
  assert.deepEqual(g('[unit(false), unit(true)]'), [6, 48]);
});

test('換口味當天拆掉烤台，湯維持原價', () => {
  const g = game();
  evDay(g, 'taste', 70);
  assert.equal(g('S.own.grill = false; unit(false)'), 10);
});

test('每種事件的名稱與說明都有英文', () => {
  const left = game()("CFG.lang = 'en'; Object.values(EV).flatMap((e) => [tr(e[1]), tr(e[2])]).filter((t) => /[\\u3400-\\u9fff]/.test(t))");
  assert.deepEqual(left, []);
});

test('選了一人廚房後，已排好的停電會換成別的事件', () => {
  const [a, b, bag] = game()(`S.own.helper = S.own.waiter = true; S.run.calm = 2;
    S.run.road = [{ ev: ['dark'], rw: 'card' }, { ev: ['fox'], rw: 'rare' }]; S.run.bag = ['seal'];
    S.run.cards = ['solo']; fixRoad(); [S.run.road[0], S.run.road[1], S.run.bag]`);
  assert.deepEqual(a, { ev: ['seal'], rw: 'card' });
  assert.deepEqual(b, { ev: ['fox'], rw: 'rare' });
  assert.ok(bag.includes('dark'));
});

test('花錢消災：沒有事件也沒有獎勵，事件放回袋子，不算平穩次數', () => {
  assert.deepEqual(
    game()(`S.run.road = [{ ev: ['fox'], rw: 'card' }, { ev: ['jam'], rw: 'rare' }]; S.run.bag = []; cancelRoad();
      [S.run.next, S.run.nextRw, S.run.road, S.run.calm, S.run.bag.sort()]`),
    [[], '', [], 0, ['fox', 'jam']],
  );
});

test('難度 5 以上，明天的選項不會出現今天剛遇過的事件', () => {
  for (const own of [{}, { grill: true, helper: true, waiter: true }])
    assert.equal(
      game()(`let bad = 0; for (let i = 0; i < 300; i++) { S = freshRun(5); Object.assign(S.own, ${JSON.stringify(own)});
        for (let d = 2; d <= 6; d++) { planDay(d); if (S.run.road.some((o) => o.ev.some((k) => S.run.ev.includes(k)))) bad++;
          takeRoad(i % 2); S.run.ev = S.run.next; } } bad`),
      0,
    );
});
