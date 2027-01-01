"""用一個參考人聲錄同樣幾句口令。用法：python say.py <refs 資料夾> <輸出> <第幾個> <第幾半：0 或 1>，工作目錄在 BreezyVoice 裡。"""
import sys, os, json, types, random, pickle
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
refd, out, i, part = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(out, exist_ok=True)
refs = json.load(open(refd + '/refs.json', encoding='utf-8'))
refs.append(dict(name='old', text='在密碼學中，加密是將明文資訊改變為難以讀取的密文內容，使之不可讀的方法。只有擁有解密方法的對象，經由解密過程，才能將密文還原為正常可讀的內容。'))
if i >= len(refs): print('沒有這一個'); sys.exit()
R = refs[i]; LINES = json.load(open(here + '/lines.json', encoding='utf-8'))
class Same:
    def __init__(self, **k): pass
    def normalize(self, t): return t
for name in ('tn', 'tn.chinese', 'tn.english', 'tn.chinese.normalizer', 'tn.english.normalizer'): sys.modules[name] = types.ModuleType(name)
sys.modules['tn.chinese.normalizer'].Normalizer = sys.modules['tn.english.normalizer'].Normalizer = Same
sys.path[:0] = [os.getcwd(), os.path.join(os.getcwd(), 'third_party', 'Matcha-TTS')]
from common import *
import onnxruntime
_s = onnxruntime.InferenceSession
def cpu(*a, **k): k.setdefault('providers', ['CPUExecutionProvider']); return _s(*a, **k)
onnxruntime.InferenceSession = cpu
import single_inference as bv
judge = pickle.load(open(refd + '/judge.pkl', 'rb')); tws = lambda w: round(float(judge.predict_proba([feat(w)])[0, 1]), 3)
# 台灣的讀音跟大陸不同的字，直接標注音
TWR = {'息': 'ㄒㄧ2', '擊': 'ㄐㄧ2', '質': 'ㄓ2', '微': 'ㄨㄟ2', '夾': 'ㄐㄧㄚ2', '股': 'ㄍㄨ3', '期': 'ㄑㄧ2', '突': 'ㄊㄨ2'}
# 模型遇到句號會切開、各錄各的，語調就斷掉；改成逗號讓它一口氣講完
mark = lambda t: ''.join(c + ('[:%s]' % TWR[c] if c in TWR else '') for c in t.rstrip('。').replace('。', '，') + '。')
tts, g2p = bv.CustomCosyVoice(os.environ['BV_MODEL']), bv.G2PWConverter()
ref16 = bv.load_wav('data/example.wav' if R['name'] == 'old' else refd + '/%s.wav' % R['name'], 16000); rt = bv.get_bopomofo_rare(R['text'], g2p)
SR = 22050; rep = []
for n, text in enumerate(LINES):
    if n % 2 != part or (R['name'][0] == 'x' and n > 3): continue
    best = None
    for k in range(4):
        seed = 100 * n + k + 5; random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)
        with torch.inference_mode(): w = tts.inference_zero_shot_no_normalize(bv.get_bopomofo_rare(mark(text), g2p), rt, ref16)['tts_speech'].squeeze(0).numpy().astype(np.float32)
        w16 = librosa.resample(w, orig_sr=SR, target_sr=16000); h = hear(w16); a = alike(text, h); t = tws(w16); sec = len(w) / SR; li = lively(w16)
        print('%s｜%s｜%d｜像 %.2f｜台灣 %.2f｜起伏 %.1f｜%.1f 秒｜%s' % (R['name'], text, k, a, t, li, sec, h), flush=True)
        v = min(a, .97) * 4 + t / 2 + min(li, 4.5) / 6 - (.5 if sec / len(sound(text)) > .7 else 0)
        if best is None or v > best[0]: best = (v, w, h, a, t, sec, li)
        if best[3] >= .97 and k >= 2: break
    v, w, h, a, t, sec, li = best
    loud = np.sqrt(np.mean(np.concatenate([w[p:q] for p, q in librosa.effects.split(w, top_db=30)]) ** 2)); w = w * min(10 ** (-17 / 20) / loud, .89 / np.abs(w).max())
    # 最後放上試聽頁前，還要用 ffmpeg 把每個檔調到一樣大聲（-17 LUFS），不然大聲的會比較吃香
    w = np.pad(librosa.effects.trim(w, top_db=45)[0], (700, 1800)); f = '%s/%s-%d' % (out, R['name'], n + 1); soundfile.write(f + '.wav', w, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f + '.wav', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', f + '.mp3'], check=True); os.remove(f + '.wav')
    rep.append(dict(n=n + 1, text=text, heard=h, alike=a, tw=t, lively=li, sec=round(sec, 2), pitch=round(pitch(librosa.resample(w, orig_sr=SR, target_sr=16000)))))
json.dump(dict(R, lines=rep), open('%s/%s-%d.json' % (out, R['name'], part), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('總結', R['name'], '起伏 %.2f' % np.mean([r['lively'] for r in rep]), '台灣口音 %.3f' % np.mean([r['tw'] for r in rep]), '聽寫 %.3f' % np.mean([r['alike'] for r in rep]), '音高', np.median([r['pitch'] for r in rep]))
