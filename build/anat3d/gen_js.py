import json, base64
R = json.load(open('out_regions.json'))
b64 = lambda f, mime: 'data:' + mime + ';base64,' + base64.b64encode(open(f, 'rb').read()).decode()
from PIL import Image
w, h = Image.open('out_f.webp').size
m = json.load(open('meta.json'))
S2 = m['S'] * h / m['H']
row = lambda y: round((m['Y1'] - y) * S2)
js = """/* ============================================================
   肌肉位置圖的人體：BodyParts3D, © The Database Center for Life Science, CC BY 4.0
   （https://creativecommons.org/licenses/by/4.0/，資料：https://dbarchive.biosciencedbc.jp/en/bodyparts3d/）
   經 Human Atlas 與 Dagno 整理（@dagno/anatomy-model 0.1.2）。本專案把每塊肌肉轉成 3D 距離場、依部位加厚後平滑合成一個身體，
   模型缺的腹直肌、背闊肌、腹外斜肌與胸腰筋膜用皮膚表面往內縮的形體補上，再以正交投影渲染成正面、背面兩張灰白圖，並另外存一張標籤圖：
   紅色通道是看得到的肌肉區域編號（ANAT3D.vis，從 1 起算），綠色通道是被蓋住的深層肌肉（ANAT3D.deep）。
   App 依動作要練的部位，把對應區域上紅色。產生的程式在 build/anat3d（fuse3d.cjs、march.cjs、shade4.py），這裡只放結果。
   ============================================================ */
const ANAT3D = {
  w: %d, h: %d,
  upper: [0, %d], lower: [%d, %d],
  vis: %s,
  deep: %s,
  f: '%s',
  b: '%s',
  fl: '%s',
  bl: '%s'
};
/* MUSCLES 的代碼 → 圖上的區域 */
const ANAT3D_MAP = {
  delt: ['delt'], pec: ['pec'], bicep: ['biceps'], forearm: ['forearm_flex', 'forearm_ext'], abs: ['abs'], oblique: ['oblique'],
  hipflex: ['iliopsoas', 'iliopsoas_d'], quad: ['quad'], adductor: ['adductors'], tib: ['tib'], trap: ['trap_desc', 'trap_trans', 'trap_asc'],
  upperback: ['trap_trans', 'trap_asc', 'rhomboid'], rotcuff: ['infraspinatus', 'teres_minor', 'supraspinatus'], lat: ['lat', 'teres_major'],
  tricep: ['triceps'], erector: ['erector', 'erector_d'], gmed: ['gmed'], glute: ['gmax'], hamstring: ['ham'], calf: ['gastro', 'soleus', 'achilles']
};
""" % (w, h, row(0.60), row(1.06), h, json.dumps(R['vis']), json.dumps(R['deep']), b64('out_f.webp', 'image/webp'), b64('out_b.webp', 'image/webp'), b64('out_f_lab.png', 'image/png'), b64('out_b_lab.png', 'image/png'))
open('/home/claude/badminton/src/data-anat3d.js', 'w').write(js)
print(len(js))
