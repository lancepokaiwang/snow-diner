# 耐玩性第一階段：明天二選一＋四種新事件 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 打烊後玩家從兩種明天中選一種，並加入雪狐、大豐收、換口味、停電四種事件，讓每一輪不同。

**Architecture:** 抽事件、產生選項、發獎勵是純規則，放進新檔 `11b-tomorrow.js`，可整檔載入規則測試。售價與出現條件放 `05-rules.js`；雪狐的移動放新檔 `13b-fox.js`，由 `events(dt)` 呼叫。打烊流程沿用現有的 `dialog()`。

**Tech Stack:** 原生 JavaScript（共用同一作用域、依檔名排序串接）、Three.js r160、node:test、Playwright。

**Spec:** `docs/superpowers/specs/2026-12-27-replayability-design.md` 第 3、5、8、9 節

## Global Constraints

- 只改 `src/`，`dist/` 由 `npm run build` 產生。不能用 `import`／`export`，全域名稱不能重複。
- 最外層立即執行的程式，不能使用後面檔案才宣告的 `const`／`let`。
- 存檔欄位只增不改，新欄位要有預設值並經過 `vet()`。不新增 `META` 欄位。
- 事件 `id` 固定為 `fox`、`haul`、`taste`、`dark`。
- 所有顯示文字都要在 `LANG.en` 補翻譯，會變動的部分寫 `{}`。
- 遊戲邏輯只放 `update(dt)` 呼叫鏈，畫面只放 `draw()` 呼叫鏈。
- 維持單指操作。改介面後看 390×844、1280×640、1920×1080。
- 瀏覽器測試一次一支、低優先權。整套測試與平衡模擬要先得到使用者同意。
- 提交用 `TZ=UTC`。不推送。

## Review Focus

1. 在二選一畫面重新整理：選項與獎勵不變，不能靠重新整理換選項（任務 3）。
2. 更新前留下的進行中存檔，停在打烊畫面、只有舊的 `next`：照原預報開店，不當機（任務 1、3）。
3. 選了「換口味」後把烤台拆掉：湯維持原價，不會半天都打 6 折（任務 2）。
4. 快速連點兩次選項：只前進一天（任務 3）。
5. 大豐收最後 6 秒事件結束、背包上限變回原值：手上的東西不消失，可正常放下（任務 2）。

---

### Task 1: 二選一的規則

**Files:**
- Create: `src/js/11b-tomorrow.js`
- Modify: `src/js/05-rules.js`（`EV`、`freshRun`）、`src/js/11-run-flow.js`（移除 `rollEvent`）、`src/js/09-save-sync.js`（`vet`）
- Test: `tests/rules.test.mjs`（`game()` 載入新檔）

**Interfaces:**
- Produces:
  - `EVOK: { [id]: () => boolean }`，沒列出的視為可出現。`taste` 要有烤台；`dark` 要有 2 位以上助手且沒有 `solo`。
  - `EVBAN = [['storm','dark'],['rush','taste']]`
  - `drawEvents(n: number, skip: string[] = []): string[]`
  - `makeRoad(day: number): {ev: string[], rw: ''|'card'|'rare'}[]`，魚王日回傳 `[]`
  - `planDay(day: number): void`，魚王日設 `R.next=['boss']`、`R.road=[]`；其他日子設 `R.next=[]`、`R.road=makeRoad(day)`
  - `takeRoad(i: number): void`，寫入 `R.next`、`R.nextRw`，清空 `R.road`
  - `grantReward(): void`，讀 `R.rw`，調整 `R.picks`、`R.od`
- `S.run` 新欄位與預設值：`road:[]`、`rw:''`、`nextRw:''`、`calm:0`

規則：

- 袋子放 8 種事件，從尾端找第一個符合條件、不在 `skip`、也不與已抽中的衝突的；找不到就重新洗滿再找一次。舊存檔袋中的 `none` 直接丟掉。
- `takeRoad` 把沒選中的事件放回袋子最前面，也就是最晚才會再抽到。
- `grantReward` 只在 `R.picks > 0` 時生效：`card` 讓 `picks` +1，`rare` 讓 `od` +1；發完清空 `R.rw`。

- [ ] **Step 1: 寫失敗的測試**

```js
test('二選一：難度 1 最多選兩次平穩，之後兩個選項都有事件', () => {
  const g = game();
  assert.deepEqual(g('makeRoad(2)[0]'), { ev: [], rw: '' });
  assert.equal(g('makeRoad(2)[1].ev.length'), 1);
  assert.ok(g("['card','rare'].includes(makeRoad(2)[1].rw)"));
  assert.ok(g('S.run.calm = 2; makeRoad(4).every((o) => o.ev.length === 1 && o.rw)'));
});
test('二選一：難度 2～4 各一種、難度 5 各兩種，事件不重複，兩種獎勵各一次', () => {
  for (const [lv, n] of [[2, 1], [4, 1], [5, 2], [6, 2]]) {
    const bad = game()(`S.run.lv = ${lv}; S.own.grill = S.own.helper = S.own.waiter = true; const bad = [];
      for (let i = 0; i < 500; i++) { S.run.bag = []; const r = makeRoad(3), e = r.flatMap((o) => o.ev);
        if (r.some((o) => o.ev.length !== ${n}) || new Set(e).size !== e.length
          || r.map((o) => o.rw).sort().join() !== 'card,rare'
          || r.some((o) => EVBAN.some((b) => b.every((k) => o.ev.includes(k))))) bad.push(r); } bad`);
    assert.deepEqual(bad, []);
  }
});
test('事件條件：沒有烤台不出現換口味；助手不足兩位或有一人廚房不出現停電', () => {
  const kinds = (own, cards = []) => game()(`Object.assign(S.own, ${JSON.stringify(own)}); S.run.cards = ${JSON.stringify(cards)};
    const s = new Set(); for (let i = 0; i < 400; i++) { S.run.bag = []; drawEvents(1).forEach((k) => s.add(k)); } [...s].sort()`);
  const base = ['fox', 'haul', 'jam', 'rush', 'seal', 'storm'];
  assert.deepEqual(kinds({}), base);
  assert.deepEqual(kinds({ helper: true }), base);
  assert.deepEqual(kinds({ helper: true, waiter: true }, ['solo']), base);
  assert.deepEqual(kinds({ grill: true, helper: true, waiter: true }), [...base, 'dark', 'taste'].sort());
});
test('難度 1 一輪五天的事件不重複', () => {
  assert.deepEqual(game()(`const bad = []; for (let i = 0; i < 300; i++) { S = freshRun(); S.run.calm = 2; const e = [];
    for (let d = 2; d <= 6; d++) { planDay(d); takeRoad(i % 2); e.push(...S.run.next); }
    if (new Set(e).size !== 5) bad.push(e); } bad`), []);
});
test('魚王日沒有二選一', () => {
  assert.deepEqual(game()('planDay(7); [S.run.next, S.run.road]'), [['boss'], []]);
});
test('獎勵：達標才發，加碼失敗一起失去', () => {
  const r = (rw, picks) => game()(`Object.assign(S.run, { rw: '${rw}', picks: ${picks}, od: 0 }); grantReward(); [S.run.picks, S.run.od, S.run.rw]`);
  assert.deepEqual(r('card', 1), [2, 0, '']);
  assert.deepEqual(r('rare', 1), [1, 1, '']);
  assert.deepEqual(r('card', 0), [0, 0, '']);
});
test('舊存檔袋子裡的 none 會被略過', () => {
  assert.equal(game()("S.run.bag = ['none']; drawEvents(1).includes('none')"), false);
});
```

`vet()` 不在現有測試的載入範圍，在 `tests/test_save_size.py` 加檢查：把 `road` 設成 `[{ev:['fox','bad'],rw:'x'}]`、`calm` 設成 `'2'`，過濾後應為 `[{ev:['fox'],rw:''}]` 與 `0`；四個欄位都刪掉後 `vet()` 仍回傳有效存檔，且補上預設值。

- [ ] **Step 2: 執行，確認失敗** — `npm run test:unit`，應出現 `makeRoad is not defined`
- [ ] **Step 3: 實作上列介面。** `EV` 新增四筆，文字如下：

```js
fox: ['🦊', '雪狐偷湯', '雪狐會叼走鍋邊的湯，囤越多偷越多，靠近就能趕走'],
haul: ['🐟', '大豐收', '魚肉 3 倍、搬運量 1.5 倍，但售價 7 折'],
taste: ['😋', '換口味', '客人每 15 秒輪流想吃湯或魚排，想吃的售價 +60%，另一種 −40%'],
dark: ['🔌', '停電', '助手停工，但你的移動速度 +30%、售價 +30%'],
```

- [ ] **Step 4: 執行 `npm run test:unit`，全部通過；`npm run build` 後單獨執行 `python tests/run_all.py save_size`**
- [ ] **Step 5: 提交**「新增明天二選一的規則」

任務 1 完成時，打烊流程仍呼叫舊名稱，所以同一次提交要把 `endDay()` 和「無盡營業」按鈕中的 `rollEvent()` 換成 `planDay()`；`showCards()` 在 `R.road` 有內容時暫時自動 `takeRoad(1)`，由任務 3 換成正式畫面。

### Task 2: 四種事件的效果

**Files:**
- Create: `src/js/13b-fox.js`
- Modify: `src/js/05-rules.js`（`unit`）、`src/js/13-game-loop.js`、`src/js/04-world.js`（雪狐模型）、`src/js/11-run-flow.js`（`startDay`、`inTrouble`、`emergency`、`dayIntro`）、`src/js/14-hud.js`
- Test: `tests/rules.test.mjs`；Create: `tests/test_new_events.py`

**Interfaces:**
- Consumes: 任務 1 的 `EV`
- Produces: `haulDay()`、`darkDay()`、`tasteOn(): boolean`；`tasteBig(): boolean`，為真代表想吃魚排；`pileMax(): number`；`foxStep(dt)`；`fox: {g,on,flee,t,eat}`

數值：

| 事件 | 實作 |
|---|---|
| `haul` | 每刀魚肉 3 倍；`pileMax()` 由 80 變 200；`cap()` 與 `loadOf()` 結果 ×1.5；`unit` ×0.7 |
| `taste` | `Math.floor((dayLen() - R.t) / 15) % 2`，先湯後魚排；`unit` ×1.6 或 ×0.6；沒有烤台時不生效 |
| `dark` | 助手停在原地，也不自動應變、不囤貨；移動 ×1.3、`unit` ×1.3；當天不收 `wage` 薪水、不算罷工 |
| `fox` | 湯 10 碗以上才出現；走到 `V(4.6,0,-1.6)` 停 3 秒，叼走 `min(40, ceil(S.out*0.25))`；玩家 1.5 內趕走 +$40；之後 6～10 秒再來；訓練滿級 2 秒後自動趕走 |

- [ ] **Step 1: 寫失敗的規則測試**

```js
const evDay = (g, k, t = 80) => g(`S.run.ev = ['${k}']; S.run.t = ${t}; S.own.grill = true; recalc(); 1`);
test('大豐收 7 折、停電 +30%', () => {
  const g = game();
  evDay(g, 'haul'); assert.deepEqual(g('[unit(false), unit(true)]'), [7, 21]);
  evDay(g, 'dark'); assert.deepEqual(g('[unit(false), unit(true)]'), [13, 39]);
});
test('換口味：每 15 秒交換，先湯後魚排', () => {
  const g = game();
  evDay(g, 'taste', 80); assert.deepEqual(g('[unit(false), unit(true)]'), [16, 18]);
  evDay(g, 'taste', 70); assert.deepEqual(g('[unit(false), unit(true)]'), [6, 48]);
});
test('換口味當天拆掉烤台，湯維持原價', () => {
  const g = game();
  evDay(g, 'taste', 70);
  assert.equal(g('S.own.grill = false; unit(false)'), 10);
});
```

- [ ] **Step 2: 執行，確認失敗；實作售價；再執行到通過**
- [ ] **Step 3: 寫瀏覽器測試 `tests/test_new_events.py`**，用 `_env.py` 的 `check()`，以 `update(1/30)` 推進，檢查：
  - 停電 5 秒，助手位置與手上數量不變；當天開店 `S.money` 沒有扣薪水。
  - 雪狐：`S.out=40` 時停 3 秒後變 30；`S.out=400` 時只少 40；玩家靠近則不減少且 `S.money` +40；按緊急處理後 `fox.flee` 為真。
  - 大豐收：`cap()` 是平日 1.5 倍並取整；把背包裝滿後讓 `R.t=5`，`S.carry.n` 不變，走到上菜區能放下。
  - 四種事件各自呼叫 `hud()`、`openFx()`、`hint()`，沒有 JavaScript 錯誤。
- [ ] **Step 4: 實作移動、助手、魚肉、雪狐與畫面。** 雪狐模型用現有幾何工具，橘色、尖耳、大尾巴，並加入 `bake(scene, …)` 的排除清單。HUD：`taste` 顯示想吃的圖示與剩餘秒數；雪狐頭上顯示「🦊 趕走」；停電時光線變暗。`hurts()` 補四種事件。`dayIntro()` 的音效對照補齊新事件，沿用現有音效名稱。
- [ ] **Step 5: 補英文翻譯，並加規則測試：** 切到英文後，8 種事件加 `boss` 的名稱與說明經過 `tr()`，結果都不含中文字。
- [ ] **Step 6: `npm run test:unit`、`npm run build`、`python tests/run_all.py new_events` 依序通過**
- [ ] **Step 7: 提交**「新增雪狐、大豐收、換口味與停電事件」

### Task 3: 打烊畫面的二選一

**Files:**
- Modify: `src/js/11-run-flow.js`（`showCards`、`pick`、`startDay`、`endDay`）、`src/style.css`、`src/js/02-i18n.js`
- Create: `tests/test_tomorrow.py`
- Modify: 直接設定 `S.run.next` 的既有測試，只在行為真的改變時調整

**Interfaces:**
- Consumes: `planDay`、`takeRoad`、`grantReward`
- Produces: `nextDay(): void`（`day++`、`startDay()`、`payout('open')`、存檔、關閉視窗、`dayIntro()`）；`showRoad(): void`；選項按鈕的 class 為 `road`

流程：

1. `endDay()` 達標後設定好 `picks` 與 `od`，呼叫 `grantReward()`，再 `planDay(day + 1)`。
2. 選卡期間，「明天預報」列出兩個選項與獎勵，不能點。
3. 最後一張選完，或本來就沒有卡時：`R.road` 有內容就 `showRoad()`，否則照舊。
4. 點選項後立刻 `takeRoad(i)` 並 `nextDay()`，不再多一個確認畫面。
5. 「花錢消災」改放在二選一畫面，兩個選項都有事件時才出現：付 `preCost()`，明天沒有事件也沒有獎勵，直接開店。這樣少一次點擊，結果與設計文件的「事件和獎勵一起取消」相同。
6. `startDay()` 把 `nextRw` 移到 `rw`，清空 `nextRw`。
7. 魚王日與舊存檔（`road` 空、`next` 有內容）保留現有預報畫面與按鈕。
8. 「見好就收」在第 7 天後的二選一畫面仍可按。

文字：標題「明天想怎麼開店？」；平穩「☀️ 平穩」「沒有事件，也沒有額外獎勵」；獎勵「達標：多 1 張卡」「達標：稀有度機率提高」；付費「花錢消災　${}」「明天沒有事件，也沒有獎勵」。

- [ ] **Step 1: 寫失敗的瀏覽器測試 `tests/test_tomorrow.py`**，檢查：
  - 選完最後一張卡會看到兩個 `.road`，天數還沒增加；點第二個後 `day` 加 1，`R.ev`、`R.rw` 等於該選項。
  - 對同一個按鈕同步呼叫兩次 `click()`，`day` 只加 1。
  - 在二選一畫面記下 `R.road`，重新整理並繼續這一局，`R.road` 相同且仍顯示二選一。
  - 舊存檔狀態（刪掉 `road`、`rw`、`nextRw`、`calm`，`next=['storm']`）可開到下一天，`R.ev` 為 `['storm']`。
  - 花錢消災後 `R.ev` 為 `[]`、`R.rw` 為 `''`，只扣一次 `preCost()`；難度 1 有平穩可選時沒有這個按鈕。
  - 三種尺寸下兩個選項完整在視窗內，沒有橫向捲動。
- [ ] **Step 2: 執行 `python tests/run_all.py tomorrow`，確認失敗**
- [ ] **Step 3: 實作流程、樣式與翻譯**
- [ ] **Step 4: 依序單獨執行 `tomorrow`、`cards_conflicts`、`draw_audio`、`effects_retire`、`second_chance`、`title_settings`，全部通過**
- [ ] **Step 5: 用 `tests/screenshots.py` 截三種尺寸，親自看過二選一與四種事件的畫面**
- [ ] **Step 6: 提交**「打烊後可以選擇明天」

### Task 4: 模擬器與文件

**Files:**
- Modify: `tools/sim/sim.js`、`HANDOFF.md`、`README.md`

**Interfaces:**
- Consumes: `R.road`、`planDay`、`takeRoad`、`fox`
- Produces: 模擬選項 `road: 'calm' | 'event'`，不寫代表隨機；`'calm'` 在沒有平穩可選時選第一個

- [ ] **Step 1: 更新模擬器。** 抽完卡後處理 `R.road`；`em` 改成二選一時付費；沒有 `noEv` 時會去趕雪狐；所有 `rollEvent` 換成 `planDay`。
- [ ] **Step 2: 只跑 1 輪確認能走完**，不當作平衡數據：`python tools/sim/run.py 1 'a={lv:1,push:"one",smart:1,em:1,up:1}'`
- [ ] **Step 3: 更新 `HANDOFF.md`** 的檔案表、事件新增步驟、存檔欄位、模擬選項；`README.md` 的事件介紹。
- [ ] **Step 4: 提交**「模擬器支援明天二選一，更新文件」
- [ ] **Step 5: 先問使用者**，同意後才比較 `main` 與本分支：難度 1 快手、慢手，難度 4、6 快手，以及難度 1 的 `road:'calm'` 與 `road:'event'`。一次一個情境、低優先權。結果超出設計文件第 9 節的範圍時，只調本計畫列出的數值，再重跑受影響的情境。
