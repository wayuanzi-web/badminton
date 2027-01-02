# 羽球訓練手冊

羽球的 12 週訓練計畫、日常菜單、規則與知識，加上間歇計時、步法喊點、計分板和增肌訓練模式，做成可安裝的網頁 App（PWA）。不需要帳號，手機點開就能用：

**https://wayuanzi-web.github.io/badminton/**

傳給 LINE 上的球友時，網址後面加 `?openExternalBrowser=1`，連結會用手機的瀏覽器開啟（LINE 內建瀏覽器不能安裝到主畫面）。App 的設定最下面有「分享連結」，按了就是這個網址。

## 裝到手機

- **iPhone、iPad**：用 Safari 開網址，按分享鈕，選「加入主畫面」。先加到主畫面再開始設定和記錄，主畫面版本和 Safari 的資料是分開存的。
- **Android**：用 Chrome 開網址，點 App 右上角的設定，最下面有「安裝到這台裝置」。沒出現的話，用 Chrome 選單的「加到主畫面」。

裝好之後從主畫面的圖示開啟，是全螢幕，沒有網路也能用。

## 內容

- **今日**：依計畫排出當天課表，逐項打勾，完成後寫入紀錄。工具有間歇計時、步法點位（語音喊點）、計分板（21 分制與 15 分制）。語音優先用裝置上的中文語音，沒有的話用瀏覽器提供的中文語音，都沒有就改用提示音。設定裡可以把文字調成大或特大。
- **第一次打開**：回答 3 個問題（打多久了、一週能練幾天、最想進步什麼），自動排好程度和每週安排，直接給今天就能做的第一堂（入門是「第一堂 15 分」，在客廳就能做）。設定裡可以再用 3 個問題重排。
- **計畫**：12 週，基礎期、強化期、實戰期各 4 週。程度分入門、中階、進階，每週哪幾天練可以自己排。每一天可以設成休息、場上、場外或重訓。新使用者預設入門程度。「加到行事曆」會把剩下的計畫日匯出成行事曆檔（.ics），手機行事曆當天早上 8 點提醒。
- **語音帶練**：在家的課按「開始帶練」，從暖身帶到收操。報下一個動作和要點、數次數、算休息、提醒換邊，做完自動打勾；可以跳過、標「會痛」（下次會提醒）、中途關掉再接著做。次數由語音數或自己按、暖身長短、每個動作的速度都可以改。不會偵測動作做得對不對。
- **增肌**：重訓日排「增肌全身」（高腳杯深蹲、羅馬尼亞硬舉、臥推、單手划船、彎舉、過頭三頭伸展），每個動作依器材（沒有器材、背包、固定啞鈴、可調啞鈴、健身房）換做法。訓練模式一組一組帶著做：語音提示組數、休息倒數和換動作，每組記重量、次數、餘力（RIR）；下次自動建議加重或多做 1 下，連續 3 次沒進步會提醒。紀錄分頁有每個肌群的每週有效組（主力 1 組、輔助 0.5 組、餘力 4 以上和熱身組不算）。前 4 次少一組、多留一下餘力；練前檢查建議輕量時少一組，建議恢復或休息時不開放。
- **打球日**：只是去球團打球、沒人陪練的日子，上場日可以一鍵換成「今天只是去打球」：暖身、每局專心一件事、用計分板記比分、收操。休息日也有「臨時去打球」。計分板打完一局就能存成比賽紀錄。
- **菜單**：18 套日常菜單、86 個動作說明、飲食建議。每個動作有原理說明、肌肉位置對照圖（用 BodyParts3D 3D 人體模型算繪的正面、背面，主要部位紅色、協同部位淡紅色）、3D 連續動作示範影片（比賽情境 5 項沒有固定動作，沒有示範），以及一部查證過的 YouTube 示範影片（多數是繁體中文，少數是英文或簡體中文）。
- **知識**：16 篇，規則、握拍、步法、單雙打戰術、裝備、傷害預防、安全訓練的依據、找球友。
- **紀錄**：每週訓練時間（場上、場外、重訓）、8 項檢測的進步對照、備份與還原。紀錄頁有「分享成績卡」，把這週的次數和分鐘、近 8 週長條、連續週數、累計時數、段位和進步最多的檢測項目畫成一張圖，先預覽再分享到 LINE 或社群（不含體重、健康資料）。超過 7 天沒備份，今日頁會提醒一次；手機上可以用分享選單把備份檔存到雲端硬碟或傳給自己。
- **闖關**：經驗值、10 個段位、13 個徽章、5 個新手任務。只獎勵照計畫、有暖身、有聽身體的訓練：一天最多算一堂，多練、練更累不會多拿分；練前自我檢查建議減量或休息，照做也有分。另有健康自評（本 App 自己撰寫的 8 題，不是醫療診斷，也不是正式量表）和訓練負荷提醒（分鐘 × 自覺強度，與前四週平均比較）。每一條規則的根據寫在知識的「安全訓練的依據」。

## 資料存在哪裡

設定、打勾、訓練紀錄只存在那台裝置的瀏覽器（或主畫面 App）裡，不會上傳。換裝置用「紀錄」分頁的備份與還原。

匿名瀏覽統計：repo 根目錄的 `analytics.json`（`{"cfToken": "…"}`）有 Cloudflare Web Analytics 的 token 時，網站版會載入 Cloudflare 的統計程式，只算瀏覽次數，不用 cookie、不送任何訓練資料；CSP 只多開 static.cloudflareinsights.com 和 cloudflareinsights.com。拿掉這個檔案再建置就關閉。

離線時：App 本身、課表、文字說明都能用；3D 示範影片看過的那幾支會存在裝置上，沒看過的要有網路，沒網路時改顯示平面示範動畫（只有 24 個肌力動作有），其他動作就不顯示示範。

這個網址和同帳號的其他 GitHub Pages 網站（`wayuanzi-web.github.io/…`）共用同一個網域的瀏覽器儲存空間，別的網站清掉整個網域的 `localStorage` 時，這裡的也會被清掉。所以 App 每次存檔都在 IndexedDB 另放一份，開啟時發現 `localStorage` 空了就自動還原。這只防得了同網域其他網站的清除；在瀏覽器設定裡清除網站資料、或移除主畫面的 App，兩份都會消失，所以偶爾還是備份一次。

## 檔案

| 路徑 | 內容 |
| --- | --- |
| `index.html` `sw.js` `manifest.webmanifest` | 上線的網頁 App，由建置腳本產生，不要直接改 |
| `icon-*.png` `apple-touch-icon.png` `og.png` | App 圖示與連結預覽圖 |
| `src/data-plan.js` | 課表、12 週計畫、日常菜單、檢測項目 |
| `src/data-ex.js` | 動作庫：86 個動作的說明、要點、常見錯誤、影片搜尋字 |
| `src/data-anat.js` | 每個動作的原理說明，以及主要、協同用到的肌肉部位 |
| `src/data-video.js` | 每個動作一部查證過的 YouTube 示範影片（標題、頻道、長度） |
| `src/data-anat3d.js` | 肌肉位置圖：BodyParts3D 模型算繪的正面、背面人體與各肌群的位置（產生腳本在 `build/anat3d/`） |
| `src/data-mo3d.js` `mo3d/` | 3D 動作示範影片（83 支 mp4、webm 與封面）和每支影片的提示字時間點（產生器在 `build/mo3d/`，說明見那裡的 README） |
| `src/app-anat.js` | 動作說明裡的肌肉位置對照圖（正面、背面 SVG）與示範影片卡 |
| `src/data-motion.js` | 動作示範動畫的關鍵姿勢（24 個肌力、增肌、爆發動作），本專案自繪；膝蓋與手肘用兩段式反向運動學計算 |
| `src/app-motion.js` | 動作示範：有 3D 影片就播影片（可暫停，提示字跟著動作換），沒有或載入失敗時改畫平面立體人形；系統設定減少動態時預設不播放 |
| `src/data-learn.js` | 知識文章與飲食文章 |
| `src/logic.js` | 純邏輯：日期、排課、份量、計時序列、計分、統計、資料清洗 |
| `src/data-hyper.js` | 增肌的純邏輯：動作與器材做法、每次的組數、有效組與每週組數帳、加重建議、紀錄清洗 |
| `src/game.js` | 闖關的純邏輯：經驗值、段位、徽章、新手任務、練前檢查判斷、訓練負荷提醒 |
| `src/app-game.js` | 闖關的畫面：今日的段位卡、練前檢查、健康自評、闖關面板 |
| `src/app-hyper.js` | 增肌的畫面：今日的入口、訓練模式、紀錄分頁的週帳 |
| `src/app-onboard.js` | 新手引導：3 個問題排計畫、第一堂 |
| `src/app-share.js` | 成績分享卡（畫成圖片，預覽後分享或下載） |
| `src/app-terms.js` | 術語說明：畫面上第一次出現的術語加虛線，點一下看解釋 |
| `src/learn.css` | 知識文章網頁版（`learn/`）的版面；建置時從 `src/data-learn.js` 產生每個主題一頁、目錄頁和 `sitemap.xml`，給搜尋引擎收錄、也方便傳連結給球友 |
| `src/legal.html` | 隱私政策、使用條款、免責聲明（建置成 `legal.html`） |
| `.github/workflows/test.yml` | 每次推送自動重新建置並跑測試 |
| `src/guide.js` `src/guide-plan.js` `src/app-coach.js` | 語音帶練：流程引擎、把課表排成步驟（一下幾秒、休息、換邊的規則都在這裡）、畫面 |
| `src/data-voice.js` `voice/` | 帶練語音的清單和錄音檔；改了帶練的句子就要重錄 |
| `build/voice/` `.github/workflows/voice.yml` | 錄語音：推到 `voice-` 開頭的分支會在 GitHub 上錄缺的句子並放回分支，再跑 `node build/voice/make.mjs bz2` 更新清單 |
| `src/app-*.js` `src/styles.css` `src/body.html` | 畫面、工具、操作處理、樣式 |
| `build.mjs` | 建置腳本 |
| `build/` | 內嵌的數字字型（Barlow Condensed 子集，授權見 `build/fonts/OFL.txt`）、圖示與預覽圖的產生腳本 |
| `test/` | 測試 |

## 修改與上線

```
node build.mjs --site .     # 重新產生 index.html、sw.js、manifest.webmanifest
git add -A && git commit -m "..." && git push
```

GitHub Pages 從 `main` 分支根目錄發布，推上去約一分鐘後生效。App 每次回到前景（最多每 10 分鐘一次）和每 30 分鐘會檢查新版；下載好之後畫面上方出現「有新版本」，沒在訓練時切回 App 會直接換新。紀錄不受影響。

改內容時：

- 份量寫法在 `src/data-plan.js` 開頭：`M(分鐘)`、`S(組, 次)`、`H(組, 秒)`、`I(動, 休, 回, 組)`、`C(間隔, 點數, 組)`、`T(文字)`。陣列是 `[入門, 中階, 進階]`。
- 段落加 `fix: 1` 表示不隨每週負荷增減（暖身、收操、比賽、跳躍）。
- 項目加 `lv: 1` 表示中階以上才出現，`mx: 0` 表示只有入門出現。
- 建置時會檢查每個課表引用的動作是否存在，每個動作都要有原理、肌肉部位和示範影片，有錯會直接失敗。
- 圖示要重畫才執行 `node build/icons.cjs`（需要 `sharp`），再把 `out/site/` 裡的四張 PNG 複製到根目錄。
- 連結預覽圖要重畫才執行 `node build/og.cjs`（需要 `playwright` 和繁體中文字型），直接輸出根目錄的 `og.png`。
- 公開網址寫在 `package.json` 的 `homepage`，建置時用來產生連結預覽的標籤；搬家時改這裡，或用 `--url` 指定。

建置同時會產生：

- `out/site/`：同一份網頁 App，另外帶一個 `_headers`（安全標頭，Cloudflare 會讀）。要放到別的靜態空間時用這個資料夾。
- `out/artifact/badminton-handbook.html`：發布成 Claude Artifact 用的片段。

## 離線與更新的做法

- `sw.js` 安裝時把頁面、manifest、四張圖示存進快取。之後一律先回快取，同時在背景向主機要新的存起來，所以球館訊號很差時也是立刻開啟。
- 快取名稱帶內容雜湊。內容一變，`sw.js` 跟著變，瀏覽器會裝新的、刪掉舊快取。
- 只處理自己的檔案、只清自己的快取（名稱以 `badminton-handbook-` 開頭），不影響同網域的其他網站。
- 資料存在 `localStorage` 的 `badminton-handbook-v1`，另一份在 IndexedDB 的 `badminton-handbook` 資料庫。讀進來的資料（含貼上的備份、第二份備份）一律經過 `normalize()` 逐欄清洗；畫面輸出一律跳脫。
- 頁面用 `<meta>` 設了內容安全政策：只能載入和連線到自己的網址，唯一例外是匿名瀏覽統計用的 Cloudflare 兩個網域（拿掉 `analytics.json` 就完全不連外）。連出去的連結不帶來源網址。網站開放搜尋引擎收錄（有 `sitemap.xml`），裡面沒有任何使用者資料。

## 測試

```
node test/logic.test.mjs                      # 排課、份量、計分引擎、資料清洗、訓練安全
NODE_PATH=<含 playwright 的 node_modules> node test/regress.cjs     # 修過的問題：紀錄不遺失、返回手勢、比分接續、離線文章（CI 也跑）
node test/contrast.mjs                        # 文字與控制項對比
npm ci --prefix test/ui && node test/ui/run.cjs   # 介面流程（jsdom，14 支），CI 也跑這組
NODE_PATH=<含 playwright 的 node_modules> node test/flows.cjs       # 主要操作流程
NODE_PATH=... node test/hardening.cjs         # 惡意備份、錯誤資料、鍵盤、窄螢幕
NODE_PATH=... node test/site.cjs              # 獨立版：離線、manifest、下載備份（先在 out/site 開 http.server 8765）
NODE_PATH=... node test/pwa.cjs [網址]        # 可安裝性、離線、訊號差、更新、子資料夾、安裝入口、分享、第二份備份、安全政策
                                              # 自帶測試主機；加上網址會另外檢查那個真正的主機
```

測試時可用 `window.__BMT_NOW__ = 'YYYY-MM-DD'` 指定今天的日期。

## 會過期的內容

- 計分制度：世界羽聯自 2027-01-04 起以 15 分制為標準計分制（`src/data-learn.js` 的規則文章；計分板用哪一種在設定裡切換）。規則查核日期 2026-10-04。
- 訓練、飲食、傷害處理的內容是一般性建議，不能取代教練、醫師或營養師的評估。

## 授權與來源

- 3D 人體、肌肉圖與動作示範：BodyParts3D, © The Database Center for Life Science（DBCLS），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本專案加上骨架、姿勢、上色並算繪成圖片與影片，是改作的版本。
- 數字字型：Barlow Condensed，SIL Open Font License 1.1（`build/fonts/OFL.txt`）。
- 帶練語音（`voice/`）：電腦合成的聲音，用 [BreezyVoice](https://github.com/mtkresearch/BreezyVoice)（MediaTek Research，Apache License 2.0，部分源自 CosyVoice）產生，不是真人錄音。聲音的範本是 [Common Voice](https://commonvoice.mozilla.org/zh-TW) 台灣志工捐出的錄音（CC0），由 `build/voice/ref.py` 從公開資料集組出來，不放在 repo 裡。
- YouTube 示範影片只放連結，影片屬於各頻道作者。
- App 內的「設定 → 授權與來源」列出同樣的內容。
