# 同步伺服器

《雪原食堂》的雲端存檔，用 Cloudflare Workers 與 D1，維持免費方案。需要 Node.js 22.19 以上。

## 本機

```bash
npm install
npm test             # 端點測試，不需要 wrangler
npm run db:local     # 建立本機資料庫，只需一次
npm run dev          # http://localhost:8787
node test/smoke.mjs  # 另開視窗，對執行中的伺服器走一遍
```

遊戲要從 `http://localhost:埠號` 開啟（`npm run serve`），才會連到本機伺服器；直接開啟檔案不會連線。

## 部署

已部署到 `https://snow-diner-sync.lancepokaiwang.workers.dev`。程式有修改時，跑完 `npm test` 後執行第 5 和第 7 步。以下是從頭部署的步驟。

1. 註冊 Cloudflare，在自己的終端機執行 `npx wrangler login`。不要把密碼或金鑰貼給 AI。`workers.dev` 子網域預設可能取自信箱名稱，而且會公開，部署前先改掉。
2. `npx wrangler d1 create snow-diner`，把得到的 `database_id` 填進 `wrangler.jsonc`。
3. `npx wrangler d1 execute snow-diner --remote --file schema.sql`
4. 把正式網站的來源填進 `ORIGINS`，例如 `https://帳號.github.io`（不含路徑）。
5. `npx wrangler deploy`。若免費方案不接受 `ratelimits`，刪掉該設定再部署。
6. 把得到的網址填進 `src/js/01-settings.js` 的 `CLOUD_API`，重新建置遊戲。
7. 新子網域的 HTTPS 憑證可能要等幾分鐘。`node test/smoke.mjs https://得到的網址` 確認正常，結束時會刪除測試存檔。

公開遊戲前，先完成 `HANDOFF.md` 第 8 節 B，尤其是 `window.__game` 的 `eval`。
