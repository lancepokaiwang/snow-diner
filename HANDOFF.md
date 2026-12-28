# 《雪原食堂》開發交接文件

給接手的本機 AI 與開發者。先讀完「一定要知道的規則」再改程式。

## 1. 專案是什麼

- 網頁版 3D 經營小遊戲，把社群廣告裡常見的「假玩法」做成真的能玩。英文名 Snowfield Diner。
- 用途是作品集，目前不打算上架商店。
- 授權是 PolyForm Noncommercial 1.0.0：可以使用、修改、散布，但不可商用。Three.js 仍是它自己的 MIT 授權。
- 核心循環：鋸子切大魚 → 取肉 → 下鍋 → 端湯 → 上菜 → 收錢 → 買設備。
- 兩種模式：**7 天挑戰**（每日目標、加碼、抽卡、事件、魚王、難度、無盡營業）與**自由經營**。
- 技術：Three.js r160 ＋ 原生 JavaScript，沒有框架，沒有外部圖片或音檔。建置後的 `dist/` 可直接放上靜態網站，Three.js 一併放入，不依賴 CDN。

## 2. 開始開發

需要 Node.js 18 以上；測試另外需要 Python 3，同步伺服器與它的測試需要 Node.js 22.19 以上。

```bash
npm install
npm run build                    # 產生 dist/index.html，直接用瀏覽器開啟即可
npm run serve                    # 起本機伺服器，方便用手機連線測試

pip install -r requirements.txt
playwright install chromium
npm test                         # 全部測試，在沒有 GPU 的雲端環境約 10 分鐘
python tests/run_all.py cards    # 只跑檔名含 cards 的測試（要先 build）
npm run test:unit                # 雲端連線物件、卡片／目標／成就規則，不開瀏覽器，1 秒內；發布前會自動跑
cd server; npm test              # 同步伺服器，不開瀏覽器，1 秒內
```

`package.json` 用的是 Windows 的 `python`，macOS／Linux 請改成 `python3`。

瀏覽器測試用軟體渲染，很吃 CPU。一次只跑一支、用低優先權；跑整套或模擬前先問使用者。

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
| `src/js/09b-cloud-link.js` | 自架同步的連線物件 `makeCloudLink()`：HTTP、金鑰、版本、重送 |
| `src/js/09c-cloud-ui.js` | 同步視窗：開始同步、配對、解除、刪除 |
| `src/js/10-shortcuts-settings.js` | 桌面快捷鍵、Esc、設定頁、開局選單 |
| `src/js/11-run-flow.js` | 挑戰流程：開店、事件、達標、加碼、打烊、抽卡 |
| `src/js/11b-tomorrow.js` | 明天二選一：抽事件 `drawEvents()`、產生選項 `makeRoad()`、獎勵 `grantReward()`、畫面 `showRoad()` |
| `src/js/12-shop.js` | 升級商店 |
| `src/js/13-game-loop.js` | `update(dt)`：移動、生產、販售、事件、員工 AI |
| `src/js/13b-fox.js` | 雪狐的移動與偷湯 |
| `src/js/14-hud.js` | 光線、狀態列、「目前效果」面板、標籤位置 |
| `src/js/15-main.js` | `draw()`、鏡頭、畫質自動調整、主迴圈、啟動 |
| `public/` | 網站圖示與社群分享圖，建置時複製到 `dist/`。重新產生用 `tools/make_images.py` |
| `tests/` | 瀏覽器自動測試；`screenshots.py 寬 高 前綴` 可截全部主要畫面 |
| `tools/sim/` | 平衡模擬機器人 |
| `server/` | 同步伺服器（Cloudflare Workers ＋ D1），獨立的 npm 專案，部署步驟見 `server/README.md` |
| `docs/superpowers/` | 同步功能的設計文件與實作計畫 |
| `docs/review-v3.md` | 早期版本的審查報告，僅供參考 |

## 4. 一定要知道的規則

1. **所有 JS 檔共用同一個作用域**，不是 ES module。建置時依檔名數字順序串接，不能用 `import`／`export`，全域名稱不能重複。
2. **載入順序有影響。** 最外層立即執行的程式，不能用到後面檔案才宣告的 `const`／`let`；函式內部使用則沒關係。
3. **畫面文字以中文原文當翻譯鍵。** 新增或修改任何顯示文字，都要在 `02-i18n.js` 的 `LANG.en` 補一筆。會變動的部分寫 `{}`，例如 `["還差 ${}","${0} short"]`。
4. **卡片 `id` 是存檔的一部分，不能改名或重複使用。** 事件、設備、成就、服裝的 `id` 也一樣。
5. **存檔欄位只增不改。** 新欄位要有預設值，讓舊存檔讀得進來；外來存檔會經過 `vet()` 過濾，新的 `META` 欄位要一起加進 `vet()` 和 `mergeMeta()`，否則同步時會遺失。
6. **`onTitle` 為真時是標題的示範餐廳**，不可寫入存檔、成就或統計。
7. **遊戲邏輯只放 `update(dt)`，畫面只放 `draw()`。** 模擬器只跑 `update()`，混在一起會讓平衡測試失準。
8. **`window.__game` 是測試入口**，內含 `eval`。測試與模擬都靠它。只在直接開啟檔案或 `localhost` 時存在，公開網站上沒有。
9. 不要直接升級 Three.js：0.161 起已沒有 `build/three.min.js`，升級等於要改成 ES module 載入。

## 5. 狀態與存檔

- `S`：目前這一局。`S.run` 是挑戰模式的資料，自由經營時為 `null`。
- `S.run.phase`：`play` → `choice`（達標後選加碼或收下）→ `cards`（打烊抽卡）→ 隔天 `play`；結束為 `over`。
- `S.run.road` 是明天的兩個選項 `{ev, rw}`，選定後清空；`nextRw`／`rw` 是明天／今天的事件獎勵（`card`、`rare`），加碼失敗會一起失去；`calm` 是難度 1 已選平穩的次數（上限 `CALMMAX`）。
- `META`：跨局進度，包含難度、最佳紀錄、卡片圖鑑、成就、服裝。
- `localStorage` 鍵值：

| 鍵 | 內容 |
|---|---|
| `snow-diner-v1` | 自由經營 |
| `snow-diner-run-v2` | 進行中的挑戰 |
| `snow-diner-meta-v1` | `META` |
| `snow-diner-set-v1` | 設定 |
| `snow-diner-cloud-v1` | 同步狀態 |
| `snow-diner-link-v1` | 自架同步的裝置金鑰與版本。不可放進存檔或存檔碼 |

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

**新增事件**：`EV` 加定義 （會自動進入袋子）→ 有出現條件就加 `EVOK`，不能同一天出現的組合加 `EVBAN` → `events()` 或 `unit()` 寫邏輯 → `hurts()` 判斷是否造成損失、`evLive()` 判斷是否生效中 → `inTrouble()` 與 `emergency()` 支援花錢處理 → `EVSFX` 加開店音效。事件在開店 6 秒後才生效（`evOn()`）。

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
| `road:"calm"`／`"event"` | 二選一時優先選平穩／一定選事件且不花錢取消；不寫代表隨機，有 `em` 且錢夠時會花錢取消 |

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

2026-12-27 抽卡加入升級版（`UPODDS`）的前後比較，機器人用 `push:"one",smart:1,em:1,up:1`，抽卡隨機選：

| 情境 | 調整前 | 調整後 |
|---|---|---|
| 難度 1，快手 | 192／200 | 187／200 |
| 難度 1，慢手 | 190／1000 | 136／1000 |
| 難度 4，快手 | 64／200 | 69／200 |
| 難度 6，快手 | 50／200 | 42／200 |

只有慢手的差距超出運氣範圍。難度 4 調整前就只有 32%，低於上表的 20／40，上表當時用的選項沒有留下紀錄，之後請以這張表為準。

機器人路線固定，不等於真人，只適合比較修改前後的差異。

## 8. 待辦

### A. 跨裝置同步（已部署）

採用 Cloudflare Workers ＋ D1 ＋配對碼。設計與取捨見 `docs/superpowers/specs/2026-12-27-cloud-sync-design.md`。

- 有 `window.claude` 時走 Claude 平台的同步；否則用 `01-settings.js` 的 `CLOUD_API`。`localhost` 連本機伺服器，其他連正式伺服器 `https://snow-diner-sync.lancepokaiwang.workers.dev`；空字串代表不提供雲端同步。
- 玩家按「開始雲端同步」才會建立雲端存檔，沒連接就不送任何請求。
- 自架同步只在打烊、一局結束、回標題、離開頁面時上傳（`flushCloud()`）。新增其他重要節點時，在 `save()` 之後呼叫它。
- 每台裝置各有一把金鑰，伺服器只存雜湊。所有裝置的資料都遺失就救不回來。
- 測試：`server/test/`、`tests/link.test.mjs`、`tests/test_cloud_link.py`、`tests/test_save_size.py`（最大存檔約 7.5 KB，上限 60,000 位元組）。

2026-12-27 在正式環境確認過：完整端點流程、兩台模擬裝置配對與接續、CORS、限流（近似值，累積一段才會擋）、每週清理的排程已設定。

還沒做：

- 真機驗證：手機鎖定螢幕後能同步，使用者已於 2026-12-27 用一支手機確認（型號未記錄）。直接關閉分頁、其他手機與瀏覽器還沒試；沒送達時，下次開啟會補傳。
- 確認每週清理真的有執行（只在本機觸發過）。
- 部署由電腦執行 `npx wrangler deploy`。不要在 Cloudflare 後台連接 GitHub 儲存庫，否則每次推送都會另外部署一份遊戲複本。

### B. 公開到自己的網站前

已完成：Three.js 放進 `dist/`、公開網站不提供 `window.__game`、移除 Claude 專用的 meta、加上圖示與分享圖。由 `tests/test_publish.py` 檢查。

網址是 https://lancepokaiwang.github.io/snow-diner/ ，推送到 `main` 後由 `.github/workflows/pages.yml` 建置並發布 `dist/`。換網址時，要一起改 `build.mjs` 的 `SITE`。

### C. 還沒驗證過的項目

- 真實 iPhone／Android 的操作手感、效能、安全區域與音訊。
- 真實電腦的順暢度：2026-12-27 用無頭 Chromium 在 2560×1300、165Hz 量過。RTX 5070 Ti 每格穩定 6 ms；Intel 內顯原本 75% 的幀距忽長忽短，自動畫質改看掉幀比例（`watchFps()`）後約 10%，解析度會降到 0.65。實際瀏覽器視窗的體感還要由使用者確認。`tests/test_smooth.py` 檢查自動畫質與客人遞補。
- 真實的雲端同步。Claude 版只用模擬的雲端測過；自架版在正式伺服器上用兩台模擬裝置跑過，也由使用者用一支真實手機確認過鎖定螢幕後的同步。
- 音樂與音效的聽感，只量過音量與選曲。
- 真人遊玩的難度，數據全部來自機器人。

### 耐玩性擴充

設計見 `docs/superpowers/specs/2026-12-27-replayability-design.md`，分四階段。第一階段（明天二選一、四種新事件）已實作，**平衡模擬還沒跑**，第 7 節的數字都是加入前的。跑完模擬並調整後再做第二階段（流派與新卡）。

### D. 可改善的程式品質

- 成就、卡片、同步已有斷言（`tests/rules.test.mjs`、`tests/link.test.mjs`）。瀏覽器測試中其餘 11 支仍多半只印數值，改動時用 `_env.py` 的 `check(名稱, 得到, 應為)` 補上。
- 已有的卡原本幾乎抽不到更高稀有度（9 萬張出現 0 次），改為每次抽卡有 `UPODDS`（25%）的機率把第三張換成升級版。模擬結果見第 7 節：沒有變簡單，慢手略難一點。
- 變數名稱偏短，`update()` 很長。重構請一次一小段，每段都跑測試與模擬。

## 9. 使用者偏好

- 使用台灣繁體中文溝通。
- 回答要有依據；沒驗證過的事直接說沒驗證，不要猜。
- 手機與桌面都要好用。改介面後，至少看 390×844、1280×640、1920×1080 三種尺寸。

## 10. 和線上版的關係

這份原始碼由線上版 `index.html` 拆分並重新排版而成。JavaScript 壓縮後逐字相同，HTML 相同，CSS 只差自訂變數值前與 `calc()` 乘號兩側的空白，不影響效果。

本機修改不會自動更新 Claude 上的 artifact，兩邊從此各自獨立。
