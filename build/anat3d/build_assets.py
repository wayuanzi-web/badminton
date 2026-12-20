import json, re, subprocess, base64, numpy as np
from PIL import Image
import shade as SH, regions as RG
M = '/tmp/bp3d_dl/x/package/model'
P = SH.P
out = {}
for v in ('f', 'b'):
    rgb, cov, i, kind = SH.shade(v)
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
    out[v] = (rgb, cov, vis, deep)
    # 縮成一半：底圖平均，標籤取點
    img = Image.fromarray(np.dstack([rgb * 255, cov * 255]).astype(np.uint8), 'RGBA')
    h2 = H // 2; w2 = W // 2
    img = img.resize((w2, h2), Image.LANCZOS)
    img.save('out_' + v + '.webp', 'WEBP', quality=82, method=6)
    lab = np.dstack([vis[1::2, 1::2][:h2, :w2], deep[1::2, 1::2][:h2, :w2], np.zeros((h2, w2), np.uint8)])
    Image.fromarray(lab, 'RGB').save('out_' + v + '_lab.png', optimize=True)
    print(v, w2, h2)
json.dump({'vis': [r[0] for r in RG.VIS], 'deep': [r[0] for r in RG.DEEP]}, open('out_regions.json', 'w'))
