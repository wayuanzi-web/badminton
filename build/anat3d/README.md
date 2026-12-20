# 寫實人體肌肉圖的產生工具

來源：BodyParts3D, © The Database Center for Life Science, CC BY 4.0
（https://dbarchive.biosciencedbc.jp/en/bodyparts3d/），經 Human Atlas 與 Dagno 整理成 npm 套件 `@dagno/anatomy-model` 0.1.2。

步驟（模型解壓在 /tmp/bp3d_dl/x/package/model）：

1. `npm pack @dagno/anatomy-model --ignore-scripts`，解壓。只讀資料檔，不執行套件內容。
2. `python3 select.py`：選出肌肉、骨頭、皮膚（頭、手、腳）和補層。
3. `node raster.cjs <model> . 1600`、`node raster.cjs <model> . 1600 p`、`node raster.cjs <model> . 1600 k`：正交投影成 z-buffer。
4. `python3 build_assets.py`：打光、縫隙陰影、肌纖維紋理，輸出底圖（WebP）和標籤圖（PNG）。
5. `python3 gen_js.py`：寫成 `src/data-anat3d.js`。
6. `python3 comp.py`：模擬上色，檢查用。

模型缺腹直肌和背闊肌，用該處皮膚表面往內推補上（shade.py 的 RECT、ABD、LAT、FAS 多邊形）。
