"""用 MediaTek Research 的 BreezyVoice 把帶練的句子錄成 mp3。在 GitHub Actions 上跑（見 .github/workflows/voice.yml）。
用法：python gen.py <texts.json> <輸出資料夾> <第幾份> <共幾份>，工作目錄要在 BreezyVoice 裡。
每一句錄好之後用 whisper 聽寫回來，跟原文比對讀音；不像就換一個亂數再錄，留最像的那一次。"""
import difflib, json, os, random, re, subprocess, sys, time, types

todo, out, shard, shards = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
os.makedirs(out, exist_ok=True)

units = [{'text': x['text'], 'ids': [x['id']]} for x in todo['lines']]
nums = sorted(todo['nums'], key=lambda x: x['n'])
for i in range(0, len(nums), 10):
    g = nums[i:i + 10]; units.append({'text': '，'.join(x['text'] for x in g) + '。', 'ids': [x['id'] for x in g], 'nums': [x['text'] for x in g]})
# 每一份各自排一次順序，所以順序一定要固定
# 重錄的句子（聽寫報告裡已經有）：換一批亂數、多試幾次，也跟上次的比，沒有更像就說出來
rep = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report.json')
old = {r['text']: r for r in json.load(open(rep, encoding='utf-8'))} if os.path.exists(rep) else {}
units.sort(key=lambda u: -len(u['text']))
units = units[shard::shards]
if not units: print('這一份沒有要錄的'); sys.exit()

# 我們的句子已經是中文字，不需要把數字、符號轉成中文的那兩個套件，用原樣傳回的替身
class Same:
    def __init__(self, **k): pass
    def normalize(self, t): return t
for name in ('tn', 'tn.chinese', 'tn.english', 'tn.chinese.normalizer', 'tn.english.normalizer'):
    sys.modules[name] = types.ModuleType(name)
sys.modules['tn.chinese.normalizer'].Normalizer = sys.modules['tn.english.normalizer'].Normalizer = Same

sys.path[:0] = [os.getcwd(), os.path.join(os.getcwd(), 'third_party', 'Matcha-TTS')]
import numpy as np, torch, librosa, soundfile, whisper, onnxruntime
# g2pw 沒有指定用什麼跑，這一版的 onnxruntime 一定要指定
_session = onnxruntime.InferenceSession
def cpu_session(*a, **k): k.setdefault('providers', ['CPUExecutionProvider']); return _session(*a, **k)
onnxruntime.InferenceSession = cpu_session
from pypinyin import lazy_pinyin
import single_inference as bv

SR = 22050
REF = 'data/example.wav'      # BreezyVoice 官方 repo 附的示範人聲（Apache-2.0）
REF_TEXT = '在密碼學中，加密是將明文資訊改變為難以讀取的密文內容，使之不可讀的方法。只有擁有解密方法的對象，經由解密過程，才能將密文還原為正常可讀的內容。'
CN = '零一二三四五六七八九'

def num(m):
    n = int(m.group())
    if n < 10: return CN[n]
    if n == 100: return '一百'
    if n < 100: return (CN[n // 10] if n > 19 else '') + '十' + (CN[n % 10] if n % 10 else '')
    return ''.join(CN[int(c)] for c in str(n))
def sound(t): return lazy_pinyin(re.sub(r'[^\u4e00-\u9fff]', '', re.sub(r'\d+', num, t)))
def alike(a, b): return round(difflib.SequenceMatcher(None, sound(a), sound(b), autojunk=False).ratio(), 3)

t0 = time.time()
tts = bv.CustomCosyVoice(os.environ['BV_MODEL'])
g2p = bv.G2PWConverter()
torch.set_num_threads(os.cpu_count() or 2)
asr = whisper.load_model('small')
ref16 = bv.load_wav(REF, 16000)
ref_text = bv.get_bopomofo_rare(REF_TEXT, g2p)
print('載入 %.0f 秒' % (time.time() - t0), flush=True)

def say(text, seed):
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)
    with torch.inference_mode():
        w = tts.inference_zero_shot_no_normalize(bv.get_bopomofo_rare(text, g2p), ref_text, ref16)['tts_speech']
    return w.squeeze(0).numpy().astype(np.float32)
def hear(w):
    a = librosa.resample(np.pad(w, SR // 2), orig_sr=SR, target_sr=16000)
    return asr.transcribe(a, language='zh', fp16=False, initial_prompt='以下是健身教練的口令。')['text'].strip()
def level(w):
    loud = np.sqrt(np.mean(np.concatenate([w[a:b] for a, b in librosa.effects.split(w, top_db=30)]) ** 2))
    g = min(10 ** (-17 / 20) / max(loud, 1e-5), 0.89 / max(np.abs(w).max(), 1e-5))
    return w * g
def save(w, name, trim=True):
    w, _ = librosa.effects.trim(w, top_db=45 if trim else 60)
    n = int(SR * 0.01); w[:n] *= np.linspace(0, 1, n); w[-n:] *= np.linspace(1, 0, n)
    w = np.concatenate([np.zeros(int(SR * 0.03), np.float32), w, np.zeros(int(SR * 0.08), np.float32)])
    wav = os.path.join(out, name + '.wav'); soundfile.write(wav, w, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', os.path.join(out, name + '.mp3')], check=True)
    os.remove(wav); return round(len(w) / SR, 2)
def cut(w, n):
    """把連著唸的數字切成 n 段：試幾種靜音門檻，剛好切出 n 段才算"""
    for db in (30, 34, 27, 38, 24, 42):
        seg = []
        for a, b in librosa.effects.split(w, top_db=db, frame_length=1024, hop_length=128):
            if seg and a - seg[-1][1] < SR * 0.07: seg[-1][1] = b
            else: seg.append([a, b])
        seg = [s for s in seg if s[1] - s[0] > SR * 0.08]
        if len(seg) != n: continue
        # 「三」「四」開頭的氣音很輕，會被當成靜音切掉，所以往前多留一點，但不碰到前一個字；每個數字再各自調到一樣大聲
        o, end = [], 0
        for a, b in seg:
            o.append(level(w[max(end, a - int(SR * 0.16)):b + int(SR * 0.05)].copy())); end = b + int(SR * 0.05)
        return o
    return None

report = []
for u in units:
    again = u['text'] in old
    best, t1, tries = None, time.time(), 10 if again else 6 if 'nums' in u else 4 if len(u['text']) < 8 else 3
    for k in range(tries):
        w = say(u['text'], (4001 if again else 1986) + k * 7)
        parts = cut(level(w), len(u['ids'])) if 'nums' in u else [level(w)]
        # 數字：切開、調好音量之後再接起來聽寫，才是使用者真的會聽到的
        gap = np.zeros(int(SR * 0.45), np.float32)
        h = hear(np.concatenate([x for p in parts for x in (p, gap)]) if 'nums' in u and parts else w); s = alike(u['text'], h) - (0 if parts else 1)
        rate = len(w) / SR / max(1, len(sound(u['text'])))
        if rate > 0.75 and 'nums' not in u: s -= 0.2      # 拖太長，多半是多唸了東西
        print('%s｜%d｜%.2f｜%.1f 秒｜%s' % (u['text'], k, s, len(w) / SR, h), flush=True)
        if best is None or s > best[0]: best = (s, parts, h, k)
        if s >= 0.99: break
    s, parts, h, k = best
    row = {'text': u['text'], 'heard': h, 'score': s, 'take': k, 'took': round(time.time() - t1), 'files': {}}
    if parts:
        for i, p in zip(u['ids'], parts): row['files'][i] = save(p, i, 'nums' not in u)
    report.append(row)
    json.dump(report, open(os.path.join(out, 'report-%d.json' % shard), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('共 %.0f 秒' % (time.time() - t0))
