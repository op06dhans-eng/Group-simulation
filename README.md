# 淡水河口：紅藍對抗

十回合的六角格兵棋推演體驗遊戲，教學與活動用。雙方是不具名的紅軍（攻方）與藍軍（守方），情境為假想。

- 直接開啟 `index.html` 就能玩（單一檔案，不需要安裝任何東西）。
- 模式：一個人對電腦（當藍軍或紅軍）、兩組在同一台裝置輪流、看電腦示範。
- 連線對抗：主選單按「連線對抗：老師開房間」，畫面會出現紅、藍兩個 QR 碼；兩組各用一台裝置掃碼加入，老師的畫面負責結算，適合投影。
- 連線設定在 `config.js`（沿用 drone-swarm-class 專案，資料放在 `hong/TS1_房號/` 底下）。把內容改成 `window.FIREBASE_CONFIG = null;` 就只剩單機模式。
- 網址後面加 `?be=local` 可以不連網路，在同一台電腦的幾個分頁之間測試連線流程。

## 檔案

| 位置 | 內容 |
| --- | --- |
| `index.html` | 打包好的遊戲，發布用 |
| `src/mapdata.js` | 地圖資料（六角格地形、橋、渡河點、底圖） |
| `src/rules.js` | 規則與結算 |
| `src/ai.js` | 電腦對手 |
| `src/view3d.js` | 立體地圖（可旋轉、縮放） |
| `src/app.js`、`src/style.css`、`src/mapstyle.css` | 操作畫面 |
| `tools/build.py` | 把 `src/` 打包成 `index.html`：`python3 tools/build.py src index.html` |
| `tools/build_map.py` | 由內政部 20 公尺數值地形資料產生 `mapdata.js` |
| `test/sim.js` | 電腦對電腦跑多局，檢查勝率：`node test/sim.js 300` |

地形底圖取自內政部 2024 年版 20 公尺數值地形模型（政府資料開放授權）。
