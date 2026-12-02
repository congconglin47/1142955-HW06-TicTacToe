# HW06-1142955-程琮霖

井字棋（Tic-Tac-Toe）網頁作業。玩家使用 **X 先手**，電腦使用 **O 後手**；電腦以 Minimax 選擇最佳走法，確保不敗。

GitHub 儲存庫：[1142955-HW06-TicTacToe](https://github.com/congconglin47/1142955-HW06-TicTacToe)。

遊戲網站：[立即遊玩](https://congconglin47.github.io/1142955-HW06-TicTacToe/)。

![網站截圖](docs/gameplay.jpg)

## 執行方式

直接以瀏覽器開啟 `index.html` 即可遊玩，不需要安裝套件或連線到後端。

若電腦已安裝 Node.js，也可啟動本機預覽：

```sh
npm run dev
```

在瀏覽器開啟終端機顯示的本機網址。

## 遊戲規則與操作

- 點選空格放置 X，電腦隨後放置 O。
- 橫向、直向或斜向連成三個相同符號即獲勝；九格填滿且無人連線則和局。
- 「悔棋」可退回上一個玩家與電腦回合；電腦思考期間悔棋則取消本次玩家落子。
- 可重新開局、查看落子紀錄，以及切換音效。
- 戰績儲存於目前瀏覽器的本機儲存空間。

## 電腦不敗的設計

Minimax 會模擬後續合法走法，假設雙方都選擇對自己最有利的行動，計算每個候選位置的結果。電腦優先取得勝利，其次確保和局，並以搜尋深度評分，選擇較快獲勝的路徑。

若多個位置具有相同最佳分數，電腦會從中隨機選擇，增加對局變化。隨機性只影響同分的最佳走法，不會降低不敗保證。玩家採取最佳策略時可以逼和。

## 動態與介面

- 以方格筆記紙為主題，藍色筆畫構成連續的九宮格，搭配紅色 X 與藍色 O。
- 標題使用「霞鶩文楷 TC」（LXGW WenKai TC），內文使用 Noto Sans TC；電腦版左側下棋、右側呈現戰績、規則與落子紀錄，手機版先呈現棋盤，再排列筆記內容。
- SVG 棋子繪製動畫、空格落子預覽與電腦思考狀態。
- 連線勝利效果與即時回合提示。
- 落子紀錄、悔棋、重新開局及可切換音效。
- 響應式版面、鍵盤操作支援，以及減少動態效果偏好設定。

視覺設計參考 [Anthropic frontend-design 技能](https://github.com/anthropics/skills/tree/main/skills/frontend-design)，以紙上井字棋的使用情境決定字體、配色與版面。此技能僅用於設計工作，遊戲執行無須安裝任何套件。

## 測試

需要 Node.js，無須安裝第三方測試套件：

```sh
npm test
```

測試涵蓋電腦立即取勝、阻擋玩家連線、終局與輸入處理，並完整遍歷玩家的合法走法及電腦回傳的最佳走法，檢查玩家無法戰勝電腦。完整檢查 1,914 種可達棋盤與 1,424 個最佳電腦分支，玩家勝局為 0。另外測試悔棋、重新開始的計時取消、計分回復與儲存失敗，共 15 項測試。

若沒有 npm 指令，可以直接執行 `node scripts/serve.cjs` 預覽、`node --test tests/*.test.cjs` 測試。

## 檔案結構

```text
index.html          網頁內容
css/style.css       視覺樣式與動畫
js/engine.js        棋局判定與 Minimax 演算法
js/app.js           互動、音效與戰績
assets/favicon.svg  網站圖示
scripts/serve.cjs   本機預覽伺服器
tests/ai.test.cjs   電腦不敗測試
tests/app.test.cjs  遊戲互動與計分測試
SUBMISSION.txt      作業繳交格式
```

## 發布至 GitHub Pages

1. 建立 GitHub 儲存庫，將本專案檔案推送至 `main` 分支，讓 `index.html` 位於儲存庫根目錄。
2. 開啟儲存庫的 **Settings → Pages**。
3. 在 **Build and deployment** 選擇 **Deploy from a branch**。
4. 選擇 **main** 分支與 **/(root)** 目錄，按下 **Save**。
5. 等待部署成功後，複製 Pages 顯示的網站網址，將網址及網站截圖放入繳交內容。

本專案為靜態網站，GitHub Pages 不需要額外的建置步驟。目前已使用 `main` 分支的根目錄發布。
