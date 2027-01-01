"""選聲音用的共用工具：口音判讀、音質、聽寫。"""
import io, re, difflib, numpy as np, torch, librosa, whisper, soundfile, subprocess
from pypinyin import lazy_pinyin
import os
torch.set_num_threads(os.cpu_count() or 2)
asr = whisper.load_model('small')
_h = {}
for k in (4, 7): asr.encoder.blocks[k].register_forward_hook(lambda m, i, o, k=k: _h.__setitem__(k, o))
_pe = asr.encoder.positional_embedding.clone()
CN = '零一二三四五六七八九'
def num(m):
    n = int(m.group())
    if n < 10: return CN[n]
    if n < 100: return (CN[n // 10] if n > 19 else '') + '十' + (CN[n % 10] if n % 10 else '')
    return ''.join(CN[int(c)] for c in str(n))
def sound(t): return lazy_pinyin(re.sub(r'[^\u4e00-\u9fff]', '', re.sub(r'\d+', num, t)))
def alike(a, b): return round(difflib.SequenceMatcher(None, sound(a), sound(b), autojunk=False).ratio(), 3)
def load(data):
    """任何音檔 → 16k 單聲道。同一種壓縮處理，減少錄音環境的差別"""
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-' if isinstance(data, bytes) else data, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], input=data if isinstance(data, bytes) else None, stdout=subprocess.PIPE)
    return np.frombuffer(p.stdout, np.float32).copy()
def tidy(w):
    w = librosa.effects.trim(w, top_db=35)[0]
    return w / max(1e-5, np.sqrt(np.mean(w ** 2))) * 0.07
def feat(w):
    """口音特徵：whisper 中間兩層的平均和標準差（只看有聲音的那一段，最多 8 秒）。先濾到電話頻寬，減少麥克風的差別"""
    import scipy.signal as s
    w = s.sosfilt(s.butter(4, [120, 7000], 'bandpass', fs=16000, output='sos'), tidy(w)).astype(np.float32)[:16000 * 8]
    n = int(np.ceil(len(w) / 320)); mel = whisper.log_mel_spectrogram(whisper.pad_or_trim(w, 16000 * 8))
    with torch.inference_mode():
        asr.encoder.positional_embedding = _pe[:400]; asr.encoder(mel[None]); asr.encoder.positional_embedding = _pe
    return np.concatenate([f(_h[k][0, :n], 0) for k in (4, 7) for f in (torch.mean, torch.std)]).astype(np.float32)
def hear(w):
    return asr.transcribe(np.pad(w, 8000), language='zh', fp16=False, initial_prompt='以下是健身教練的口令。')['text'].strip()
def snr(w):
    e = librosa.feature.rms(y=w, frame_length=400, hop_length=160)[0]; d = 20 * np.log10(np.maximum(e, 1e-6))
    return float(np.percentile(d, 90) - np.percentile(d, 8))
def pitch(w):
    f = librosa.yin(w, fmin=65, fmax=400, sr=16000, frame_length=1024); e = librosa.feature.rms(y=w, frame_length=1024, hop_length=256)[0]
    n = min(len(f), len(e)); return float(np.median(f[:n][e[:n] > np.percentile(e, 50)]))
def lively(w):
    """語調起伏：音高離中位數多少個半音（標準差）。太平就像機器"""
    f, v, _ = librosa.pyin(w, fmin=65, fmax=420, sr=16000, frame_length=1024, hop_length=320); f = f[v & ~np.isnan(f)]
    if len(f) < 15: return 0.0
    d = 12 * np.log2(f / np.median(f)); return round(float(np.std(d[np.abs(d) < 11])), 2)
