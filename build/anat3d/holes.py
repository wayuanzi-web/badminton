import numpy as np
from PIL import Image, ImageDraw
def small_holes(cov, maxsz=400):
    # 背景從四邊灌進來；灌不到的空白就是身體上的破洞
    H, W = cov.shape
    im = Image.fromarray(np.pad(~cov, 1, constant_values=True).astype(np.uint8) * 255)
    ImageDraw.floodfill(im, (0, 0), 128)
    a = np.asarray(im)[1:-1, 1:-1]
    holes = a == 255
    # 只補小洞（大塊的空白，像手臂和身體中間，不是破洞）
    out = np.zeros_like(holes); seen = np.zeros_like(holes)
    ys, xs = np.where(holes)
    for y0, x0 in zip(ys, xs):
        if seen[y0, x0]: continue
        st = [(y0, x0)]; comp = []; seen[y0, x0] = True
        while st:
            y, x = st.pop(); comp.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < H and 0 <= xx < W and holes[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; st.append((yy, xx))
        if len(comp) <= maxsz:
            for y, x in comp: out[y, x] = True
    return out
