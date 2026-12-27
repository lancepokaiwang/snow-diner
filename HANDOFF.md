# 《雪原食堂》開發交接文件

給接手的本機 AI 與開發者。先讀完「一定要知道的規則」再改程式。

## 1. 專案是什麼

- 網頁版 3D 經營小遊戲，把社群廣告裡常見的「假玩法」做成真的能玩。英文名 Snowfield Diner。
- 用途是作品集，目前不打算上架商店。
- 核心循環：鋸子切大魚 → 取肉 → 下鍋 → 端湯 → 上菜 → 收錢 → 買設備。
- 兩種模式：**7 天挑戰**（每日目標、加碼、抽卡、事件、魚王、難度、無盡營業）與**自由經營**。
- 技術：Three.js r160 ＋ 原生 JavaScript，沒有框架，沒有外部圖片或音檔。建置後是單一 HTML，只從 CDN 載入 Three.js。

## 2. 開始開發

需要 Node.js 18 以上；測試另外需要 Python 3。

```bash
npm install
npm run build                    # 產生 dist/index.html，直接用瀏覽器開啟即可
npm run serve                    # 起本機伺服器，方便用手機連線測試

pip install -r requirements.txt
playwright install chromium
npm test                         # 全部測試，在沒有 GPU 的雲端環境約 10 分鐘
python3 tests/run_all.py cards   # 只跑檔名含 cards 的測試（要先 build）
```

Windows 的 Python 指令若是 `python`，把 `package.json` 裡的 `python3` 改掉。

第一次請先 `git init` 並提交，專案目前沒有版本紀錄。

## 3. 檔案結構

**只改 `src/`，不要改 `dist/`**，`dist/index.html` 每次建置都會覆蓋。

| 檔案 | 內容 |
|---|---|
| `src/index.html` | 頁面骨架、所有視窗的 HTML |
| `src/style.css` | 樣式。桌面版在 `min-width:900px` 且 `min-height:540px` 的區塊 |
| `src/js/01-settings.js` | 玩家設定 `CFG` |
| `src/js/02-i18n.js` | 英文翻譯表 `LANG` 與翻譯函式 `tr()` |
| `src/js/03-engine.js` | 渲染器、燈光、材質、幾何工具、網格合併 `bake()` |
| `src/js/04-world.js` | 場景、設備、角色、大魚、客人、海豹、魚王模型 |
| `src/js/05-rules.js` | **數值與規則**：設備 `pads`、每日目標 `BASE`、難度 `LV`、店主 `KITS`、事件 `EV`、卡片 `CARDS`、售價 `unit()`、目標 `goal()` |
| `src/js/06-achievements.js` | 成就 `ACH`、服裝 `SKINS`、本機讀寫 `save()` |
| `src/js/07-audio.js` | 音效 `FX`、曲子 `SONG`、選曲 `wantSong()` |
| `src/js/08-input-title.js` | 觸控、鍵盤移動、對話框 `dialog()`、標題畫面 |
| `src/js/09-save-sync.js` | 存檔合併、雲端同步、存檔碼 |
| `src/js/10-shortcuts-settings.js` | 桌面快捷鍵、Esc、設定頁、開局選單 |
| `src/js/11-run-flow.js` | 挑戰流程：開店、事件、達標、加碼、打烊、抽卡 |
| `src/js/12-shop.js` | 升級商店 |
| `src/js/13-game-loop.js` | `update(dt)`：移動、生產、販售、事件、員工 AI |
| `src/js/14-hud.js` | 光線、狀態列、「目前效果」面板、標籤位置 |
| `src/js/15-main.js` | `draw()`、鏡頭、畫質自動調整、主迴圈、啟動 |
| `tests/` | 瀏覽器自動測試；`screenshots.py 寬 高 前綴` 可截全部主要畫面 |
| `tools/sim/` | 平衡模擬機器人 |
| `docs/review-v3.md` | 早期版本的審查報告，僅供參考 |

## 4. 一定要知道的規則

1. **所有 JS 檔共用同一個作用域**，不是 ES module。建置時依檔名數字順序串接，不能用 `import`／`export`，全域名稱不能重複。
2. **載入順序有影響。** 最外層立即執行的程式，不能用到後面檔案才宣告的 `const`／`let`；函式內部使用則沒關係。
3. **畫面文字以中文原文當翻譯鍵。** 新增或修改任何顯示文字，都要在 `02-i18n.js` 的 `LANG.en` 補一筆。會變動的部分寫 `{}`，例如 `["還差 ${}","${0} short"]`。
4. **卡片 `id` 是存檔的一部分，不能改名或重複使用。** 事件、設備、成就、服裝的 `id` 也一樣。
5. **存檔欄位只增不改。** 新欄位要有預設值，讓舊存檔讀得進來；外來存檔會經過 `vet()` 過濾，新的 `META` 欄位要一起加進 `vet()` 和 `mergeMeta()`，否則同步時會遺失。
6. **`onTitle` 為真時是標題的示範餐廳**，不可寫入存檔、成就或統計。
7. **遊戲邏輯只放 `update(dt)`，畫面只放 `draw()`。** 模擬器只跑 `update()`，混在一起會讓平衡測試失準。
8. **`window.__game` 是測試入口**，內含 `eval`。測試與模擬都靠它，正式公開前再處理（見第 8 節）。
9. 不要直接升級 Three.js：0.161 起已沒有 `build/three.min.js`，升級等於要改成 ES module 載入。

## 5. 狀態與存檔

- `S`：目前這一局。`S.run` 是挑戰模式的資料，自由經營時為 `null`。
- `S.run.phase`：`play` → `choice`（達標後選加碼或收下）→ `cards`（打烊抽卡）→ 隔天 `play`；結束為 `over`。
- `META`：跨局進度，包含難度、最佳紀錄、卡片圖鑑、成就、服裝。
- `localStorage` 鍵值：

| 鍵 | 內容 |
|---|---|
| `snow-diner-v1` | 自由經營 |
| `snow-diner-run-v2` | 進行中的挑戰 |
| `snow-diner-meta-v1` | `META` |
| `snow-diner-set-v1` | 設定 |
| `snow-diner-cloud-v1` | 同步狀態 |

`META.era` 是「清除進度」的世代編號，用來避免另一台裝置把已清除的進度救回來。

## 6. 常見修改

**新增卡片**（在 `CARDS` 加一筆，多數不必寫程式）

```js
{id:'x89',i:'🍵',n:'熱茶',d:'售價 +{}%；但移動速度 −5%',v:[[12,16,22,32]],lv:0,m:[['price','','0'],['speed','',-5]]}
```

- `v`：每列對應說明裡的一個 `{}`，四個數值是普通／稀有／史詩／傳說。
- `lv`：玩家最高解鎖難度 `META.lv` 大於此值才會出現。
- `m`：`[效果, 條件, 數值]`。數值是字串 `'0'` 代表取 `v` 的第 0 列，是數字則為固定值。效果見 `MK`（另有 `sec`、`goal` 等由 `flat()` 讀取），條件見 `COND`，空字串代表永遠生效。
- `t`：觸發型卡片的時機，由 `payout()` 發獎勵，獎勵以「幾碗湯」計價。
- 相剋與相配由 `tagsOf()`、`CLASH`、`PAIR` 自動推得；發揮不了作用的卡由 `dead()` 排除。
- 卡名和說明都要補英文翻譯。

**新增事件**：`EV` 加定義 → `rollEvent()` 放進袋子 → `events()` 寫邏輯 → `hurts()` 判斷是否造成損失 → `emergency()` 支援花錢處理。

**新增成就**：`ACH` 加一筆，`k` 是統計名稱、`g` 是門檻；在事件發生處呼叫 `bump('統計名')` 或 `hi('統計名', 數值)`。

**新增曲子**：`SONG` 加旋律 → `wantSong()` 決定何時播放。

**調整難度**：改 `BASE`、`LV`、`goal()`、`endCap()`，改完一定要跑模擬。

## 7. 測試與平衡

`run_all.py` 只會抓「程式中斷」和「JavaScript 錯誤」。其他輸出是給人看的數值，沒有寫成斷言，改到相關功能時要自己看內容。

模擬範例（跑 20 輪）：

```bash
npm run build
python3 tools/sim/run.py 20 'fast={lv:1,push:"one",smart:1,em:1,up:1}' 'slow={lv:1,push:"one",smart:1,em:1,up:1,lazy:.07}'
```

| 選項 | 意義 |
|---|---|
| `lv`、`kit`、`meta` | 難度、店主、已解鎖難度 |
| `push:"one"`／`"all"` | 加碼一次／能加就加；不寫代表不加碼 |
| `smart`、`em`、`up` | 會強化設備／會花錢消災／會升級卡片 |
| `train:3` | 員工訓練買到幾級 |
| `lazy:.07` | 約 58% 時間發呆的慢手 |
| `days:42` | 跑到無盡營業第幾天 |
| `cards:["last"]` | 指定拿到的卡 |
| `noEv:1` | 完全不處理事件 |

輸出：`win` 勝場、`死` 每天失敗數、`r` 每日營收÷目標的中位數。

目前的基準，改平衡後請對照：

| 情境 | 通關數 |
|---|---|
| 難度 1，快手 | 38／40 |
| 難度 1，慢手 | 10／40 |
| 難度 4，快手 | 20／40 |
| 難度 6，快手 | 8／30 |
| 站著不動 | 0／30 |
| 不處理事件 | 4／30 |
| 難度 1，無盡到第 42 天，快手 | 12／24 |

機器人路線固定，不等於真人，只適合比較修改前後的差異。

## 8. 待辦

### A. 跨裝置同步：讓沒有 Claude 帳號的玩家也能用（優先，方案待使用者決定）

現況：雲端同步用的是 Claude artifact 平台的 `window.claude`，**搬到自己的網站後不存在**，遊戲會自動退回「用存檔碼」。本機存檔與存檔碼不受影響。

條件：**必須免費**。網站預計放 GitHub Pages，它只能放靜態檔案，所以存檔要放在別處。

#### 方案比較（免費額度查證於 2026-12-27，動工前請再確認）

| 方案 | 玩家要做的事 | 免費額度 | 主要限制 |
|---|---|---|---|
| **1. Cloudflare Workers ＋ D1，配對碼（建議）** | 第二台裝置輸入一次短碼 | 每天 10 萬次請求；D1 每個資料庫 500 MB | 要寫一支小型伺服器程式；超過額度當天會失敗 |
| 2. Firebase（Spark）＋ Google 登入 | 按 Google 登入 | Firestore 每天讀 5 萬次、寫 2 萬次，共 1 GiB | 不含 Cloud Functions，配對碼無法安全限制嘗試次數 |
| 3. Supabase ＋ Google 登入或配對碼 | 登入或輸入短碼 | 資料庫 500 MB、每月 50 萬次函式呼叫 | 一週活動太少會被暫停，不適合少人造訪的作品集 |
| 4. 玩家自己的 Google 雲端硬碟 | 按 Google 登入並授權 | 用玩家自己的空間，沒有存檔資料庫 | 要設定 Google OAuth；授權會過期，重新連線較麻煩 |
| 5. QR code／專屬連結／存檔檔案 | 每次手動搬 | 不需任何服務 | 不會自動同步；存檔太長時 QR code 掃不到 |

不建議用 Cloudflare **KV** 存進度：免費版每天只能寫 1,000 次。遊戲最快每 20 秒上傳一次，一位玩家連玩一小時最多約 180 次，幾個人就會用完。

用同樣的上限估算（只算寫入）：Workers 每天約可支撐 550 個玩家小時，Firestore 約 110 個。需要更多時，把 `queuePush()` 的 20 秒間隔拉長。

#### 前端怎麼接（所有自動同步方案共用）

1. 只改 `09-save-sync.js` 的 `connectCloud()`。合併、衝突詢問、清除世代都已寫好，不要重做。
2. 給 `cdoc` 一個具備下列介面的物件：
   - `cdoc.set(存檔物件)`，回傳 Promise
   - `cdoc.onSnapshot(收到資料, 發生錯誤)`，資料要有 `exists`（布林值）、`data()`、`metadata.fromCache`
3. 沒有即時推送的方案（1、4），在啟動時與切回分頁時各抓一次即可，不要持續輪詢，以免浪費額度。
4. 「存檔與同步」視窗要新增連接、輸入配對碼、解除連接三個動作，文字記得補英文。
5. 保留 `window.claude` 的原有路徑，讓 Claude 上的版本繼續可用。
6. 測試可沿用 `tests/test_sync_two_devices.py`，它用假的雲端模擬兩台裝置。

#### 方案 1 的設計

| 端點 | 作用 |
|---|---|
| `POST /save` | 建立存檔，回傳隨機金鑰 |
| `GET /save` | 用金鑰讀取存檔 |
| `PUT /save` | 用金鑰寫入，附上看過的版本；版本不符回 409，交給前端既有的衝突流程 |
| `DELETE /save` | 玩家刪除雲端存檔 |
| `POST /pair` | 用金鑰換一組短碼 |
| `POST /pair/claim` | 用短碼換回金鑰 |

- 金鑰至少 128 位元隨機值，放在 `Authorization` 標頭，不要放網址。資料庫只存金鑰的雜湊。
- 金鑰存在各裝置的 `localStorage`。所有裝置都遺失時就救不回來，介面要說明，並提醒保留存檔碼。
- 短碼 8 碼、10 分鐘過期、用過即失效，並依來源限制嘗試次數。
- 短碼對應的金鑰要能還原才能交給第二台裝置，所以配對期間要暫存金鑰，領取或過期後立刻刪除。
- 限制單筆存檔大小（例如 64 KB），並限制建立存檔的頻率。
- CORS 只允許自己的網站與本機開發網址。CORS 不是安全機制，保護仍要靠金鑰與次數限制。
- 清掉長期沒更新的存檔，例如一年。

#### 方案 2 的設計

- 用 Google 登入，文件路徑含使用者 ID，資料庫規則只允許本人讀寫，並限制文件大小。
- **compat** 版 Firestore 的文件介面和 `cdoc` 的形狀相近（`exists` 是屬性）；模組版的 `exists()` 是方法，要包一層。
- 前端的 Firebase 設定值會公開，保護要靠規則；管理員金鑰絕不能放進前端。
- 不要升級到 Blaze 付費方案，維持 Spark 就不會產生帳單，超過額度只會停用。

#### 需要使用者自己做的事

註冊選定服務的帳號、建立專案並提供設定值。AI 不要要求使用者把密碼或管理金鑰貼進對話。

#### 額度來源

- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://supabase.com/pricing
- https://developers.google.com/workspace/drive/api/guides/appdata

### B. 公開到自己的網站前

- 把 Three.js 放進專案一起部署，不依賴 CDN。
- 移除或限制 `window.__game`，例如只在網址有 `?dev` 時啟用。
- 移除只給 Claude 平台用的 `<meta name="claude:search">`。
- 補上網站圖示與社群分享圖。

### C. 還沒驗證過的項目

- 真實 iPhone／Android 的操作手感、效能、安全區域與音訊。
- 真實電腦 GPU 上的順暢度。開發環境只有軟體渲染，量不出實際 FPS。
- 真實帳號的雲端同步，只用模擬的雲端測過。
- 音樂與音效的聽感，只量過音量與選曲。
- 真人遊玩的難度，數據全部來自機器人。

### D. 可改善的程式品質

- 測試缺少斷言，可先從成就、卡片、同步三項補起。
- 變數名稱偏短，`update()` 很長。重構請一次一小段，每段都跑測試與模擬。

## 9. 使用者偏好

- 使用台灣繁體中文溝通。
- 回答要有依據；沒驗證過的事直接說沒驗證，不要猜。
- 手機與桌面都要好用。改介面後，至少看 390×844、1280×640、1920×1080 三種尺寸。

## 10. 和線上版的關係

這份原始碼由線上版 `index.html` 拆分並重新排版而成。JavaScript 壓縮後逐字相同，HTML 相同，CSS 只差自訂變數值前與 `calc()` 乘號兩側的空白，不影響效果。

本機修改不會自動更新 Claude 上的 artifact，兩邊從此各自獨立。
