# 口袋熱能工廠 MVP Demo

手機直向優先的自動化工廠遊戲，以原生 HTML、CSS、JavaScript 製作，無須安裝套件。

## 本機啟動

在此目錄執行 `node server.mjs`，開啟 http://localhost:4173 。同一區域網路的手機可使用電腦的區網 IP 加上 `:4173` 連線；主機防火牆需允許該連線。瀏覽器必須從 HTTP／HTTPS 開啟，不使用 file 協定。

## 上傳 GitHub 與發布試玩

本專案已有本地 Git 歷史，主要分支為 `main`。上傳整個專案即可保留原始碼、測試與部署設定；GitHub Pages 只會發布 `dist` 中的遊戲檔案。

1. 在 GitHub 建立名為 `pocket-heatworks` 的空白儲存庫。使用免費 Pages 時選擇 Public；建立時不勾選 README、授權或 gitignore，以便直接推送既有歷史。
2. 在 PowerShell 切換至此專案，將下列 `YOUR_USERNAME` 替換為自己的 GitHub 帳號後執行：

   ```powershell
   Set-Location 'D:\project\worldbuilding\pocket-heatworks'
   git remote add origin https://github.com/YOUR_USERNAME/pocket-heatworks.git
   git push -u origin main
   ```

3. 在 GitHub 儲存庫進入 **Settings → Pages → Build and deployment → Source**，選擇 **GitHub Actions**。
4. 進入 **Actions → Test and deploy game to GitHub Pages → Run workflow**，選擇 `main` 並執行。首次推送若已成功部署，無須再手動執行。
5. 工作流程完成後，從部署工作的 `github-pages` 連結或 Settings → Pages 開啟遊戲。網址通常為 `https://YOUR_USERNAME.github.io/pocket-heatworks/`。

`.github/workflows/pages.yml` 會先檢查 JavaScript 語法並執行測試，再發布 `dist`。不需要安裝專案依賴。部署設定採用 [GitHub 官方靜態網站工作流程](https://github.com/actions/starter-workflows/blob/main/pages/static.yml)，並加入本遊戲的檢查步驟。

後續更新時，在此專案執行：

```powershell
git add .
git commit -m "Update game"
git push
```

推送至 `main` 會觸發重新測試與部署。`.openai/hosting.json` 是原有 Sites 版本的識別設定，GitHub Pages 工作流程不使用它。遊戲存檔仍保存在玩家的瀏覽器，不會上傳至 GitHub。

## 操作

- 開局產線自動出貨，累積 5 零件後領取訂單，獲得研究點並解鎖熱能發電。
- 建造：選設備，點空白格預覽，按放置。輸送帶可拖曳規劃路徑，確認後批次鋪設。
- 點設備可旋轉、移動及拆除。物料由箭頭方向出貨，加工設備從相反方向進料。
- 研究支線：將最後一格輸送帶轉向南方，在其下方放置朝南的研究室。
- 熱能：左下礦點採集燃料，輸送至熱源。四格布局為「冷卻塔、換熱機／換熱機、熱源」，彼此正交相鄰。
- 手機單指移動畫面、雙指縮放。建造輸送帶時用雙指移動地圖，或先取消建造模式。
- 桌面滾輪縮放；R 旋轉、Space 暫停、Esc 取消；地圖取得焦點後可用方向鍵與 Enter 操作。
- 設定提供存檔匯出匯入、布局快照與重新開始。庫存物料在拆除／還原布局後進入回收庫，可在倉庫領回。

## 已實作

十種設備、礦石到工業零件的生產鏈、真實逐格物流、熱源與共享冷卻、熱量圖、安全降載、五項可購買科技、兩段土地擴建、十筆訂單、供電站終局、建造撤銷、IndexedDB 存檔與 localStorage 備援，以及最多八小時離線重播。

離線與前景使用同一個 1 秒邏輯核心。長時間結算使用 Worker。在線速度可切換 1×／3×，離線使用 1×；暫停不產生離線收益。

為讓能源循環易於理解並避免冷卻與發電互相依賴，這版冷卻塔的輔助用電保留給太陽能供應，熱能電力再供應其餘設備。太陽能不足時冷卻能力按比例下降。平台內至少保留一片太陽能板。

## 驗證

`node --test tests/*.test.mjs`

`node --check dist/app.js`

測試涵蓋實際出貨、研究支線、物流守恆、熱量與冷卻上限、缺電、復原、離線一致性、布局還原與存檔輸入驗證。Node 基準測試無法替代實機效能與觸控驗證。

## 檔案

- `dist/engine.js`：不依賴 DOM 的確定性模擬、建造、研究及存檔驗證。
- `dist/app.js`：操作、Canvas 視圖、模態視窗、離線交接。
- `dist/art.js`：程式繪製的設備圖像與 SVG 圖示。
- `dist/storage.js`：IndexedDB 雙快照與 localStorage 備援。
- `dist/offline-worker.js`：背景離線模擬。
- `server.mjs`：不需依賴套件的本機 HTTP 伺服器。

## 後續範圍

這是可玩的第一版 Demo，尚未涵蓋完整企劃的七節點教學、設備五級升級、PWA 資源離線快取、音效、局部藍圖與雲端存檔。離線報告目前提供總產出與結算後的設備狀態，尚未紀錄第一次停產發生的確切時間。
