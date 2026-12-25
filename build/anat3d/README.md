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

## 第二版（2026-12-25）：3D 重建的健壯身形

舊版直接把 BodyParts3D 的每塊肌肉投影成圖，身形偏瘦、肌肉一片一片。第二版改在 3D 裡重建：

1. `fuse3d.cjs`：把每個部位體素化（2 mm 格子，x、y、z 三個方向的交點成對填滿、三票取二），算精確距離場，
   依部位加厚（三角肌 11 mm、胸大肌 9 mm、斜方肌 7 mm…），再用平滑聯集（4 mm）合成一個連續的身體。
   模型缺的腹直肌（8 塊加底層）、腹外斜肌、背闊肌、胸腰筋膜，用「皮膚往內縮、越靠邊縮越多」的形體補上；
   頭頸部的小凹洞（眼窩、胸骨上窩）用自己模糊後的距離場填平；喉部空的地方用皮膚內縮補起。
   `VOX=0.002 SMOOTH=3 CLOSEP=14 node fuse3d.cjs <out>`，約 3 分鐘、需要約 1 GB 記憶體。
2. `march.cjs <out> <r3d 目錄> 1600`：正交光線打距離場，輸出和 raster.cjs 同格式的深度、法向量、部位。
3. `shade4.py`：打光（不畫黑線、細白筋膜線、細長肌肉兩端白色肌腱、三層陰影、肌纖維）。
4. `build_assets4.py`：產生標籤圖（深層肌肉仍用 raster.cjs 畫）；縮成一半後用 `gen_js.py` 寫進 src/data-anat3d.js。

App 上色（src/app-anat.js 的 an3dPaint）也改了：依明暗由深紅漸變到橘，邊緣淡入，不再畫光暈；
主要部位都在上半身就只畫頭到大腿中段，都在下半身就只畫下半身。

## 第七版（2026-12-25 背面修正）
- 背面改成從正上方打光（shade4 的 lxb 預設 0），左右明暗對稱；App 上色把明暗模糊加大、拉開幅度降低（an3dPaint），紅色不再左邊深紅右邊亮橘。
- fuse3d：臀大肌、臀中肌、大腿後側、前臂另外抹平；薦骨、尾骨往內縮 8mm，臀溝上方用皮膚內縮的形體蓋起來；後腦、臀部、前臂做局部抹平（regionSmooth）。
- shade4：後頸以上的斜方肌小島算皮膚，後腦不再有耳朵形狀的輪廓。
- build_assets4 的深層標籤沿用第六版（深層標籤直接光柵化原始模型，跟 3D 重建無關）。

## 第八版（2026-12-25 臀部外緣與手腕）
- 第七版的臀部抹平延伸到外側，把很薄的髂脛束磨穿，露出股外側肌、股直肌、股骨碎片；改成只抹臀部中間（|x|<0.13、靠後）。
- 手腕外側拇長展肌斜跨的地方有個小凹洞和透光像素：shade4 只在背面那一小段把法向量、深度抹平，不畫白線、不畫肌腱白；holes.py 補手腕附近的透光小洞。試過把橈骨內縮（會穿出更大的洞）和皮膚內縮墊底（變成一塊板子），都不用。
