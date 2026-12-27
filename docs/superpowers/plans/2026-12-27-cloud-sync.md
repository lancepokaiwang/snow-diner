# Cloudflare 跨裝置同步 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓沒有 Claude 帳號的玩家輸入一次短碼，就能在多台裝置間同步進度。

**Architecture:** `server/` 是獨立的 Cloudflare Worker，存檔放 D1，每台裝置各有一把只存雜湊的金鑰。前端新增一個符合現有 `cdoc` 介面的連線物件，合併與衝突流程沿用 `09-save-sync.js`。連線物件是純工廠函式，可在 Node 直接測，不必開瀏覽器。

**Tech Stack:** 原生 JavaScript、Cloudflare Workers、D1、`node:test`、`node:sqlite`、Playwright（Python）、wrangler 4。

**Spec:** `docs/superpowers/specs/2026-12-27-cloud-sync-design.md`

## Global Constraints

- **不可占用電腦大量資源**：瀏覽器測試一次一支、低優先權；整套測試、模擬都要先問使用者。
- 只改 `src/`，不手改 `dist/`。`src/js/` 全部共用同一個作用域，全域名稱不可重複，不可用 `import`／`export`。
- 所有顯示文字都以中文當鍵，並在 `02-i18n.js` 的 `LANG.en` 補英文。
- 不改存檔格式、`META` 欄位與任何既有 `id`。Claude 路徑的上傳頻率不變。
- 未連接的訪客不送出任何同步請求。
- 數值：存檔上限 60,000 位元組；短碼 8 碼、字元集 `23456789ABCDEFGHJKMNPQRSTUVWXYZ`、10 分鐘；每份存檔 20 台裝置；每天建立 500 份；限流每分鐘 10 次；清理期限 365 天。
- 維持 Workers Free。建立雲端資源、部署、`git push` 前都要取得使用者同意。
- 註解與文件用台灣繁體中文。提交訊息結尾加上 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`。

瀏覽器測試一律用下列 PowerShell 指令（低優先權，子程序會沿用），以下簡稱 **`LOW <關鍵字>`**：

```powershell
$env:PYTHONUTF8='1'; npm run build; cmd /c "start /b /low /wait python tests\run_all.py <關鍵字>"
```

## Review Focus

1. 同一瀏覽器開兩個分頁：後上傳的分頁要進入衝突流程，不可悄悄蓋掉另一頁（Task 3）。
2. 連點「開始雲端同步」：只能建立一份存檔（Task 5）。
3. 領取短碼時斷線：本機進度不變，顯示可重試的提示（Task 5）。
4. `snow-diner-link-v1` 內容損壞：視為未連接，遊戲照常啟動（Task 3）。
5. 遊玩中收到別台的新進度：目前這局不可被替換，回標題才處理（Task 5）。

## 檔案

| 檔案 | 責任 |
|---|---|
| `server/schema.sql` | 資料表，內容照設計文件第 5 節 |
| `server/src/api.js` | 端點、驗證、CORS、清理。不依賴 wrangler |
| `server/src/index.js` | Worker 進入點，只轉接 `fetch` 與 `scheduled` |
| `server/test/d1.js` | 用 `node:sqlite` 模擬 D1 |
| `server/test/api.test.js` | 端點測試 |
| `server/wrangler.jsonc`、`server/package.json` | 設定 |
| `src/js/09b-cloud-link.js` | 連線物件：HTTP、金鑰、版本、`sent`。排序在 `09-` 之後、`10-` 之前 |
| `src/js/09c-cloud-ui.js` | 同步視窗的新按鈕 |
| `src/js/09-save-sync.js` | 上傳時機、重試、狀態 |
| `tests/link.test.mjs` | 連線物件的 Node 測試 |
| `tests/test_cloud_link.py` | 瀏覽器測試，有斷言 |
| `tests/test_save_size.py` | 量存檔大小 |

---

### Task 1: 確認存檔大小

先做，因為結果可能推翻 60,000 位元組的上限。

**Files:** Create `tests/test_save_size.py`

- [ ] **Step 1: 寫測試**。沿用 `test_sync_two_devices.py` 的啟動方式。用 `__game.dev` 分別做出一份接近上限的自由經營與挑戰存檔：所有 `pads` 都已購買、所有 `CARDS` 都在 `META.col` 與 `S.run.cards`、所有 `ACH` 都達成、`byStat` 每項為 `999999999`。

```python
size = D(g, "new TextEncoder().encode(JSON.stringify(bundle())).length")
print('存檔位元組', size)
assert int(size) < 45000, size   # 保留 25% 餘裕
```

最後一行照慣例印 JS 錯誤清單。

- [ ] **Step 2: 執行** `LOW save_size`。預期通過。若失敗，停下來和使用者討論上限，不要自行調高。
- [ ] **Step 3: 提交** `新增存檔大小測試`

---

### Task 2: 伺服器

**Files:** Create `server/` 下所有檔案；Modify `.gitignore`（加 `.wrangler/`、`.dev.vars`）

**Interfaces（Produces）:**
- `handle(request: Request, env: Env, now?: number): Promise<Response>`
- `cleanup(env: Env, now?: number): Promise<void>`
- `Env = { DB: D1Database, ORIGINS: string, RL?: { limit({key}): Promise<{success: boolean}> } }`，`ORIGINS` 以逗號分隔
- 端點、狀態碼與回應格式照設計文件第 5 節。其餘錯誤：`400 bad_save`、`401 unauthorized`、`404 not_found`／`bad_code`、`409 device_limit`、`413 too_large`、`429 rate_limited`／`daily_limit`、`500 server_error`

- [ ] **Step 1: 建立專案**。`package.json` 設 `"type":"module"`、`"engines":{"node":">=22.19.0"}`、`"test":"node --test --test-concurrency=1"`，開發相依只有 `wrangler`。先不安裝 wrangler，測試不需要它。寫 `schema.sql`。
- [ ] **Step 2: 寫 `test/d1.js`**：`makeDB()` 建立記憶體資料庫並套用 `schema.sql`，提供 `prepare(sql).bind(...).first()/.all()/.run()` 與 `batch([])`（交易）。`run()` 回傳 `{meta:{changes}}`。
- [ ] **Step 3: 寫失敗的測試**。輔助函式 `call(method, path, {token, rev, body, ip, now})` 回傳 `{status, json, headers}`。測試與斷言：

| 測試 | 斷言 |
|---|---|
| 建立後可讀回 | 201、`rev===1`；`GET` 的 `data` 深度相等 |
| 資料庫不含原始金鑰與短碼 | 匯出全部資料表的字串，不包含 `token` 與 `code` |
| 寫入會增加版本 | `PUT` 帶 `rev:1` → 200、`rev===2` |
| 舊版本寫入 | 409，附目前的 `rev` 與 `data`；資料庫內容不變 |
| 沒帶 `If-Match` | 400，內容不變 |
| 金鑰錯誤或缺少 | 三個 `/save` 端點、`/device`、`/pair` 都是 401 |
| 配對 | `code` 符合 `/^[2-9A-HJKMNP-Z]{8}$/`；領取得到不同的 `token` 與同一份 `data`；兩把金鑰都能讀 |
| 短碼輸入寬容 | 小寫、加 `-` 與空白仍可領取 |
| 短碼只能用一次 | 第二次 404 |
| 短碼過期 | `now + 600000` 時 404，`now + 599999` 時 200 |
| 重新產生短碼 | 舊碼 404，新碼 200 |
| 第 21 台裝置 | 409 `device_limit`；移除一台後，**同一個短碼**可成功領取 |
| 解除其中一台 | 該金鑰 401，另一台仍 200 |
| 解除最後一台 | `saves`、`devices`、`pairs` 都沒有該存檔 |
| 刪除存檔 | 204，所有裝置之後都是 401 |
| 大小 | 剛好 60,000 位元組可寫入；60,001 回 413；含中文時依位元組計算；`Content-Length` 不實仍回 413 |
| 內容驗證 | 非 JSON、陣列、`v:2`、`t:"1"` 都是 400 |
| 每日上限 | 第 501 份 429 `daily_limit`；換日後 201 |
| 限流 | 假 `RL` 回 `success:false` 時，建立與領取回 429；沒有 `RL` 時照常 |
| CORS | 允許的來源與 `http://localhost:3000` 會收到同值的 `Access-Control-Allow-Origin`；其他來源沒有此標頭；`OPTIONS` 回 204，允許 `authorization, content-type, if-match`，含 `Access-Control-Max-Age: 86400` |
| 標頭 | 成功與錯誤回應都有 `Cache-Control: no-store` 與 CORS 標頭 |
| 例外 | `DB` 丟錯時回 500 `server_error`，不含原始訊息 |
| 清理 | 366 天前的存檔與其裝置消失，364 天前的保留；過期短碼與 2 天前的 `daily` 消失 |

- [ ] **Step 4: 執行** `cd server; npm test`，預期因 `api.js` 不存在而失敗。
- [ ] **Step 5: 實作 `src/api.js`**。已定的做法：
  - 金鑰為 32 位元組隨機值的 base64url，資料庫存 SHA-256 十六進位。短碼以拒絕取樣避免偏差。
  - `PUT` 使用單一 `UPDATE ... WHERE id=? AND rev=?`，`changes===0` 時才另外讀取目前版本。
  - 領取：先查短碼與裝置數，再用 `DELETE ... RETURNING save_id` 消耗短碼。後者沒有回傳列就是 404。
  - 每日計數：`INSERT ... ON CONFLICT(day) DO UPDATE SET created=created+1 WHERE created<500`，`changes===0` 回 429。
  - 解除連接用 `batch`：先刪裝置，再以 `NOT EXISTS` 條件刪除存檔與短碼。
- [ ] **Step 6: 執行** `npm test`，預期全部通過。
- [ ] **Step 7: 寫 `index.js` 與 `wrangler.jsonc`**。綁定 `DB`（`database_name: "snow-diner"`，`database_id` 先放全零）、`RL`（limit 10、period 60）、`ORIGINS`、每週 Cron `0 20 * * 0`。關閉請求內容紀錄。
- [ ] **Step 8: 提交** `新增同步伺服器`

---

### Task 3: 前端連線物件

**Files:** Create `src/js/09b-cloud-link.js`、`tests/link.test.mjs`；Modify `src/js/01-settings.js`、`package.json`（加 `"test:unit": "node --test --test-concurrency=1 tests/link.test.mjs"`）

**Interfaces（Produces）:**
- `CLOUD_API: string`（`01-settings.js`）：主機名稱為 `localhost` 時是 `http://localhost:8787`，其他為 `''`，部署時填入。
- `LINK_KEY = 'snow-diner-link-v1'`
- `makeCloudLink({ api, load, store, fetch, now, defer })`，`load(): object|null`，`store(object|null): void`，`defer(fn): void`（正式環境為 `setTimeout(fn, 0)`）。回傳：

| 成員 | 說明 |
|---|---|
| `lazy: true` | |
| `linked(): boolean` | |
| `create(save): Promise<void>` | |
| `claim(code): Promise<save>` | |
| `set(save, {keepalive}?): Promise<void>` | |
| `onSnapshot(cb, err): void` | 註冊並立即下載一次 |
| `refresh(force?): Promise<void>` | 與上次下載間隔不足 30 秒時略過，`force` 除外 |
| `pair(): Promise<{code, expires}>` | |
| `unlink(): Promise<void>`、`remove(): Promise<void>` | 成功後清掉連接資料 |

- 回呼格式：`cb({ exists, data(), metadata: { fromCache: false, mine: boolean } })`。`mine` 為真代表雲端這份是自己先前送出的。
- 失敗時丟出 `Error`，帶 `status`（斷線為 0）與 `code`（伺服器的 `error`）。收到 401 時清掉連接資料，並以 `defer` 呼叫 `err(e)`，`e.gone === true`。

- [ ] **Step 1: 寫失敗的測試**。用 `node:vm` 載入檔案，在程式尾端加上 `;globalThis.makeCloudLink = makeCloudLink` 取出函式，`fetch` 用可編排回應的假函式。

| 測試 | 斷言 |
|---|---|
| 建立 | 儲存的資料為 `{token, rev:1, sent:[]}`，之後 `linked()` 為真 |
| 上傳標頭 | `Authorization: Bearer <token>`、`If-Match: 1`；網址不含金鑰 |
| 送出前先記錄 | `fetch` 被呼叫當下，`load().sent` 已含 `save.t` |
| 成功 | `rev` 更新、`sent` 為 `[]` |
| 回應遺失後重試 | `t=10` 斷線、`t=20` 斷線、`t=30` 收到 409 且雲端 `t=10` → 自動以新 `rev` 重送並成功，回呼沒有被呼叫 |
| 真正衝突 | 409 且 `t` 不在 `sent` → `set()` 失敗、`status===409`；回呼只在 `defer` 執行後呼叫一次，`mine===false` |
| 重送又遇到 409 | 不再重送，走真正衝突 |
| 下載到自己的存檔 | 雲端 `t` 在 `sent` → `mine===true` |
| `sent` 上限 | 連續 25 次斷線後長度 20，且保留最新的 |
| 401 | `set()` 失敗、`store(null)`、`err` 收到 `gone===true` |
| 兩個分頁 | 兩個物件共用儲存，A 上傳後，B 的 `If-Match` 仍是 B 自己看過的 `rev` |
| 損壞資料 | `load()` 回傳 `null`、`[]`、`{token:5}`、`{token:'x',rev:'a'}` 時 `linked()` 為假，不丟錯 |
| 下載間隔 | 29 秒內第二次 `refresh()` 不送請求，30 秒後會送，`force` 會送 |
| `keepalive` | 內容 60,000 位元組以內才傳 `keepalive:true` |

- [ ] **Step 2: 執行** `npm run test:unit`，預期失敗。
- [ ] **Step 3: 實作**。`rev` 建立物件時讀入記憶體，之後以記憶體為準，只在變動時寫回儲存；這就是「兩個分頁」測試的理由。
- [ ] **Step 4: 執行** `npm run test:unit` 與 `npm run build`，預期通過。
- [ ] **Step 5: 提交** `新增雲端連線物件`

---

### Task 4: 上傳時機與狀態

**Files:** Modify `src/js/09-save-sync.js`、`src/js/11-run-flow.js`、`src/js/02-i18n.js`；Create `tests/test_cloud_link.py`

**Interfaces:**
- Consumes: Task 3 的 `makeCloudLink`、`CLOUD_API`、`LINK_KEY`
- Produces:
  - `cloudLink`：連線物件，無法使用時為 `null`
  - `flushCloud(): void`：有新進度才上傳；上傳中則記下，結束後再傳一次
  - `attachCloud(): void`：把 `cdoc` 設為 `cloudLink` 並註冊回呼
  - `detachCloud(): void`：`cdoc = cloud = null`、`CL.synced = 0`、清掉 `CL.sig`、依 `hasProg(bundle())` 設定 `CL.dirty`／`CL.play`、狀態 `none`
  - 新狀態 `none`：「雲端同步：尚未開始」／`Cloud sync: not started`

- [ ] **Step 1: 寫瀏覽器測試的骨架**。整支只開一個瀏覽器，畫質設為最低。
  - 用 `page.route` 讓 `http://localhost:4173/` 回傳 `dist/index.html`，並攔截 `http://localhost:8787/**` 交給 Python 假伺服器。假伺服器依設計文件實作 `rev`、409、短碼與 CORS 預檢，並記錄每次請求。
  - 時間相關的測試直接改 `lastPush` 或呼叫函式，不要真的等待。
- [ ] **Step 2: 寫失敗的測試**：

| 測試 | 斷言 |
|---|---|
| 未連接 | 進遊戲、存檔、回標題後請求數為 0，`cState==='none'` |
| 遊玩中存檔 | 連接後呼叫 `save()` 五次並把 `lastPush` 歸零，`PUT` 數不變，`CL.dirty` 為真 |
| 打烊、失敗、通關、退休 | 各觸發一次後，`PUT` 數各加 1 |
| 回標題 | 有新進度加 1；沒有新進度不變 |
| 離開頁面 | 改 `S.money=4321` 後不先存檔，觸發 `document.hidden`，假伺服器收到的存檔為 4321 |
| 上傳中又打烊 | 假伺服器延遲回應，結束後會再傳一次，內容為最新 |
| 重試間隔 | 連續失敗的等待為 30、120、600、600 秒；成功後回到 30 秒 |
| 413 | 不安排重試，下一個上傳時機會再試 |
| 啟動時斷線 | 狀態 `err`；回標題後仍是 `err`，不顯示已同步 |
| 上傳成功但回應遺失後重開 | 不出現 `#dlg` 衝突視窗 |

- [ ] **Step 3: 執行** `LOW cloud_link`，預期失敗。
- [ ] **Step 4: 修改 `09-save-sync.js`**：
  - `connectCloud()`：有 `window.claude?.use` 走原路徑；`CLOUD_API` 為空或 `file:` 為 `off`；未連接為 `none`；已連接呼叫 `attachCloud()`。原有回呼抽成共用函式，`metadata.mine` 為真時先設定 `CL.synced`、`CL.sig` 再 `reconcile()`。
  - `touch()`：`cdoc?.lazy` 時不呼叫 `queuePush()`。
  - `push(leaving)`：只有 `lazy` 才傳第二個參數 `{keepalive: leaving}`。結束後的續傳條件，`lazy` 改看「上傳中又遇到上傳時機」的旗標。重試在 `lazy` 時用上述間隔，Claude 路徑維持 30 秒。
  - `reconcile()`：上傳中且 `CL.dirty` 時設定同一個旗標再返回，避免清除進度漏傳。`cloud` 為空但從未成功下載時，不可設成 `ok`。`lazy` 且不在標題時，`cloud.t === CL.synced` 的分支不排上傳。
  - `visibilitychange`：隱藏時先 `save()` 再 `push(true)`；顯示時呼叫 `cloudLink.refresh()`。
  - 下載失敗依同一組間隔重新下載。`e.gone` 時呼叫 `detachCloud()`，並提示「雲端存檔已不存在，這台裝置已解除連接」。
- [ ] **Step 5: 修改 `11-run-flow.js`**：在 `retire()` 的 `save()`、打烊達標進入 `cards` 的 `save()`、打烊進入 `over` 的 `save()` 之後各加 `flushCloud()`。「無盡營業」按鈕不加。
- [ ] **Step 6: 執行** `LOW cloud_link`，通過後再單獨執行 `LOW sync_two_devices`，對照輸出確認 Claude 路徑不變。
- [ ] **Step 7: 提交** `改為重要節點才上傳雲端`

---

### Task 5: 同步視窗

**Files:** Create `src/js/09c-cloud-ui.js`；Modify `src/index.html`、`src/style.css`、`src/js/02-i18n.js`、`tests/test_cloud_link.py`

**Interfaces:**
- Consumes: Task 3 的 `cloudLink` 成員、Task 4 的 `attachCloud()`／`detachCloud()`
- Produces: `renderCloudUI(): void`，由 `showCloud()` 呼叫。元素 `#cloudStart`、`#pairIn`、`#pairGo`、`#pairNew`、`#pairOut`、`#cloudUnlink`、`#cloudDelete`

固定文案（英文補在 `LANG.en`）：

| 中文 | English |
|---|---|
| 開始雲端同步 | Start cloud sync |
| 輸入配對碼 | Enter a pairing code |
| 連接 | Connect |
| 連接另一台裝置 | Connect another device |
| 在另一台裝置輸入，10 分鐘內有效 | Enter this on your other device within 10 minutes |
| 解除連接 | Disconnect |
| 只解除這台裝置。若是最後一台，雲端存檔會一併刪除。再按一次確認 | Disconnects this device only. If it's the last one, the cloud save is deleted too. Tap again to confirm |
| 刪除雲端存檔 | Delete cloud save |
| 所有裝置都會解除連接，本機進度會保留。再按一次確認 | Disconnects every device. Progress on each device stays. Tap again to confirm |
| 所有裝置的資料都遺失時，雲端進度無法救回。請另外保存存檔碼。 | If you lose the data on every device, your cloud save can't be recovered. Keep a save code too. |
| 配對碼錯誤或已過期 | That code is wrong or has expired |
| 連接的裝置太多，請先解除一台 | Too many devices connected. Disconnect one first |
| 連線失敗，請稍後再試 | Couldn't connect. Try again later |
| 試太多次了，請稍後再試 | Too many attempts. Try again later |
| 雲端存檔已不存在，這台裝置已解除連接 | The cloud save no longer exists. This device was disconnected |

- [ ] **Step 1: 寫失敗的測試**：

| 測試 | 斷言 |
|---|---|
| 開始同步 | 遊玩中按下，假伺服器的存檔含最新進度；之後 `CL.dirty` 為假、`PUT` 為 0、沒有衝突視窗 |
| 連點開始 | 延遲回應時連點三次，`POST /save` 只有 1 次 |
| 新裝置配對 | 輸入小寫加連字號的短碼，回到標題並載入雲端進度 |
| 兩邊都有進度 | 出現「兩邊的進度不同」，選任一邊後兩邊解鎖取最大值 |
| 曾清除進度再配對 | 新裝置 `era` 較大且無進度，配對後雙方的 `META.lv`、成就、圖鑑都保留；反過來雲端 `era` 較大也一樣 |
| 領取時斷線 | 顯示「連線失敗，請稍後再試」，三個進度鍵的內容完全不變 |
| 遊玩中收到別台進度 | `S.money`、`S.run.day` 不變；回標題才出現選擇 |
| 解除連接 | 第一次按只顯示確認；第二次後 `LINK_KEY` 不存在、本機進度不變 |
| 刪除雲端存檔 | 假伺服器存檔消失；另一台切回分頁後狀態為 `none`，本機進度不變 |
| Claude 版 | 有 `window.claude` 時，新按鈕全部隱藏 |
| 英文 | 兩種狀態下 `#sync` 的文字都沒有中文字 |

- [ ] **Step 2: 執行** `LOW cloud_link`，預期失敗。
- [ ] **Step 3: 實作**。請求期間停用按鈕。
  - 開始同步：先 `save()`，送出 `bundle()`；成功後依設計文件第 4 節第 7 項設定狀態，失敗則還原 `dirty`／`play`。
  - 配對成功：依第 8、9 項處理，先把本機 `META.era` 設為雲端的值並寫入，再關閉視窗、`title()`、`attachCloud()`。注意 `title()` 會存檔，`era` 必須在它之前對齊。
  - 短碼以 `XXXX-XXXX` 顯示。確認狀態在重新開啟視窗時重設。
- [ ] **Step 4: 執行** `LOW cloud_link`，預期通過。
- [ ] **Step 5: 看畫面**。同一支瀏覽器依序拍 390×844、1280×640、1920×1080 的中英文、未連接與已連接，共 12 張。確認沒有截斷、可捲動、按鈕好按。
- [ ] **Step 6: 提交** `新增雲端同步介面`

---

### Task 6: 本機整合與文件

**Files:** Modify `HANDOFF.md`；Create `server/README.md`

- [ ] **Step 1:** 在 `server/` 安裝 wrangler，執行 `npx wrangler d1 execute snow-diner --local --file schema.sql`，再以 `npx wrangler dev --port 8787` 啟動。這兩步只用本機，不需要登入。
- [ ] **Step 2:** 用短的 Node 腳本對 `localhost:8787` 依序建立、讀取、上傳、以舊版本上傳、產生短碼、領取、刪除。預期狀態碼 `201 200 200 409 201 200 204`。完成後關閉自己啟動的 wrangler。
- [ ] **Step 3:** 更新 `HANDOFF.md`：檔案表、`snow-diner-link-v1`、新測試指令、第 8 節 A 的現況，並記下未驗證的項目。`server/README.md` 寫本機啟動與部署步驟。
- [ ] **Step 4:** 詢問使用者何時適合跑整套瀏覽器測試（依序、低優先權）。同意後才跑，13 支原有測試加 2 支新測試都要通過。
- [ ] **Step 5: 提交** `更新同步相關文件`

---

### Task 7: 部署（需要使用者參與）

每一步執行前先取得同意。**遊戲公開前，還要另外完成 `HANDOFF.md` 第 8 節 B，尤其是移除 `window.__game` 的 `eval`。**

- [ ] **Step 1:** 使用者註冊 Cloudflare，並自行執行 `npx wrangler login`。
- [ ] **Step 2:** 建立 D1，填入 `database_id`，對遠端套用 `schema.sql`。
- [ ] **Step 3:** 確認正式網站來源，填入 `ORIGINS`，部署 Worker。若免費版不能用 `RL` 綁定，移除該設定，其餘不變。
- [ ] **Step 4:** 把 Worker 網址填入 `CLOUD_API`，重新建置。用 Task 6 的腳本對正式網址跑一次，結束時刪除測試存檔。
- [ ] **Step 5:** 網站上線後，用真實 iPhone、Android 與電腦驗證配對、鎖定螢幕後的上傳、衝突選擇，並在 Cloudflare 後台看實際用量。
