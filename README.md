# 雪原食堂 Snowfield Diner

切大魚、煮熱湯，餵飽整片雪原。

把社群廣告裡常見的「假玩法」做成真的能玩的 3D 經營小遊戲。打開網頁就能玩，不用安裝，手機和電腦都可以。

### [▶ 開始遊玩](https://lancepokaiwang.github.io/snow-diner/)

![遊玩畫面：輸送帶上的鋸子切著大魚，廚師在木棧板上煮湯，前方擠滿排隊的雪人](docs/images/play.jpg)

*A browser-based 3D diner game built with Three.js and vanilla JavaScript. Saw giant fish, cook soup, and feed a crowd of snowmen. Playable in English and Traditional Chinese.*

## 玩法

取肉 → 下鍋 → 端湯 → 上菜 → 收錢 → 買設備

- **7 天挑戰**：每天要達成營收目標，打烊後挑一張強化卡。撐到第 7 天，打倒魚王。
- **自由經營**：沒有時間壓力，慢慢擴建營地。

內容包括 120 張強化卡、6 種難度、4 位店主、47 項成就，還有暴風雪、佔住櫃台的海豹、偷湯的雪狐等 8 種突發事件。每天打烊後可以從兩種明天中選一種，風險越高獎勵越好。通關後可以繼續無盡營業。

## 操作

| | 手機 | 電腦 |
|---|---|---|
| 移動 | 拖曳螢幕任何地方 | `WASD`、方向鍵，或按住滑鼠拖曳 |
| 拿取、放下 | 靠近白框 | 同左 |
| 購買設備 | 停在黃框上 | 同左 |
| 升級商店 | 右上角按鈕 | `B` |
| 目前效果 | 右上角倍率 | `Tab` |
| 緊急處理 | 畫面上的按鈕 | `E` |
| 選卡、重抽 | 點選 | `1`～`3`、`R` |
| 選單 | 右上角按鈕 | `Esc` |

進度存在瀏覽器裡。要換裝置時，到「設定 → 存檔與同步」：

- **雲端同步**：按「開始雲端同步」，再到另一台裝置輸入配對碼，之後自動同步。不必註冊帳號；沒按就不會上傳任何資料。
- **存檔碼**：手動複製、貼上，不經過網路。

## 技術

- **Three.js r160 ＋ 原生 JavaScript**，沒有使用框架。
- **模型全部由程式產生**，沒有外部模型或貼圖檔。
- **音樂與音效用 Web Audio 即時合成**，沒有音檔。
- **畫質會依裝置效能自動調整**。
- **平衡測試機器人**：自動跑完整場挑戰，用來比較數值修改前後的差異。
- **跨裝置同步**：Cloudflare Workers ＋ D1，用配對碼連接裝置。伺服器只存金鑰的雜湊。

## 本機開發

需要 Node.js 18 以上。

```bash
npm install
npm run build    # 產生 dist/，用瀏覽器開啟 dist/index.html
npm run serve    # 或啟動本機伺服器
```

瀏覽器測試另外需要 Python 3：

```bash
pip install -r requirements.txt
playwright install chromium
npm test         # 全部瀏覽器測試，需要好幾分鐘，很吃 CPU
npm run test:unit
```

只修改 `src/`，`dist/` 由建置產生。架構、規則和測試方式寫在 [HANDOFF.md](HANDOFF.md)，同步伺服器見 [server/README.md](server/README.md)。

這個專案在 AI 協助下開發。

## 授權

[PolyForm Noncommercial 1.0.0](LICENSE)：可以使用、修改和散布，但不可商用。

遊戲使用的 [Three.js](https://threejs.org/) 採 MIT 授權。
