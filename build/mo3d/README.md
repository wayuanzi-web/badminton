# 3D 動作示範影片的產生工具

App 裡每個動作的示範影片（`mo3d/` 資料夾）都由這裡的程式產生，App 本身只播放影片。

## 人體資料

BodyParts3D, © The Database Center for Life Science, CC BY 4.0
（https://creativecommons.org/licenses/by/4.0/，資料：https://dbarchive.biosciencedbc.jp/en/bodyparts3d/）
經 Human Atlas 與 Dagno 整理成 npm 套件 `@dagno/anatomy-model` 0.1.2。
模型檔很大（約 34MB），沒有放進 repo：用 `npm pack @dagno/anatomy-model@0.1.2` 下載後解開，
把 `package/model` 放到這個資料夾的 `model/`（或用環境變數 `BODYPARTS_MODEL` 指定位置）。只讀資料檔，不執行套件裡的程式。

## 需要的工具

- Node.js 20 以上（只用內建模組，不用另外安裝套件）
- ffmpeg，要有 libx264 和 libvpx-vp9（輸出 mp4、webm）
- `build/anat3d/select.py` 先跑一次，產生 `select.json`（Python 3、numpy、Pillow）

## 路徑

所有路徑都相對於這個資料夾，不寫死在程式裡：
`model/`（人體資料，可用 `BODYPARTS_MODEL` 改）、`cache/`（mesh、權重，可用 `MO3D_CACHE` 改）、
`../anat3d/select.json`、App 原始碼 `../../src/`（可用 `BMT_SRC` 改）。`model/`、`cache/`、影片輸出都不進 repo。

## 流程

1. `node mesh.cjs`：選出肌肉和骨頭，頭、手、腳換成皮膚，軀幹內側補一層往內推的皮膚（模型缺腹直肌和背闊肌）。
2. `node joints.cjs`：從骨頭網格估計關節中心（股骨頭、肱骨頭用球面擬合）。
3. `node weights.cjs`：依部位名稱分成軀幹、左右手、左右腳，再沿著骨頭方向在關節處平滑分配權重，最後在同一組內做體素模糊。
4. `pose.cjs`：姿勢 → 每根骨頭的旋轉（手、腳可以用目標位置反解；肩胛會跟著手臂抬起）。
5. `acts1.cjs`～`acts3.cjs`：每個動作的關鍵姿勢、秒數和提示字。
6. `render.cjs`：蒙皮、透視投影、z-buffer，著色和肌肉位置圖一樣（漫射、高光、環境遮蔽、交界暗線、肌纖維），加上地面陰影和目標肌群的紅色。
   - 內層（補背闊肌、腹直肌的那層皮膚）只畫在身體輪廓裡面，邊緣先模糊再取半，手舉高時腋下、背側不會露出鋸齒破片。
   - 步法和場上擊球（`acts3.cjs` 的 `go()`）用跟拍：鏡頭跟著骨盆平滑移動，距離逐段計算，平常人放大、跳起揮拍時拉遠；步法地上標出中心和六個點。
7. `node runall.cjs <第幾個> <共幾個>`：分成幾個程序一起渲染，每個動作輸出 mp4、webm 和封面 jpg。
8. `node gen_js.cjs`：產生 `src/data-mo3d.js`（影片長度、提示字時間）。

預覽：`./psheet.sh out.png 動作代碼…` 每個動作抽 4 格。

## 補皮層的破片處理（2026-12-23 修正）

腰側本來就只有補皮（900002–900006）、沒有肌肉，不能用「離肌肉多遠」來判斷破片。現在的做法：
把肌肉＋看得到的補皮當成身體輪廓，做一次「先縮再放」（寬度約 5 公分，`MO3D_OPM`），
只有寬度不到這個的細長補皮會被拿掉，腰側大片照畫。`MO3D_UV=old` 可以看修正前的樣子，`MO3D_DBG=1` 把補皮塗成藍色。

鏡頭：只有步法類（`goFw`、`goT`）跟拍；原地擊球（`go`）用固定鏡頭，不然人會變小。

## 腋下皺摺與前鋸肌（2026-12-23 第三輪）

背側的白色鋸齒不是骨頭，是腋下一片外層皮膚皺摺（靜止姿勢時被手臂蓋住），手一舉高就翻出來。
現在依每個像素的靜止位置用平滑曲線切掉（`MO3D_XA` 0.15 m、`MO3D_YA` 1.04 m），肩後上方一小塊也一起切。
合併後再做三件事：輪廓先縮再放 3 cm 清掉補皮和前鋸肌的細條（`MO3D_OPM2`）；皮膚蓋肌肉的邊模糊取半變圓滑（`MO3D_ESM`，中線不做）；
側面前鋸肌之間露出的肋骨、肋間肌用旁邊皮膚的深度和法向量補平（`MO3D_CLM`）。`MO3D_DBG2=1` 會把輪廓線標紅、補的區域標綠。
