"""用 MediaTek Research 的 BreezyVoice 把帶練的句子錄成 mp3。在 GitHub Actions 上跑（見 .github/workflows/voice.yml）。
用法：python gen.py <texts.json> <輸出資料夾> <第幾份> <共幾份>，工作目錄要在 BreezyVoice 裡。
每一句錄好之後用 whisper 聽寫回來，跟原文比對讀音；不像就換一個亂數再錄，留最像的那一次。"""
import difflib, json, os, random, re, subprocess, sys, time, types

todo, out, shard, shards = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
os.makedirs(out, exist_ok=True)

units = [{'text': x['text'], 'ids': [x['id']]} for x in todo['lines']]
nums = sorted(todo['nums'], key=lambda x: x['n'])
for g in ([nums[i:i + 5] for i in range(0, len(nums), 5)] if nums and nums[0]['n'] > 10 else [nums[i:i + 10] for i in range(0, len(nums), 10)]):
    units.append({'text': '，'.join(x['text'] for x in g) + '。', 'ids': [x['id'] for x in g], 'nums': [x['text'] for x in g]})
if todo.get('pts'): units.append({'text': '，'.join(x['text'] for x in todo['pts']) + '。', 'ids': [x['id'] for x in todo['pts']], 'nums': [x['text'] for x in todo['pts']]})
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
REF = os.environ['REF_WAV']   # 使用者選的「聲音 2」，由 ref.py 從 Common Voice 台灣（CC0）重新組出來
REF_TEXT = json.load(open(REF[:-4] + '.json', encoding='utf-8'))['text']
# 台灣的讀音跟大陸不同的字，直接標注音
TWR = {'息': 'ㄒㄧ2', '擊': 'ㄐㄧ2', '質': 'ㄓ2', '微': 'ㄨㄟ2', '夾': 'ㄐㄧㄚ2', '股': 'ㄍㄨ3', '期': 'ㄑㄧ2', '突': 'ㄊㄨ2'}
SAY = {'著地': '著[:ㄓㄨㄛ2]地', '跟著': '跟著[:ㄓㄜ5]', '嗶': '嗶[:ㄅㄧ4]'}      # 聽寫發現會唸錯的詞
def mark(t):
    t = ''.join(c + ('[:%s]' % TWR[c] if c in TWR else '') for c in t)
    for k, v in SAY.items(): t = t.replace(k, v)
    return t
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
        w = tts.inference_zero_shot_no_normalize(bv.get_bopomofo_rare(mark(text), g2p), ref_text, ref16)['tts_speech']
    return w.squeeze(0).numpy().astype(np.float32)
def hear(w):
    a = librosa.resample(np.pad(w, SR // 2), orig_sr=SR, target_sr=16000)
    return asr.transcribe(a, language='zh', fp16=False, initial_prompt='以下是健身教練的口令。')['text'].strip()
def level(w):
    loud = np.sqrt(np.mean(np.concatenate([w[a:b] for a, b in librosa.effects.split(w, top_db=30)]) ** 2))
    return w * (10 ** (-17 / 20) / max(loud, 1e-5))      # 太尖的地方由 save() 的限幅器壓下來，每一句聽起來才會一樣大聲
def tighten(w, sr, top=0.55, keep=0.38):
    """句子中間停太久，聽起來像斷掉：超過 top 秒的停頓縮成 keep 秒，前後的空白也剪掉"""
    h = sr // 100; e = np.array([np.sqrt(np.mean(w[i:i + h] ** 2)) for i in range(0, len(w) - h, h)]); q = e < 10 ** (-38 / 20); o, a, i = [], 0, 0
    while i < len(q):
        j = i
        while j < len(q) and q[j]: j += 1
        if j - i > top * 50 and i <= 12: a = max(0, j - 12) * h                       # 開口之前的空白（常有一點換氣聲）
        elif j - i > top * 50 and j >= len(q) - 12: w = w[:(i + 18) * h]; break       # 講完之後的空白
        elif j - i > top * 100:
            m = int(keep * 50); o.append(w[a:(i + m) * h]); a = (j - m) * h
        i = max(j, i + 1)
    return np.concatenate(o + [w[a:]])
def lively(w):
    """語調起伏：音高離中位數多少個半音（標準差）。太平就像機器"""
    a = librosa.resample(w, orig_sr=SR, target_sr=16000); f, v, _ = librosa.pyin(a, fmin=90, fmax=480, sr=16000, frame_length=1024, hop_length=320); f = f[v & ~np.isnan(f)]
    if len(f) < 12: return 0.0, 0
    d = 12 * np.log2(f / np.median(f)); return round(float(np.std(d[np.abs(d) < 11])), 2), round(float(np.median(f)))
def pace(w, n):
    """一秒幾個字（停頓不算）"""
    return n / max(0.1, sum(b - a for a, b in librosa.effects.split(w, top_db=32)) / SR)
def save(w, name, trim=True, slow=1.0):
    w, _ = librosa.effects.trim(w, top_db=45 if trim else 60)
    if trim: w = tighten(w, SR)
    n = int(SR * 0.01); w[:n] *= np.linspace(0, 1, n); w[-n:] *= np.linspace(1, 0, n)
    w = np.concatenate([np.zeros(int(SR * 0.03), np.float32), w, np.zeros(int(SR * (0.16 if trim else 0.08)), np.float32)])
    wav = os.path.join(out, name + '.wav'); soundfile.write(wav, w, SR, subtype='FLOAT')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', ('atempo=%.3f,' % slow if slow < 0.99 else '') + 'alimiter=limit=0.87:attack=3:release=60:level=false', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', os.path.join(out, name + '.mp3')], check=True)
    os.remove(wav); return round(len(w) / SR / slow, 2)
def cut(w, n):
    """把連著唸的字切成 n 段。一個詞裡面也會有很短的空隙（「十三」的 s），所以看哪 n - 1 個空隙最長，而且要明顯比其他的長"""
    for db in (30, 34, 27, 38, 24, 42):
        raw = [list(x) for x in librosa.effects.split(w, top_db=db, frame_length=1024, hop_length=128)]
        if len(raw) < n: continue
        gap = [raw[k + 1][0] - raw[k][1] for k in range(len(raw) - 1)]
        big = sorted(range(len(gap)), key=lambda k: -gap[k])[:n - 1]; rest = [gap[k] for k in range(len(gap)) if k not in big]
        if big and (min(gap[k] for k in big) < SR * 0.05 or (rest and min(gap[k] for k in big) < max(rest) * 1.25)): continue
        seg, a = [], raw[0][0]
        for k in range(len(raw)):
            if k == len(raw) - 1 or k in big:
                seg.append([a, raw[k][1]]); a = raw[k + 1][0] if k < len(raw) - 1 else 0
        size = [b - a for a, b in seg]
        if min(size) < SR * 0.08 or max(size) > 3.2 * float(np.median(size)): continue
        # 「三」「四」開頭的氣音很輕，會被當成靜音切掉，所以往前多留一點，但不碰到前一個字；每個數字再各自調到一樣大聲
        o, end = [], 0
        for a, b in seg:
            o.append(level(w[max(end, a - int(SR * 0.16)):b + int(SR * 0.05)].copy())); end = b + int(SR * 0.05)
        return o
    return None

report = []
for u in units:
    again = u['text'] in old
    n, group = max(1, len(sound(u['text']))), 'nums' in u
    best, t1, tries = None, time.time(), 10 if again else 6 if group or n < 7 else 5
    for k in range(tries):
        w = say(u['text'], (4001 if again else 1986) + k * 7)
        parts = cut(level(w), len(u['ids'])) if group else [level(w)]
        # 數字：切開、調好音量之後再接起來聽寫，才是使用者真的會聽到的
        gap = np.zeros(int(SR * 0.45), np.float32)
        h = hear(np.concatenate([x for p in parts for x in (p, gap)]) if group and parts else w); a = alike(u['text'], h) - (0 if parts else 1)
        li, hz = lively(w); sp = pace(w, n); sec = len(w) / SR
        # 唸對最重要；其次語調不能平、不能拖太長（多半多唸了東西）、音高不能跑掉（換了一個人似的）
        s = min(a, .99) - (.2 if sec / n > .75 and not group and n > 3 else 0) - (.1 if hz and not 195 < hz < 320 else 0) - max(0, sp - 6) * .05 + min(li, 3.5) * .02
        print('%s｜%d｜%.2f｜像 %.2f｜起伏 %.1f｜音高 %d｜一秒 %.1f 字｜%.1f 秒｜%s' % (u['text'], k, s, a, li, hz, sp, sec, h), flush=True)
        if best is None or s > best[0]: best = (s, parts, h, k, a, li, hz, sp)
        if best[4] >= .98 and best[0] >= 1.03 and (k >= 1 or n > 12 or li >= 3): break      # 唸對而且語調夠活才停
    s, parts, h, k, a, li, hz, sp = best
    slow = 1.0 if group else max(.88, min(1.0, 5.2 / sp))      # 講太快的放慢一點，音高不變
    row = {'text': u['text'], 'heard': h, 'score': round(a, 3), 'lively': li, 'pitch': hz, 'pace': round(sp * slow, 1), 'take': k, 'took': round(time.time() - t1), 'files': {}}
    if parts:
        for i, p in zip(u['ids'], parts): row['files'][i] = save(p, i, not group, slow)
    report.append(row)
    json.dump(report, open(os.path.join(out, 'report-%d.json' % shard), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('共 %.0f 秒' % (time.time() - t0))
