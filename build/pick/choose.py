"""從 Common Voice（CC0）挑台灣人的參考錄音，並訓練一個分辨台灣／大陸口音的判讀器。只在這台機器上用。
用法：python choose.py <輸出資料夾> <舊錄音資料夾>"""
import sys, json, os, csv, glob, tarfile, collections, random, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import pyarrow.parquet as pq
from huggingface_hub import hf_hub_download
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
out, old = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); random.seed(7)
TW, TWR = 'JacobLinCool/common_voice_19_0_zh-TW', '5f1e8c8bebc09a75993d1353d5e4d622ee40c293'
rows = []
for f in ('data/validated_without_test-00000-of-00003.parquet', 'data/validated_without_test-00001-of-00003.parquet', 'data/test-00000-of-00001.parquet'):
    t = pq.ParquetFile(hf_hub_download(TW, f, repo_type='dataset', revision=TWR))
    for g in range(t.num_row_groups): rows += [dict(r, src=f) for r in t.read_row_group(g).to_pylist()]
print('台灣', len(rows), '句', len({r['client_id'] for r in rows}), '人', flush=True)
print(collections.Counter(r['accents'] for r in rows).most_common(25)); print(collections.Counter(r['gender'] for r in rows), flush=True)
CN_, CNR = 'fsicoli/common_voice_15_0', '825ae3dd8e497c9d9623305ea4ee7e88148474a7'
tsv = list(csv.DictReader(open(hf_hub_download(CN_, 'transcript/zh-CN/test.tsv', repo_type='dataset', revision=CNR), encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE))
print('大陸', len(tsv), '句', len({r['client_id'] for r in tsv}), '人', collections.Counter(r['accents'] for r in tsv).most_common(25), flush=True)
def byspk(rs):
    d = collections.defaultdict(list)
    for r in rs: d[r['client_id']].append(r)
    return d
bad = ('臺', '台', 'aiwan')
cn = byspk([r for r in tsv if not any(b in (r['accents'] or '') for b in bad)])
tw = byspk([r for r in rows if r['down_votes'] == 0 and r['up_votes'] >= 2])
cnk = sorted(cn); twk = sorted(tw); random.shuffle(cnk); random.shuffle(twk); N = 650
want = {cn[k][0]['path']: k for k in cnk[:N]}; wav = {}
with tarfile.open(hf_hub_download(CN_, 'audio/zh-CN/test/zh-CN_test_0.tar', repo_type='dataset', revision=CNR)) as t:
    for m in t:
        b = os.path.basename(m.name)
        if b in want: wav[b] = t.extractfile(m).read()
X, y, who = [], [], []
def add(b, lab, k):
    w = load(b)
    if len(w) < 16000: return
    X.append(feat(w)); y.append(lab); who.append(k)
for b, k in want.items():
    if b in wav: add(wav[b], 0, k)
for k in twk[:N]: add(tw[k][0]['audio']['bytes'], 1, k)
X, y = np.array(X), np.array(y); print('訓練資料', X.shape, y.mean(), flush=True)
ix = np.random.RandomState(1).permutation(len(y)); cut = len(y) * 3 // 4; a, b = ix[:cut], ix[cut:]
new = lambda: make_pipeline(StandardScaler(), LogisticRegression(C=0.003, max_iter=3000))
m = new().fit(X[a], y[a]); p = m.predict_proba(X[b])[:, 1]
print('沒聽過的人，判對 %.3f（台灣 %.3f、大陸 %.3f）' % (((p > .5) == y[b]).mean(), (p[y[b] == 1] > .5).mean(), (p[y[b] == 0] < .5).mean()), flush=True)
m = new().fit(X, y); pickle.dump(m, open(out + '/judge.pkl', 'wb'))
tws = lambda w: round(float(m.predict_proba([feat(w)])[0, 1]), 3)
print('官方示範人聲（現在的聲音）的台灣口音分數：', tws(load('bv/data/example.wav')))
print('官方示範人聲的語調起伏', lively(load('bv/data/example.wav')))
s = [tws(load(f)) for f in sorted(glob.glob(old + '/*.mp3')) if os.path.getsize(f) > 9000][:60]
print('現在上線的錄音 %d 句，平均 %.3f、中位 %.3f' % (len(s), np.mean(s), np.median(s)), flush=True)
# 挑人：至少 4 句、音質乾淨、口音分數高、聽寫對得上
seen = set(twk[:N]); cand = []
for k in twk:
    r = tw[k]; g = (r[0]['gender'] or '')
    if len(r) < 4 or not g.startswith('female') or 'teen' in (r[0]['age'] or 'teens'): continue      # 只找成年女聲
    o = []
    for c in r[:8]:
        w = load(c['audio']['bytes']); 
        if len(w) > 24000: o.append((snr(w), float(np.max(np.abs(w))), w, c))
    o = [z for z in o if z[1] < .99]
    if len(o) < 3: continue
    cand.append((np.mean([z[0] for z in o]), k, 'f' if g[0] == 'f' else 'm', o))
print('有資格的人', len(cand), flush=True)
res = []
for g in 'f':
    top = sorted([c for c in cand if c[2] == g], key=lambda c: -c[0])[:70]
    for q, k, _, o in top:
        z = []
        for sn, _, w, c in o:
            t = alike(c['sentence'], hear(w))
            if t > .9: z.append((tws(w), sn, t, w, c))
        if len(z) < 2: continue
        z.sort(key=lambda v: -(v[0] + v[1] / 100)); pick, L = [], 0
        for v in z:
            n = len(librosa.effects.trim(v[3], top_db=35)[0]) / 16000
            if L + n > 13: continue
            pick.append(v); L += n
            if L > 7.5: break
        if L < 4.5: continue
        ac = float(np.mean([v[0] for v in z])); full = np.concatenate([v[3] for v in pick]); syl = sum(len(sound(v[4]['sentence'])) for v in pick) / L
        li = float(np.mean([lively(v[3]) for v in pick]))
        res.append(dict(sex=g, lively=round(li, 2), score=ac + min(q, 60) / 200 + .2 * min(li, 5) + .4 * min(max((pitch(full) - 180) / 70, 0), 1.2), accent=round(ac, 3), snr=round(float(q), 1), sec=round(L, 1), pitch=round(pitch(full)), rate=round(syl, 2), age=pick[0][4]['age'], born=pick[0][4]['accents'], pick=pick, k=k))
        print({a: b for a, b in res[-1].items() if a not in ('pick', 'k')}, flush=True)
def write(name, pick):
    gap = np.zeros(4000, np.float32); w = np.concatenate([x for v in pick for x in (tidy(v[3]), gap)])
    w = w * min(1, .9 / np.abs(w).max()); soundfile.write(out + '/%s.wav' % name, w, 16000)
    return ''.join(v[4]['sentence'].strip().rstrip('。，,.！!？?') + '。' for v in pick)
refs = []
for g, n in (('f', 8),):
    for i, r in enumerate(sorted([r for r in res if r['sex'] == g and r['accent'] > .7 and r['rate'] > 3], key=lambda r: -r['score'])[:n]):
        name = '%s%d' % (g, i + 1)
        refs.append(dict(name=name, text=write(name, r['pick']), src=[dict(file=v[4]['src'], sentence_id=v[4]['sentence_id'], sentence=v[4]['sentence']) for v in r['pick']], **{a: r[a] for a in ('accent', 'snr', 'sec', 'pitch', 'rate', 'lively', 'born')}))
# 對照組：兩個大陸人當參考，看判讀器分不分得出合成出來的口音（不會公開）
n = 0
for k in cnk[:N]:
    r = cn[k][0]
    if r['path'] not in wav: continue
    w = load(wav[r['path']])
    if snr(w) < 38 or not 5 < len(w) / 16000 < 9 or tws(w) > .1 or alike(r['sentence'], hear(w)) < .95: continue
    n += 1; refs.append(dict(name='x%d' % n, text=write('x%d' % n, [(0, 0, 0, w, r)]), src=[], accent=tws(w)))
    break
json.dump(refs, open(out + '/refs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for r in refs: print('選中', r['name'], r['accent'], r.get('snr'), r.get('pitch'), r.get('rate'), r.get('lively'), r.get('born'), r['text'])
