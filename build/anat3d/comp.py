# 模擬 App 上色：主要肌群紅、協同淡紅，深層肌肉透出來
import json, sys, numpy as np
from PIL import Image
R = json.load(open('out_regions.json'))
CODE = {'delt': ['delt'], 'pec': ['pec'], 'bicep': ['biceps'], 'forearm': ['forearm_flex', 'forearm_ext'], 'abs': ['abs'], 'oblique': ['oblique'],
 'hipflex': ['iliopsoas', 'iliopsoas_d'], 'quad': ['quad'], 'adductor': ['adductors'], 'tib': ['tib'], 'trap': ['trap_desc', 'trap_trans', 'trap_asc'],
 'upperback': ['trap_trans', 'trap_asc', 'rhomboid'], 'rotcuff': ['infraspinatus', 'teres_minor', 'supraspinatus'], 'lat': ['lat', 'teres_major'],
 'tricep': ['triceps'], 'erector': ['erector', 'erector_d'], 'gmed': ['gmed'], 'glute': ['gmax'], 'hamstring': ['ham'], 'calf': ['gastro', 'soleus', 'achilles']}
def comp(v, p, s, bg):
    im = np.asarray(Image.open('out_' + v + '.webp').convert('RGBA')).astype(np.float32) / 255
    lab = np.asarray(Image.open('out_' + v + '_lab.png'))
    def mask(codes):
        vis = [R['vis'].index(r) + 1 for c in codes for r in CODE[c] if r in R['vis']]
        dp = [R['deep'].index(r) + 1 for c in codes for r in CODE[c] if r in R['deep']]
        return np.isin(lab[..., 0], vis), np.isin(lab[..., 1], dp) & ~np.isin(lab[..., 0], vis)
    rgb = im[..., :3].copy(); lum = rgb.mean(2, keepdims=True)
    for codes, col, k in ((s, np.array([1.0, 0.55, 0.45]), .75), (p, np.array([1.0, 0.16, 0.08]), 1.0)):
        mv, md = mask(codes)
        t = np.clip(lum * 1.18, 0, 1) * col
        t = np.clip(t + np.clip(lum - 0.82, 0, 1) * 1.2, 0, 1)
        a = (mv * k + md * k * 0.75)[..., None]
        rgb = rgb * (1 - a) + t * a
    out = np.dstack([rgb, im[..., 3:]])
    b = Image.new('RGBA', (im.shape[1], im.shape[0]), bg); b.alpha_composite(Image.fromarray((out * 255).astype(np.uint8)))
    return b
cases = [(['delt'], ['tricep', 'trap']), (['lat', 'upperback'], ['bicep']), (['quad'], ['glute', 'adductor'])]
for bg, nm in (((255, 255, 255, 255), 'l'), ((24, 28, 31, 255), 'd')):
    ims = []
    for p, s in cases:
        for v in 'fb': ims.append(comp(v, p, s, bg))
    W = sum(i.width for i in ims); o = Image.new('RGBA', (W, ims[0].height))
    x = 0
    for i in ims: o.paste(i, (x, 0)); x += i.width
    o.convert('RGB').save('comp_' + nm + '.png')
print('ok')
