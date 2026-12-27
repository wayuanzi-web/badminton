# 第四版：直接用 3D 重建身形（fuse3d → march）的深度、法向量、部位，打光上色；不再補洞或鼓起
import numpy as np, json, shade as SH
from shade import blur
def load(v):
    m = json.load(open('meta.json')); W, H = m['W'], m['H']
    d = np.fromfile(v + '_depth.f32', np.float32).reshape(H, W)
    i = np.fromfile(v + '_id.i32', np.int32).reshape(H, W)
    n = np.fromfile(v + '_nrm.f32', np.float32).reshape(H, W, 3)
    # 第七版：斜方肌上緣在後頸露出皮膚外的小島（後腦兩側像耳朵的輪廓），一律算皮膚
    yrow = m['Y1'] - (np.arange(H)[:, None] + .5) / m['S']
    import shade as _SH
    musc = [k for k in np.unique(i) if 0 <= k < 900000 and _SH.KIND.get(int(k), 'm') == 'm']
    i = np.where((yrow > 1.535) & np.isin(i, musc), 900001, i)
    # 第八版：手腕附近光線穿過去的一兩個像素小洞，用旁邊的像素補上（腳踝那排是腳趾間的空隙，不動）
    from holes import small_holes
    hz = small_holes(i >= 0, 50) & (yrow > 0.80) & (yrow < 1.0)
    for y, x in zip(*np.where(hz)):
        for dy, dx in ((0, -1), (0, 1), (-1, 0), (1, 0), (0, -2), (0, 2), (-2, 0), (2, 0)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and i[yy, xx] >= 0 and not hz[yy, xx]:
                i[y, x] = i[yy, xx]; d[y, x] = d[yy, xx]; n[y, x] = n[yy, xx]; break
    return d, i, n
import re as _re
# 扇形肌肉的收束點（肌肉止點，身體座標 |x|, y，公尺）：紋路從這一點放射出去
FAN = [(r'pectoralis major', (0.165, 1.325)), (r'latissimus', (0.160, 1.300)), (r'descending part of .*trapezius', (0.175, 1.425)),
       (r'transverse part of .*trapezius', (0.185, 1.405)), (r'ascending part of .*trapezius', (0.125, 1.392)), (r'deltoid', (0.222, 1.215)),
       (r'gluteus maximus', (0.150, 0.800)), (r'infraspinatus|teres minor', (0.190, 1.385)), (r'teres major', (0.150, 1.290)), (r'gluteus medius', (0.165, 0.905)),
       (r'external oblique', (0.255, 1.36)), (r'serratus anterior', (0.175, 1.30))]
def fibers(i, kind, H, W, SC, o):
    """第九版：肌肉纖維紋路，順著每塊肌肉的走向。
    扇形肌肉（胸大肌往肩膀、背闊肌往腋下、斜方肌上中下三個方向、三角肌往上臂、臀大肌）：從止點放射；
    其他長條肌肉：沿主軸切片，用「離中線多遠 / 這一段的半寬」當座標，紋路順著外形走。
    用 cos 對中線對稱，左右同名肌肉紋路對稱；太細的地方淡掉，避免縮小後變雜點。"""
    sp = o.get('fsp', 6.0) * SC / 1.333; S = SH.S
    out = np.zeros((H, W), np.float32)
    rng = np.random.default_rng(7); R = rng.standard_normal((H, W)).astype(np.float32)
    R = (R + R[:, ::-1]) / 2; R = blur(R, 2.5 * SC); R = R / (R.std() + 1e-6)
    yy, xx = np.mgrid[0:H, 0:W]; cc = (0 - SH.X0) * S - 0.5          # 身體中線的欄位
    pmin = 3.0 * SC / 1.333
    def hsh(n, k, seed):
        x = np.sin(n * 12.9898 + k * 78.233 + seed * 3.137) * 43758.5453
        return x - np.floor(x)
    def stripe(msk, nm):
        # 第十版：手繪感。每條纖維是一條細線，各自有粗細、深淺、輕微偏移和斷續；線本身微微彎曲。
        # 左邊的肌肉先鏡射到右邊再算，左右同名肌肉畫出來完全對稱。
        px = xx[msk].astype(np.float32); py = yy[msk].astype(np.float32); rv = R[msk]
        mir = px.mean() < cc
        if mir: px = 2 * cc - px
        mx, my = px.mean(), py.mean()
        seed = float(sum(ord(ch) for ch in _re.sub(r'\b(left|right)\b', '', nm.lower())) % 997)
        apex = next((ap for rx, ap in FAN if _re.search(rx, nm, _re.I)), None)
        if apex is not None:
            ax_ = cc + apex[0] * S; ay_ = (SH.Y1 - apex[1]) * S
            dx, dy = px - ax_, py - ay_; r = np.hypot(dx, dy)
            m0 = np.arctan2(dy.mean(), dx.mean())
            th = np.angle(np.exp(1j * (np.arctan2(dy, dx) - m0)))
            rm = float(np.median(r))
            c = th * rm / sp; t = r
            per = sp * r / max(rm, 1)
        else:
            w_, vv = np.linalg.eigh(np.cov(np.vstack([px - mx, py - my]))); ax = vv[:, 1]
            if ax[1] < 0 or (abs(ax[1]) < 1e-3 and ax[0] < 0): ax = -ax
            u = (px - mx) * ax[0] + (py - my) * ax[1]; v = (px - mx) * -ax[1] + (py - my) * ax[0]
            L = u.max() - u.min(); nb = int(max(4, min(40, L / (6 * SC))))
            edges = np.linspace(u.min(), u.max() + 1e-3, nb + 1); bi = np.clip(np.digitize(u, edges) - 1, 0, nb - 1)
            cen = np.full(nb, np.nan); hw = np.full(nb, np.nan)
            for b in range(nb):
                vb = v[bi == b]
                if len(vb) >= 3: lo, hi = np.percentile(vb, [4, 96]); cen[b] = (lo + hi) / 2; hw[b] = (hi - lo) / 2
            ok = ~np.isnan(hw)
            if ok.sum() < 2: return None
            ix = np.arange(nb); cen = np.interp(ix, ix[ok], cen[ok]); hw = np.interp(ix, ix[ok], hw[ok])
            ker = np.ones(3) / 3
            cen = np.convolve(np.pad(cen, 1, mode='edge'), ker, 'valid'); hw = np.convolve(np.pad(hw, 1, mode='edge'), ker, 'valid')
            uc = (edges[:-1] + edges[1:]) / 2
            cu = np.interp(u, uc, cen); hu = np.maximum(np.interp(u, uc, hw), 2.0)
            hm = float(np.median(hw))
            if hm < 1.25 * sp: return None
            c = (v - cu) / hu * hm / sp; t = u - u.min()
            per = sp * hu / hm
        tt = t / (SC / 1.333)
        c = c + 0.22 * np.sin(2 * np.pi * tt / 55 + seed) + 0.10 * np.sin(2 * np.pi * tt / 23 + 2 * seed) + 0.06 * rv   # 線條微彎
        n = np.floor(c + 0.5)
        jit = (hsh(n, 1, seed) - 0.5) * 0.36                     # 每條線的位置偏移
        wid = 0.10 + 0.16 * hsh(n, 2, seed)                      # 粗細
        stg = 0.35 + 0.65 * hsh(n, 3, seed) ** 0.7               # 深淺
        Ld = 22 + 55 * hsh(n, 4, seed)                           # 一段線的長度
        dash = np.sin(2 * np.pi * tt / Ld + 6.28 * hsh(n, 5, seed))
        dash = np.clip((dash + 0.35) / 0.7, 0, 1); dash = dash * dash * (3 - 2 * dash)   # 斷續
        g = np.exp(-((c - n - jit) / wid) ** 2)
        a = stg * (0.25 + 0.75 * dash)
        f = (0.28 - g) * a
        amp = np.clip((per - pmin) / pmin, 0, 1)
        return f * amp * 2.0
    for k in np.unique(i):
        if k < 0 or k == 900001 or SH.KIND.get(int(k), 'm') != 'm': continue
        msk = i == k
        if msk.sum() < 300: continue
        nm = SH.NAME.get(int(k), '')
        parts = [msk]
        if k >= 900000: parts = [msk & (xx < cc), msk & (xx >= cc)]   # 補上的形體左右是同一塊，分開算
        for pm in parts:
            if pm.sum() < 300: continue
            r = stripe(pm, nm)
            if r is not None: out[pm] = r
    return blur(out, 0.6 * SC)

def fiber_field(i, kind, H, W, SC):
    """第十一版：每個像素的肌纖維方向（單位向量）。扇形肌肉指向止點的反方向，其他肌肉順主軸並跟著外形收放。"""
    S = SH.S; cc = (0 - SH.X0) * S - 0.5
    yy, xx = np.mgrid[0:H, 0:W]
    DX = np.zeros((H, W), np.float32); DY = np.zeros((H, W), np.float32); OK = np.zeros((H, W), bool)
    for k in np.unique(i):
        if k < 0 or k == 900001 or SH.KIND.get(int(k), 'm') != 'm': continue
        msk0 = i == k
        if msk0.sum() < 400: continue      # 零碎的小肌肉（手腕、腋下）不加紋路，免得變雜點
        nm = SH.NAME.get(int(k), '')
        parts = [msk0] if k < 900000 else [msk0 & (xx < cc), msk0 & (xx >= cc)]
        for msk in parts:
            if msk.sum() < 60: continue
            px = xx[msk].astype(np.float32); py = yy[msk].astype(np.float32)
            mir = px.mean() < cc
            if mir: px = 2 * cc - px
            mx, my = px.mean(), py.mean()
            apex = next((ap for rx, ap in FAN if _re.search(rx, nm, _re.I)), None)
            if apex is not None:
                dx = px - (cc + apex[0] * S); dy = py - (SH.Y1 - apex[1]) * S
                if _re.search(r'pectoralis major', nm, _re.I): dy = dy * 0.6   # 第十二版：胸大肌收在一段肌腱上，不是一個點，纖維比較平行、微彎
            else:
                w_, vv = np.linalg.eigh(np.cov(np.vstack([px - mx, py - my]))); ax = vv[:, 1]
                if ax[1] < 0 or (abs(ax[1]) < 1e-3 and ax[0] < 0): ax = -ax
                u = (px - mx) * ax[0] + (py - my) * ax[1]; v = (px - mx) * -ax[1] + (py - my) * ax[0]
                L = u.max() - u.min(); nb = int(max(3, min(40, L / (6 * SC))))
                edges = np.linspace(u.min(), u.max() + 1e-3, nb + 1); bi = np.clip(np.digitize(u, edges) - 1, 0, nb - 1)
                cen = np.full(nb, np.nan); hw = np.full(nb, np.nan)
                for b in range(nb):
                    vb = v[bi == b]
                    if len(vb) >= 3: lo, hi = np.percentile(vb, [4, 96]); cen[b] = (lo + hi) / 2; hw[b] = (hi - lo) / 2
                ok = ~np.isnan(hw)
                if ok.sum() >= 2:
                    ix = np.arange(nb); cen = np.interp(ix, ix[ok], cen[ok]); hw = np.interp(ix, ix[ok], hw[ok])
                    ker = np.ones(3) / 3
                    cen = np.convolve(np.pad(cen, 1, mode='edge'), ker, 'valid'); hw = np.convolve(np.pad(hw, 1, mode='edge'), ker, 'valid')
                    uc = (edges[:-1] + edges[1:]) / 2
                    hu = np.maximum(np.interp(u, uc, hw), 2.0); s = (v - np.interp(u, uc, cen)) / hu
                    dc = np.gradient(cen, uc) if nb > 1 else np.zeros(nb); dh = np.gradient(hw, uc) if nb > 1 else np.zeros(nb)
                    tv = np.interp(u, uc, dc) + s * np.interp(u, uc, dh)
                else:
                    tv = np.zeros_like(u)
                tv = np.clip(tv, -1.5, 1.5)
                dx = ax[0] - tv * ax[1]; dy = ax[1] + tv * ax[0]
            nrm = np.maximum(np.hypot(dx, dy), 1e-6); dx = dx / nrm; dy = dy / nrm
            if mir: dx = -dx
            DX[msk] = dx; DY[msk] = dy; OK[msk] = True
    return DX, DY, OK

def lic(i, DX, DY, OK, H, W, SC, steps=None, seed=11):
    """沿纖維方向把細雜訊抹開（line integral convolution），得到細密、連續、深淺自然的肌束紋理。
    雜訊左右鏡射，左右對稱；不跨到別塊肌肉。"""
    rng = np.random.default_rng(seed)
    w0 = rng.standard_normal((H, W)).astype(np.float32); w0 = (w0 + w0[:, ::-1]) / 2
    w1 = rng.standard_normal((H, W)).astype(np.float32); w1 = (w1 + w1[:, ::-1]) / 2
    N = blur(w0, 0.9 * SC) + 0.6 * blur(w1, 2.2 * SC)               # 細肌束 + 粗一點的肌束群
    N = N / (N.std() + 1e-6)
    steps = steps or int(14 * SC)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    acc = N.copy(); wsum = np.ones((H, W), np.float32)
    for sgn in (1, -1):
        px = xx.copy(); py = yy.copy(); alive = OK.copy()
        dx = DX.copy(); dy = DY.copy()
        for st in range(steps):
            px = px + sgn * dx; py = py + sgn * dy
            ix = np.clip(np.rint(px).astype(np.int32), 0, W - 1); iy = np.clip(np.rint(py).astype(np.int32), 0, H - 1)
            alive &= (i[iy, ix] == i)
            ndx = DX[iy, ix]; ndy = DY[iy, ix]
            flip = (ndx * dx + ndy * dy) < 0                          # 方向場沒有正負，跟著前一步的方向走
            dx = np.where(flip, -ndx, ndx); dy = np.where(flip, -ndy, ndy)
            wgt = alive * (1 - st / steps) ** 0.5
            acc += N[iy, ix] * wgt; wsum += wgt
    out = acc / wsum
    out = out - blur(out, 3.0 * SC)                                   # 只留紋理，不改大範圍明暗
    sd = out[OK].std() if OK.any() else 1
    return np.where(OK, out / (sd + 1e-6), 0).astype(np.float32)

def _ss(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)

def face_muscles(H, W):
    """第十二版：臉部肌肉層次（模型的臉只有皮膚，沒有表情肌）。用身體座標定出每塊肌肉的範圍、隆起高度和纖維方向，
    左右對稱、邊緣寬而柔，彼此接在一起。回傳 [(名稱, 強度 0–1, 隆起公尺, 纖維 dx, dy)]，畫面座標 y 向下。"""
    S = SH.S
    yr = SH.Y1 - (np.arange(H)[:, None] + .5) / S + np.zeros((1, W)); xw = (np.arange(W)[None, :] + .5) / S + SH.X0 + np.zeros((H, 1)); ax = np.abs(xw); sg = np.where(xw < 0, -1.0, 1.0)
    one = np.ones((H, W)); M = []
    def ell(cx, cy, rx, ry): return np.hypot((ax - cx) / rx, (yr - cy) / ry)
    def band(x0, y0, x1, y1, w):
        ux, uy = x1 - x0, y1 - y0; L2 = ux * ux + uy * uy
        t = ((ax - x0) * ux + (yr - y0) * uy) / L2; tc = np.clip(t, 0, 1)
        return np.hypot(ax - x0 - tc * ux, yr - y0 - tc * uy) / w, t, ux / np.sqrt(L2), uy / np.sqrt(L2)
    bump = lambda e: np.clip(1 - e * e, 0, 1) ** 1.5
    # 額肌：整個額頭，中線一條很淺的溝，往上淡入頭頂
    e = ell(0.030, 1.665, 0.040, 0.050); st = _ss((1 - e) / 0.6) * _ss((ax - 0.002) / 0.012)
    M.append(('frontalis', st, 0.0007 * bump(e), 0 * one, one))
    # 眼輪匝肌：繞眼眶，內圈很細、外圈淡出
    cx, cy = 0.033, 1.598; e = ell(cx, cy, 0.031, 0.024); ring = _ss((1 - e) / 0.5) * _ss((e - 0.35) / 0.3)
    tx = -(yr - cy) / 0.024; ty = (ax - cx) / 0.031; nn = np.maximum(np.hypot(tx, ty), 1e-6)
    M.append(('orb_oculi', ring, 0.0006 * np.sin(np.clip((e - 0.35) / 0.65, 0, 1) * np.pi), tx / nn * sg, -ty / nn))
    # 顴大肌：顴骨往嘴角斜下
    dd, t, ux, uy = band(0.064, 1.585, 0.026, 1.546, 0.010); st = _ss((1 - dd) / 0.8) * _ss(t / 0.3) * _ss((1 - t) / 0.3)
    M.append(('zygomaticus', st, 0.0006 * bump(dd), ux * sg * one, -uy * one))
    # 提上唇肌：眼下往上唇
    dd, t, ux, uy = band(0.026, 1.584, 0.013, 1.553, 0.009); st = _ss((1 - dd) / 0.8) * _ss(t / 0.3) * _ss((1 - t) / 0.3)
    M.append(('levator_labii', st, 0.0005 * bump(dd), ux * sg * one, -uy * one))
    # 咬肌：下顎角
    e = ell(0.058, 1.540, 0.013, 0.026); st = _ss((1 - e) / 0.6)
    M.append(('masseter', st, 0.0007 * bump(e), 0.25 * sg * one, one))
    # 口輪匝肌：繞嘴一圈
    cy = 1.545; e = np.hypot(ax / 0.026, (yr - cy) / 0.015); ring = _ss((1 - e) / 0.5) * _ss((e - 0.25) / 0.3)
    tx = -(yr - cy) / 0.015; ty = xw / 0.026; nn = np.maximum(np.hypot(tx, ty), 1e-6)
    M.append(('orb_oris', ring, 0.0005 * np.sin(np.clip((e - 0.25) / 0.75, 0, 1) * np.pi), tx / nn, -ty / nn))
    return M

def face_relief(v, i, n, kind, H, W, SC, o):
    """在頭部皮膚上加臉部肌肉的隆起、分界和纖維：回傳新的法向量、部位（臉肌給 800001 起的編號）、纖維方向"""
    if v != 'f' or o.get('face', 0) <= 0: return n, i, None   # 試過：手機大小看起來像皺紋或疤，預設不開
    S = SH.S
    yr = SH.Y1 - (np.arange(H)[:, None] + .5) / S + np.zeros((1, W)); xw = (np.arange(W)[None, :] + .5) / S + SH.X0 + np.zeros((H, 1))
    head = (i >= 0) & (kind == 's') & (yr > 1.50) & (yr < 1.70) & (np.abs(xw) < 0.075)
    if not head.any(): return n, i, None
    M = face_muscles(H, W)
    Hf = np.zeros((H, W), np.float32); best = np.zeros((H, W), np.float32); fid = np.full((H, W), -1, np.int32)
    DX = np.zeros((H, W), np.float32); DY = np.zeros((H, W), np.float32)
    for j, (nm, st, hgt, dx, dy) in enumerate(M):
        Hf += st * hgt
        b = st > np.maximum(best, 0.5); fid[b] = 800001 + j * 2 + (xw[b] > 0); best = np.maximum(best, st)
        DX = np.where(b, dx, DX); DY = np.where(b, dy, DY)
    Hf = blur(Hf * head, 1.0 * SC) * o.get('face', 1)
    gy, gx = np.gradient(Hf * S)                       # 每像素的高度變化（公尺/公尺）
    hz = head[..., None]
    n2 = np.stack([n[..., 0] - gx * o.get('fgain', 2.5), n[..., 1] + gy * o.get('fgain', 2.5), n[..., 2]], 2)
    n2 = n2 / np.maximum(np.linalg.norm(n2, axis=2, keepdims=True), 1e-6)
    n = np.where(hz, n2, n)
    fm = head & (fid > 0)
    i = np.where(fm, fid, i)
    nn = np.maximum(np.hypot(DX, DY), 1e-6)
    return n, i, (DX / nn, DY / nn, fm, blur(best * head, 2.0 * SC))

def abs_bands(v, H, W, SC, i=None):
    """第十二版：腹直肌的白色腱膜：中間白線（肚臍以上寬）、兩側半月線、三條腱劃；胸骨中線。寬而柔。"""
    if v != 'f': return np.zeros((H, W), np.float32)
    S = SH.S
    yr = SH.Y1 - (np.arange(H)[:, None] + .5) / S + np.zeros((1, W)); xw = (np.arange(W)[None, :] + .5) / S + SH.X0 + np.zeros((H, 1)); ax = np.abs(xw); sg = np.where(xw < 0, -1, 1)
    LINES = [[0.905, 0, 0], [1.025, -0.06, 0.0015], [1.110, 0.10, -0.002], [1.190, 0.16, 0.003], [1.262, 0, 0]]
    def lineY(j, sgn):
        b, sl, off = LINES[j]
        return b + sl * (ax - 0.02) + 0.004 * np.sin(ax * 60 + j) + np.where(sgn < 0, off, -off * 0.5)
    g = lambda dd, w: np.exp(-(dd / w) ** 2)
    inR = (yr > 0.92) & (yr < 1.262) & (ax < 0.085)
    alba = g(ax, np.where(yr > 1.025, 0.0045, 0.003)) * inR
    # 半月線：腹直肌外緣（和 fuse3d 的 RECT 外框一致）
    RX = np.interp(yr, [0.905, 0.925, 1.0, 1.2, 1.262], [0.0, 0.05, 0.078, 0.085, 0.08])
    semi = g(ax - RX, 0.0055) * _ss((yr - 0.93) / 0.02) * _ss((1.205 - yr) / 0.04)   # 第十二版修：到肋骨下緣就柔和收掉，不伸進胸大肌
    ins = 0
    for j in (1, 2, 3):
        ins = np.maximum(ins, g(yr - lineY(j, sg), 0.0028) * _ss((RX - ax) / 0.01) * _ss((ax - 0.004) / 0.004))
    stern = g(ax, 0.0065) * _ss((yr - 1.262) / 0.01) * _ss((1.355 - yr) / 0.02)
    out = np.maximum.reduce([alba, semi * 0.85, ins * 0.9])
    if i is not None:   # 只畫在腹直肌和它旁邊，不畫到胸大肌、肋骨上
        rect = (i == 900002).astype(np.float32)
        out = out * np.clip(blur(rect, 4 * SC) * 2.5, 0, 1)
    return np.clip(np.maximum(out, stern * 0.8), 0, 1).astype(np.float32)

def pec_bundles(i, H, W, SC):
    """第十二版：胸大肌分成一束一束（繞止點的角度分 6–7 束），束和束之間略暗、每束深淺不同。"""
    S = SH.S; cc = (0 - SH.X0) * S - 0.5
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    out = np.zeros((H, W), np.float32)
    ids = [k for k in np.unique(i) if k >= 0 and _re.search(r'pectoralis major', SH.NAME.get(int(k), ''), _re.I)]
    if not ids: return out
    msk = np.isin(i, ids)
    axp = np.abs(xx - cc); apx = 0.165 * S; apy = (SH.Y1 - 1.325) * S
    dxp = np.maximum(apx - axp, 1.0); Cc = (yy - apy) / dxp ** 0.6     # 和纖維方向場（dy×0.6）同一條流線上的值相同
    th = np.arctan(Cc / 2.5)
    rng = np.random.default_rng(5); amp = rng.uniform(-1, 1, 64); ph = rng.uniform(0, 2 * np.pi, 8)
    k = 9.0                                            # 每弧度幾束
    u = th * k + 0.35 * np.sin(th * 3 + ph[0]) + 0.004 * np.hypot(axp - apx, yy - apy) / SC * 0.0
    b = np.floor(u).astype(np.int64) % 64; f = u - np.floor(u)
    sep = np.exp(-((np.minimum(f, 1 - f)) / 0.08) ** 2)           # 束間的細縫
    out = (0.55 * amp[b] - 1.0 * sep)
    return np.where(msk, blur(out, 0.7 * SC), 0).astype(np.float32)

def shade4(v, opt=None):
    o = dict(wrap=0.25, gamma=1.45, ao_s=0.3, ao_m=0.4, ao_w=0.25, spec=0.09, sp=10, rim=0.08, white=0.6, groove=0.35, fib=0.075, fsp=6.0, tendon=0.85,
             amb=0.20, kd=0.70, aof=0.65, wblur=2.0, tblur=4.0, t0=0.62)
    o.update(opt or {})
    d, i, n = load(v); H, W = i.shape; S = SH.S; SC = H / 1200
    cov = i >= 0; cf = cov.astype(np.float32)
    # 小凹洞（胸骨上窩、肚臍這類比周圍深很多的小洞）：用周圍的法向量和深度補平
    r = 5 * SC
    dm = blur(np.where(cov, d, 0), r) / np.maximum(blur(cf, r), 1e-3)
    pit = cov & ((dm - d) > 0.005) & (blur(cf, 2 * r) > 0.985) & (o.get('pitfill', 0) > 0)
    pit = blur(pit.astype(np.float32), 1.5 * SC) > 0.05
    ok = (cov & ~pit).astype(np.float32); ws = np.maximum(blur(ok, 2 * r), 1e-3)
    n = np.where(pit[..., None], np.stack([blur(n[..., k] * ok, 2 * r) for k in range(3)], 2) / ws[..., None], n)
    d = np.where(pit, blur(np.where(cov & ~pit, d, 0), 2 * r) / ws, d)
    n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    # 第八版：手腕外側（拇長展肌斜跨過伸腕肌的地方）有個小凹洞，在畫面上把那一小段的法向量和深度抹平，也不畫白線
    yr = SH.Y1 - (np.arange(H)[:, None] + .5) / S; xr = np.abs((np.arange(W)[None, :] + .5) / S + SH.X0)
    wz = np.clip((yr - 0.851) / 0.01, 0, 1) * np.clip((0.95 - yr) / 0.015, 0, 1) * np.clip((xr - 0.215) / 0.01, 0, 1) * np.ones((H, W)) * (v == 'b')
    if v == 'f':   # 第九版：正面腋下肋骨旁，前鋸肌末端翹起來的小碎片，同樣抹平
        wz = np.maximum(wz, np.clip((yr - 1.19) / 0.008, 0, 1) * np.clip((1.258 - yr) / 0.008, 0, 1) * np.clip((xr - 0.106) / 0.007, 0, 1) * np.clip((0.166 - xr) / 0.007, 0, 1))
        # 第十二版修：胸骨最下端露出的小三角形（劍突）和下面的黑色短縫，同樣抹平
        wz = np.maximum(wz, np.clip((0.016 - xr) / 0.006, 0, 1) * np.clip((yr - 1.252) / 0.006, 0, 1) * np.clip((1.296 - yr) / 0.006, 0, 1))
    wz = wz * np.clip((blur(cf, 4 * SC) - 0.8) / 0.12, 0, 1) if o.get('wrist', 1) else wz * 0
    if wz.any():
        rr = 6 * SC; wsum = np.maximum(blur(cf, rr), 1e-3)
        nb = np.stack([blur(n[..., k] * cf, rr) for k in range(3)], 2) / wsum[..., None]
        n = n * (1 - wz[..., None]) + nb * wz[..., None]
        d = d * (1 - wz) + (blur(np.where(cov, d, 0), rr) / wsum) * wz
    if v == 'f' and o.get('pecfix', 1):   # 第十二版修：胸大肌下緣左右各一個圓形小鼓包，只把法向量抹平（紋路照留）
        pz = np.clip((1 - np.hypot((xr - 0.056) / 0.018, (yr - 1.262) / 0.014)) / 0.4, 0, 1)
        if pz.any():
            rr = 5 * SC; wsum = np.maximum(blur(cf, rr), 1e-3)
            nb = np.stack([blur(n[..., k] * cf, rr) for k in range(3)], 2) / wsum[..., None]
            n = n * (1 - pz[..., None]) + nb * pz[..., None]
            d = d * (1 - pz) + (blur(np.where(cov, d, 0), rr) / wsum) * pz
    n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    wrist = wz > 0.3
    # 第十二版：臉部肌肉（先算 kind 給臉部用）
    kind0 = np.full((H, W), 'x', dtype='<U1')
    for k in np.unique(i):
        if k >= 0: kind0[i == k] = SH.KIND.get(int(k), 'm')
    n, i, FF = face_relief(v, i, n, kind0, H, W, SC, o)
    L = np.array([-0.5 if v == 'f' else o.get('lxb', 0.0), 0.7, 0.55]); L /= np.linalg.norm(L)
    nl = (n * L).sum(2)
    lam = np.clip((nl + o['wrap']) / (1 + o['wrap']), 0, 1) ** o['gamma']
    fill = np.clip((n * np.array([0.35 if v == 'f' else -0.7 * o.get('lxb', 0.0), -0.15, 1.0])).sum(2), 0, 1)
    Hh = L + np.array([0, 0, 1.0]); Hh /= np.linalg.norm(Hh)
    spec = np.clip((n * Hh).sum(2), 0, 1) ** o['sp']
    rim = (1 - np.clip(n[..., 2], 0, 1)) ** 3
    base = np.min(np.where(cov, d, np.inf)); dz = np.where(cov, d, base) - base
    ao = 0
    for rr, w in ((2.5 * SC, o['ao_s']), (7 * SC, o['ao_m']), (20 * SC, o['ao_w'])):
        bl = blur(dz, rr) / np.maximum(blur(cf, rr), 1e-3)
        ao = ao + w * np.clip((bl - dz) * S / (rr * 1.6), 0, 1)
    ao = np.clip(ao, 0, 0.85)
    # 第十版：大腿後側（和大腿前側）肌肉之間的溝在手機上太黑：大腿那一段的陰影減半
    yr2 = SH.Y1 - (np.arange(H)[:, None] + .5) / S
    thigh = np.clip((yr2 - 0.42) / 0.05, 0, 1) * np.clip((0.86 - yr2) / 0.05, 0, 1) * np.ones((1, W))
    ao = ao * (1 - o.get('thigh_ao', 0.5) * thigh)
    kind = np.full((H, W), 'x', dtype='<U1')
    for k in np.unique(i):
        if k >= 0: kind[i == k] = SH.KIND.get(int(k), 'm')
    mus = kind == 'm'
    # 肌肉交界：細白線（筋膜），只畫在兩塊肌肉相接、深度相近的地方
    e = np.zeros((H, W), np.float32)
    for sh in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        i2 = np.roll(i, sh, (0, 1)); d2 = np.roll(d, sh, (0, 1))
        e = np.maximum(e, ((i2 != i) & cov & (i2 >= 0) & (np.abs(d2 - d) < 2.5 / S) & mus).astype(np.float32))
    # 太小的區塊（腋下零碎的深層肌肉）不畫白線
    small = np.zeros((H, W), bool)
    for k in np.unique(i):
        if k >= 0:
            m = i == k
            if m.sum() < 500: small |= m
    fz = (i >= 800000) & (i < 900000)                                # 臉部肌肉之間不畫白線
    e = e * ~small * ~wrist * ~fz * ~np.roll(fz, 1, 0) * ~np.roll(fz, 1, 1) * ~np.roll(fz, -1, 0) * ~np.roll(fz, -1, 1)
    white = np.clip(blur(e, o['wblur'] * SC) * (1.0 + 0.5 * o['wblur']), 0, 1) * o['white']
    fib = 0
    if o['fib'] > 0:
        if o.get('lic', 1):
            DX, DY, OKf = fiber_field(i, kind, H, W, SC)
            if FF is not None:
                DX = np.where(FF[2], FF[0], DX); DY = np.where(FF[2], FF[1], DY); OKf = OKf | FF[2]
            fib = np.clip(lic(i, DX, DY, OKf, H, W, SC), -2.6, 2.2) * (1 - wz)
            if FF is not None: fib = fib * np.where(FF[2], o.get('ffib', 0.38) * np.clip(FF[3], 0, 1) ** 2, 1.0)
        else:
            fib = fibers(i, kind, H, W, SC, o)
    # 肌腱：細長肌肉兩端偏白（像參考圖手肘、手腕、膝蓋附近的白色肌腱）
    tw = np.zeros((H, W), np.float32)
    if o.get('tendon', 0.5) > 0:
        yy2, xx2 = np.mgrid[0:H, 0:W]
        for k in np.unique(i):
            if k < 0 or SH.KIND.get(int(k)) != 'm' or k >= 800000: continue
            msk = i == k
            if msk.sum() < 300: continue
            px, py = xx2[msk].astype(np.float32), yy2[msk].astype(np.float32)
            w_, vv = np.linalg.eigh(np.cov(np.vstack([px - px.mean(), py - py.mean()])))
            if w_[1] < 6.0 * w_[0]: continue
            ax = vv[:, 1]; al = (px - px.mean()) * ax[0] + (py - py.mean()) * ax[1]
            a = np.abs(al) / max(np.abs(al).max(), 1)
            t = np.clip((a - o['t0']) / (0.96 - o['t0']), 0, 1); tw[msk] = t * t * (3 - 2 * t)
        tw = blur(tw, o['tblur'] * SC) * o.get('tendon', 0.5) * (1 - wz)
    ab = blur(abs_bands(v, H, W, SC, i), 0.7 * SC) * o.get('abw', 0.7)
    if v == 'f':   # 腹直肌範圍：溝稍微加深，腹肌塊比較立體
        yr3 = SH.Y1 - (np.arange(H)[:, None] + .5) / S; xr3 = np.abs((np.arange(W)[None, :] + .5) / S + SH.X0)
        areg = _ss((1.262 - yr3) / 0.01) * _ss((yr3 - 0.93) / 0.02) * _ss((0.088 - xr3) / 0.01) * np.clip(blur((i == 900002).astype(np.float32), 2 * SC) * 1.5, 0, 1)   # 只加深腹直肌本身，胸大肌下緣不受影響
        ao = np.clip(ao * (1 + o.get('abao', 0.8) * areg), 0, 0.9)
    pb = pec_bundles(i, H, W, SC) * o.get('pecb', 0.15) if v == 'f' else 0
    albedo = np.select([kind == 'b', kind == 's'], [0.9, 0.9], 0.9)
    tw = np.maximum(tw, ab * 0.5)
    c = albedo * (o['amb'] + o['kd'] * lam + 0.1 * fill) * (1 - o['aof'] * ao) + o['spec'] * spec + o['rim'] * rim * lam
    c = c * (1 + o['fib'] * fib * (1 - tw) * (1 - white) * (0.45 + 0.55 * lam)) * (1 + pb)
    c = c * (1 - white) + white * np.clip(c * 1.2 + 0.18, 0, 1)
    c = c * (1 - tw) + tw * np.clip(c * 1.12 + 0.14, 0, 1)
    c = c * (1 - ab) + ab * np.clip(c * 1.15 + 0.2, 0, 1)
    rgb = np.stack([c * 0.985, c * 0.99, c * 1.0], 2)
    return np.clip(rgb, 0, 1), cov, i, kind
