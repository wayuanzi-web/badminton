import json, re, subprocess, base64, numpy as np
OUT = 'full4'
from PIL import Image
import shade as SH, shade4 as S4, regions as RG
M = '/tmp/bp3d_dl/x/package/model'
P = SH.P
out = {}
for v in ('f', 'b'):
    rgb, cov, i, kind = S4.shade4(v)
    H, W = i.shape
    vis = np.zeros((H, W), np.uint8)
    for k in np.unique(i):
        if k < 0: continue
        r = RG.vis_of(SH.NAME.get(int(k), ''))
        if r: vis[i == k] = r
    deep = np.zeros((H, W), np.uint8)
    for di, (dname, rx) in enumerate(RG.DEEP):
        if (dname == 'iliopsoas_d') != (v == 'f'): continue
        ids = [k for k, s in SH.sel.items() if re.search(rx, SH.NAME.get(k, ''), re.I)]
        json.dump([SH.sel[k] for k in ids], open('dselect.json', 'w'))
        subprocess.run(['node', 'raster.cjs', M, '.', str(H), 'd'], check=True, capture_output=True)
        di_ = np.fromfile('d' + v + '_id.i32', np.int32).reshape(H, W)
        deep[(di_ >= 0) & (deep == 0)] = di + 1
    # 豎脊肌只標下背（胸椎中段以下），上背被斜方肌蓋住的部分不標
    yrow = SH.Y1 - (np.arange(H)[:, None] + .5) / SH.S
    hi = (yrow > 1.29) * np.ones((1, W), bool)
    ev = RG.VIS.index(next(r for r in RG.VIS if r[0] == 'erector')) + 1
    ed = [r[0] for r in RG.DEEP].index('erector_d') + 1
    vis[hi & (vis == ev)] = 0; deep[hi & (deep == ed)] = 0
    # 手掌、手指不上色（只標到手腕）
    xcol = np.abs((np.arange(W)[None, :] + .5) / SH.S + SH.X0) * np.ones((H, 1))
    hand = (yrow < 0.85) & (xcol > 0.19)
    vis[hand] = 0; deep[hand] = 0
    out[v] = (rgb, cov, vis, deep)
    # 縮成一半：底圖平均，標籤取點
    img = Image.fromarray(np.dstack([rgb * 255, cov * 255]).astype(np.uint8), 'RGBA')
    import os; os.makedirs(OUT, exist_ok=True)
    img.save(OUT + '/out_' + v + '.webp', 'WEBP', quality=86, method=6)
    Image.fromarray(np.dstack([vis, deep, np.zeros((H, W), np.uint8)]), 'RGB').save(OUT + '/out_' + v + '_lab.png', optimize=True)
    h2 = H // 2; w2 = W // 2
    img = img.resize((w2, h2), Image.LANCZOS)
    pass
    lab = np.dstack([vis[1::2, 1::2][:h2, :w2], deep[1::2, 1::2][:h2, :w2], np.zeros((h2, w2), np.uint8)])
    pass
    print(v, w2, h2)
import shutil
json.dump({'vis': [r[0] for r in RG.VIS], 'deep': [r[0] for r in RG.DEEP]}, open('out_regions.json', 'w'))

shutil.copy('out_regions.json', OUT + '/out_regions.json')
