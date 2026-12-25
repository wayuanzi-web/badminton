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
def shade4(v, opt=None):
    o = dict(wrap=0.15, gamma=1.6, ao_s=0.3, ao_m=0.4, ao_w=0.25, spec=0.16, sp=18, rim=0.10, white=0.7, groove=0.35, fib=0.03, tendon=0.8)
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
    wz = np.clip((yr - 0.851) / 0.01, 0, 1) * np.clip((0.95 - yr) / 0.015, 0, 1) * np.clip((xr - 0.215) / 0.01, 0, 1) * np.ones((H, W))
    wz = wz * np.clip((blur(cf, 4 * SC) - 0.8) / 0.12, 0, 1) if (o.get('wrist', 1) and v == 'b') else wz * 0
    if wz.any():
        rr = 6 * SC; wsum = np.maximum(blur(cf, rr), 1e-3)
        nb = np.stack([blur(n[..., k] * cf, rr) for k in range(3)], 2) / wsum[..., None]
        n = n * (1 - wz[..., None]) + nb * wz[..., None]
        d = d * (1 - wz) + (blur(np.where(cov, d, 0), rr) / wsum) * wz
    n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    wrist = wz > 0.3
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
    e = e * ~small * ~wrist
    white = np.clip(blur(e, 0.7 * SC) * 1.5, 0, 1) * o['white']
    fib = 0
    if o['fib'] > 0:
        fibm = np.zeros((H, W), np.float32); yy, xx = np.mgrid[0:H, 0:W]; rng = np.random.default_rng(5)
        for k in np.unique(i):
            if k < 0 or SH.KIND.get(int(k)) != 'm': continue
            msk = i == k
            if msk.sum() < 60: continue
            px, py = xx[msk].astype(np.float32), yy[msk].astype(np.float32)
            w_, vv = np.linalg.eigh(np.cov(np.vstack([px - px.mean(), py - py.mean()]))); ax = vv[:, 1]
            perp = (px - px.mean()) * -ax[1] + (py - py.mean()) * ax[0]
            fibm[msk] = np.sin(perp * 2 * np.pi / (4.0 * SC) + rng.uniform(0, 6.28))
        fib = blur(fibm, 0.8) * mus
    # 肌腱：細長肌肉兩端偏白（像參考圖手肘、手腕、膝蓋附近的白色肌腱）
    tw = np.zeros((H, W), np.float32)
    if o.get('tendon', 0.5) > 0:
        yy2, xx2 = np.mgrid[0:H, 0:W]
        for k in np.unique(i):
            if k < 0 or SH.KIND.get(int(k)) != 'm' or k >= 900000: continue
            msk = i == k
            if msk.sum() < 300: continue
            px, py = xx2[msk].astype(np.float32), yy2[msk].astype(np.float32)
            w_, vv = np.linalg.eigh(np.cov(np.vstack([px - px.mean(), py - py.mean()])))
            if w_[1] < 6.0 * w_[0]: continue
            ax = vv[:, 1]; al = (px - px.mean()) * ax[0] + (py - py.mean()) * ax[1]
            a = np.abs(al) / max(np.abs(al).max(), 1)
            t = np.clip((a - 0.72) / 0.22, 0, 1); tw[msk] = t * t * (3 - 2 * t)
        tw = blur(tw, 1.5 * SC) * o.get('tendon', 0.5) * (1 - wz)
    albedo = np.select([kind == 'b', kind == 's'], [0.9, 0.9], 0.9)
    c = albedo * (0.17 + 0.73 * lam + 0.1 * fill) * (1 - 0.7 * ao) + o['spec'] * spec + o['rim'] * rim * lam
    c = c * (1 + o['fib'] * fib * lam)
    c = c * (1 - white) + white * np.clip(c * 1.2 + 0.18, 0, 1)
    c = c * (1 - tw) + tw * np.clip(c * 1.12 + 0.14, 0, 1)
    rgb = np.stack([c * 0.985, c * 0.99, c * 1.0], 2)
    return np.clip(rgb, 0, 1), cov, i, kind
