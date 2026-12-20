import json, re, sys
a = json.load(open('/tmp/bp3d_dl/x/package/model/atlas.json'))
P = a['parts']
skip = re.compile(r'rectus$|oblique$|levator palpebrae|arytenoid|cricothyroid|vocalis|thyro-|glossus|veli|uvular|papillary|anal sphincter|coccygeus|levator ani|puborectalis|pubococcygeus|iliococcygeus|perineal|diaphragm|teeth|tooth|gingiva|hyoid$|epiglott|tongue', re.I)
musc_in_skel = re.compile(r'fibularis|tibialis|levator scapulae|subscapularis|iliotibial|serratus|muscle|longus|brevis|major|minor|teres|rhomboid|splenius|scalen', re.I)
sel = []
for i, p in enumerate(P):
    n = p['name']; s = p['system']
    if skip.search(n) and s != 'skeletal': continue
    if s == 'muscular' or (s == 'connective' and re.search(r'calcaneal tendon|tensor fasciae|linea alba|iliotibial', n, re.I)):
        sel.append({'i': i, 'k': 'm'})
    elif s == 'skeletal':
        if re.search(r'tooth|gingiva', n, re.I): continue
        sel.append({'i': i, 'k': 'm' if musc_in_skel.search(n) and not re.search(r'bone|vertebra|rib|costal cartilage|phalan|carpal|tarsal|metac|metat', n, re.I) else 'b'})
    elif s == 'integumentary' and n == 'Skin' and len(sys.argv) > 1:
        sel.append({'i': i, 'k': 's', 'clip': json.loads(sys.argv[1])})
SKIN = next(i for i, p in enumerate(P) if p['name'] == 'Skin')
# 頭、手、腳用皮膚（臉和手指比骨頭自然）；眼睛、耳朵、嘴唇一起畫
for i, p in enumerate(P):
    if re.search(r'External ear', p['name']): sel.append({'i': i, 'k': 's'})
json.dump(sel, open('select.json', 'w'))
# 模型缺腹直肌和背闊肌：另外畫一層皮膚往內推一點，之後只補在露出骨頭或深層肌肉的地方
patch = [{'i': SKIN, 'id': 900002, 'k': 'm', 'clip': [[0, 0.86, 0.175, 1.29]], 'zs': 1, 'zmin': -0.06, 'dz': -0.009, 'strict': 1},
         {'i': SKIN, 'id': 900003, 'k': 'm', 'clip': [[0, 0.9, 0.195, 1.34]], 'zs': -1, 'zmin': -0.06, 'dz': 0.008, 'strict': 1}]
skin = [{'i': SKIN, 'id': 900001, 'k': 's'}] + [x for x in sel if x['k'] == 's' and x['i'] != SKIN]
json.dump(skin, open('kselect.json', 'w'))
json.dump(patch, open('pselect.json', 'w'))
print(len(sel), sum(1 for x in sel if x['k'] == 'm'), sum(1 for x in sel if x['k'] == 'b'))
