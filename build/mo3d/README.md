# 3D 動作示範影片的產生工具

App 裡每個動作的示範影片（`mo3d/` 資料夾）都由這裡的程式產生，App 本身只播放影片。

## 人體資料

BodyParts3D, © The Database Center for Life Science, CC BY 4.0
（https://creativecommons.org/licenses/by/4.0/，資料：https://dbarchive.biosciencedbc.jp/en/bodyparts3d/）
經 Human Atlas 與 Dagno 整理成 npm 套件 `@dagno/anatomy-model` 0.1.2。
模型檔很大（約 34MB），沒有放進 repo：用 `npm pack @dagno/anatomy-model@0.1.2` 下載後解開，
把 `package/model` 放到 `mesh.cjs`、`joints.cjs` 裡寫的 `MD` 路徑。只讀資料檔，不執行套件裡的程式。

## 流程

1. `node mesh.cjs`：選出肌肉和骨頭，頭、手、腳換成皮膚，軀幹內側補一層往內推的皮膚（模型缺腹直肌和背闊肌）。
2. `node joints.cjs`：從骨頭網格估計關節中心（股骨頭、肱骨頭用球面擬合）。
3. `node weights.cjs`：依部位名稱分成軀幹、左右手、左右腳，再沿著骨頭方向在關節處平滑分配權重，最後在同一組內做體素模糊。
4. `pose.cjs`：姿勢 → 每根骨頭的旋轉（手、腳可以用目標位置反解；肩胛會跟著手臂抬起）。
5. `acts1.cjs`～`acts3.cjs`：每個動作的關鍵姿勢、秒數和提示字。
6. `render.cjs`：蒙皮、透視投影、z-buffer，著色和肌肉位置圖一樣（漫射、高光、環境遮蔽、交界暗線、肌纖維），加上地面陰影和目標肌群的紅色。
7. `node runall.cjs <第幾個> <共幾個>`：分成幾個程序一起渲染，每個動作輸出 mp4、webm 和封面 jpg。
8. `node gen_js.cjs`：產生 `src/data-mo3d.js`（影片長度、提示字時間）。

預覽：`./psheet.sh out.png 動作代碼…` 每個動作抽 4 格。
