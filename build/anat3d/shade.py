# 把 z-buffer 算成灰白寫實的肌肉圖：漫射＋高光＋縫隙陰影＋部位交界暗線＋肌纖維紋理
import json, re, sys, numpy as np
from PIL import Image
A = json.load(open('/tmp/bp3d_dl/x/package/model/atlas.json')); P = A['parts']
m = json.load(open('meta.json')); W, H, S, X0, Y1 = m['W'], m['H'], m['S'], m['X0'], m['Y1']
sel = {s.get('id', s['i']): s for s in json.load(open('select.json'))}
NAME = {k: P[s['i']]['name'] for k, s in sel.items()}
NAME[900002] = 'Rectus abdominis (patch)'; NAME[900005] = 'External oblique (patch)'; NAME[900003] = 'Latissimus dorsi (patch)'; NAME[900004] = 'Thoracolumbar fascia (patch)'
KIND = {k: s['k'] for k, s in sel.items()}; KIND[900001] = 's'; KIND.update({900002: 'm', 900003: 'm', 900004: 't', 900005: 'm'})
SUPER = re.compile(r'pectoralis major|external oblique|serratus anterior|deltoid|trapezius|teres major|infraspinatus|teres minor|gluteus|triceps|biceps|brachi|carpi|digit|pollicis|anconeus|pronator|supinator|tensor fasciae|palmaris|Skin|sclera|Lip|ear', re.I)
RECT = [(0, 0.905), (0.05, 0.925), (0.078, 1.0), (0.085, 1.2), (0.08, 1.262), (0, 1.262)]
LAT = [(0.03, 1.265), (0.17, 1.315), (0.182, 1.22), (0.16, 1.08), (0.135, 0.995), (0.10, 0.995), (0.03, 1.19)]
ABD = [(0, 0.875), (0.06, 0.895), (0.12, 0.945), (0.152, 1.02), (0.165, 1.12), (0.158, 1.22), (0.11, 1.27), (0, 1.27)]
FAS = [(0, 1.19), (0.03, 1.19), (0.10, 0.995), (0.135, 0.99), (0.12, 0.955), (0, 0.935)]
def inpoly(x, y, pl):
    c = np.zeros(x.shape, bool)
    for k in range(len(pl)):
        (ax, ay), (bx, by) = pl[k], pl[k - 1]
        cond = ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / ((by - ay) or 1e-9) + ax)
        c ^= cond
    return c
def _box(a, r, ax):
    r = max(1, int(round(r)))
    c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(2)], mode='edge'), axis=ax)
    return (c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1) if ax == 0 else (c[:, 2 * r + 1:] - c[:, :-2 * r - 1]) / (2 * r + 1)
def blur(a, r):
    a = a.astype(np.float32); b = max(1, r * 0.58)
    for _ in range(3): a = _box(_box(a, b, 0), b, 1)
    return a
def load(pre, v):
    d = np.fromfile(pre + v + '_depth.f32', np.float32).reshape(H, W)
    i = np.fromfile(pre + v + '_id.i32', np.int32).reshape(H, W)
    n = np.fromfile(pre + v + '_nrm.f32', np.float32).reshape(H, W, 3)
    return d, i, n
def buffers(v):
    d, i, n = load('', v)
    pd, pi, pn = load('p', v)
    ys = Y1 - (np.arange(H)[:, None] + .5) / S
    xs = np.abs((np.arange(W)[None, :] + .5) / S + X0) * np.ones((H, 1))
    ys = ys * np.ones((1, W))
    sup = np.zeros((H, W), bool)
    for k in np.unique(i):
        if k >= 0 and SUPER.search(NAME.get(int(k), '')): sup |= (i == k)
    if v == 'f':
        rr = inpoly(xs, ys, RECT)
        reg = [(rr, 900002), (inpoly(xs, ys, ABD) & ~rr, 900005)]
    else:
        reg = [(inpoly(xs, ys, LAT), 900003), (inpoly(xs, ys, FAS), 900004)]
    xsg = (np.arange(W)[None, :] + .5) / S + X0
    xsg = (xsg if v == 'f' else -xsg) * np.ones((H, 1))
    bad = (pn[..., 0] * np.sign(xsg if v == 'f' else -xsg) < -0.25)
    # 補層先抹平：肚臍、毛孔這類小洞補起來，法向量也順一點
    pc = ((pi >= 0) & ~bad).astype(np.float32)
    pcb = blur(pc, 3); pcb2 = blur(pc, 10)
    n3 = np.stack([blur(pn[..., k] * pc, 3) for k in range(3)], 2) / np.maximum(pcb, 1e-3)[..., None]
    n10 = np.stack([blur(pn[..., k] * pc, 10) for k in range(3)], 2) / np.maximum(pcb2, 1e-3)[..., None]
    pn = np.where((pcb > 0.6)[..., None], n3, n10)
    pn = pn / np.maximum(np.linalg.norm(pn, axis=2, keepdims=True), 1e-6)
    pd = blur(np.where(pc > 0, pd, 0), 10) / np.maximum(pcb2, 1e-3)
    pi = np.where((pcb > 0.45) | (pcb2 > 0.3), 1, -1); bad = np.zeros_like(bad)
    for r, pid in reg:
        put = r & (pi >= 0) & ~sup & ~bad
        d = np.where(put, pd, d); i = np.where(put, pid, i); n = np.where(put[..., None], pn, n)
    # 頭、手、腳換成皮膚層；嘴和鼻孔的破洞補成皮膚
    kd, ki, kn = load('k', v)
    cut = 1.498 + 0.034 * np.clip(xs / 0.065, 0, 1) ** 1.5
    reg = (((ys > cut) & (xs < 0.11)) | ((xs > 0.2) & (ys < 0.872)) | (ys < 0.072)) & (ki >= 0)
    d = np.where(reg, kd, d); i = np.where(reg, ki, i); n = np.where(reg[..., None], kn, n)
    # 軀幹側邊沒有肌肉蓋到、直接看到背景的縫：用皮膚層補，算背闊肌
    side = (i < 0) & (ki >= 0) & (ys > 0.92) & (ys < 1.36) & (xs < 0.2)
    d = np.where(side, kd, d); i = np.where(side, 900003, i); n = np.where(side[..., None], kn, n)
    hole = (ys > 1.52) & (xs < 0.1) & (i >= 0) & (i != 900001) & ~np.isin(i, [k for k, s in sel.items() if s['k'] == 's'])
    i = np.where(hole, 900001, i); n = np.where(hole[..., None], np.array([0, 0.2, 0.98], np.float32), n)
    return d, i, n, xs, ys
def shade(v):
    d, i, n, xs, ys = buffers(v)
    cov = i >= 0
    n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    L = np.array([-0.45 if v == 'f' else 0.45, 0.6, 0.66]); L /= np.linalg.norm(L)
    lam = np.clip((n * L).sum(2), 0, 1)
    fill = np.clip((n * np.array([0.0, -0.2, 1.0])).sum(2), 0, 1)
    Hh = L + np.array([0, 0, 1.0]); Hh /= np.linalg.norm(Hh)
    spec = np.clip((n * Hh).sum(2), 0, 1) ** 24
    base = np.min(np.where(cov, d, np.inf)); dz = np.where(cov, d, base) - base
    ao = 0
    SC = H / 1200
    for r, w in ((2 * SC, .55), (5 * SC, .4), (14 * SC, .3)):
        bl = blur(dz, r) / np.maximum(blur(cov.astype(np.float32), r), 1e-3)
        ao = ao + w * np.clip((bl - dz) * S / (r * 1.6), 0, 1)
    ao = np.clip(ao, 0, 0.9)
    edge = np.zeros((H, W), np.float32)
    for sh in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        i2 = np.roll(i, sh, (0, 1)); d2 = np.roll(d, sh, (0, 1))
        e = (i2 != i) & cov & (i2 >= 0) & (d2 > d + 0.6 / S)
        edge = np.maximum(edge, e.astype(np.float32))
    edge = blur(edge, 1.0 * H / 1200)
    kind = np.full((H, W), 'x', dtype='<U1')
    for k in np.unique(i):
        if k >= 0: kind[i == k] = KIND.get(int(k), 'm')
    # 肌纖維：沿每塊肌肉的主軸方向畫細紋
    fib = np.zeros((H, W), np.float32)
    rng = np.random.default_rng(3)
    yy, xx = np.mgrid[0:H, 0:W]
    for k in np.unique(i):
        if k < 0 or KIND.get(int(k)) != 'm': continue
        msk = i == k; cnt = msk.sum()
        if cnt < 30: continue
        px, py = xx[msk].astype(np.float32), yy[msk].astype(np.float32)
        cxy = np.cov(np.vstack([px - px.mean(), py - py.mean()]))
        w_, vv = np.linalg.eigh(cxy); ax = vv[:, 1]
        perp = (px - px.mean()) * -ax[1] + (py - py.mean()) * ax[0]
        along = (px - px.mean()) * ax[0] + (py - py.mean()) * ax[1]
        ph = rng.uniform(0, 6.28)
        f = np.sin(perp * 2 * np.pi / (4.6 * H / 1200) + ph + 0.8 * np.sin(along / (37 * H / 1200) + ph)) * (0.6 + 0.4 * np.sin(along / (9 * H / 1200) + ph * 2))
        fib[msk] = f
    fib = blur(fib, 0.7)
    # 腹直肌的腱劃和白線
    ab = (i == 900002)
    if ab.any():
        g = np.zeros((H, W), np.float32)
        for yl in (1.185, 1.105, 1.02):
            wav = yl + 0.004 * np.sin(xs * 90)
            g = np.maximum(g, np.exp(-((ys - wav) * S / (2.6 * H / 1200)) ** 2))
        g = np.maximum(g, np.exp(-((xs) * S / (2.2 * H / 1200)) ** 2))
        ao = np.where(ab, np.clip(ao + 0.55 * g, 0, 0.95), ao)
    # 補上的肌肉邊界畫溝
    for pl in ([RECT, LAT] if True else []):
        mk = inpoly(xs, ys, pl).astype(np.float32)
        mb = blur(mk, 2.0 * H / 1200); gr = np.clip(4 * mb * (1 - mb), 0, 1) * cov
        ao = np.clip(ao + 0.45 * gr * ((i == 900002) | (i == 900005) | (i == 900003) | (i == 900004)), 0, 0.95)
    albedo = np.select([kind == 'b', kind == 's', kind == 't'], [0.92, 0.9, 0.97], 0.9)
    c = albedo * (0.2 + 0.7 * lam + 0.12 * fill) * (1 - 0.72 * ao) + 0.14 * spec
    c = c * (1 + 0.1 * fib * (kind == 'm')) * (1 - 0.5 * edge)
    rgb = np.stack([c * 0.99, c * 0.99, c], 2)
    rgb[kind == 'b'] *= np.array([1.02, 0.99, 0.93])
    rgb = np.clip(rgb, 0, 1)
    return rgb, cov, i, kind
if __name__ == '__main__':
    outs = []
    for v in ('f', 'b'):
        rgb, cov, i, kind = shade(v)
        bg = np.ones_like(rgb)
        outs.append(np.where(cov[..., None], rgb, bg))
    Image.fromarray((np.hstack(outs) * 255).astype(np.uint8)).save(sys.argv[1] if len(sys.argv) > 1 else 'prev.png')
    print('ok')
