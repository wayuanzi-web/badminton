"""把使用者選的參考人聲重新組出來：Common Voice 台灣（CC0）裡同一個人的幾句錄音。用法：python ref.py <report.json> <名字> <輸出.wav>。只在錄音的機器上用，不放進 repo。"""
import sys, os, json, collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pick'))
from common import *
import pyarrow.parquet as pq
from huggingface_hub import hf_hub_download
R = [r for r in json.load(open(sys.argv[1], encoding='utf-8')) if r['name'] == sys.argv[2]][0]
hit = collections.defaultdict(list)
for f in sorted({s['file'] for s in R['src']}):
    ids = {s['sentence_id'] for s in R['src'] if s['file'] == f}
    t = pq.ParquetFile(hf_hub_download('JacobLinCool/common_voice_19_0_zh-TW', f, repo_type='dataset', revision='5f1e8c8bebc09a75993d1353d5e4d622ee40c293'))
    for g in range(t.num_row_groups):
        for r in t.read_row_group(g).to_pylist():
            if r['sentence_id'] in ids and r['down_votes'] == 0 and r['up_votes'] >= 2: hit[(f, r['sentence_id'])].append(r)
need = [(s['file'], s['sentence_id']) for s in R['src']]
who = set.intersection(*[{r['client_id'] for r in hit[k]} for k in need])
assert len(who) == 1, '同一個人要剛好找到一位：%d' % len(who)
who = who.pop(); rows = [[r for r in hit[k] if r['client_id'] == who][0] for k in need]
gap = np.zeros(4000, np.float32); w = np.concatenate([x for r in rows for x in (tidy(load(r['audio']['bytes'])), gap)]); w = w * min(1, .9 / np.abs(w).max())
text = ''.join(r['sentence'].strip().rstrip('。，,.！!？?') + '。' for r in rows)
assert text == R['text'], text + ' / ' + R['text']
soundfile.write(sys.argv[3], w, 16000); json.dump({'text': text}, open(sys.argv[3][:-4] + '.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('參考人聲', text, '%.1f 秒' % (len(w) / 16000), '音高 %.0f' % pitch(w), '（挑的時候是 %s）' % R['pitch'])
