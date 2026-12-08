"""Build 4 audio variants per finished chapter from separated stems:
ch{c}-f.mp3 original voice only; ch{c}-fm.mp3 original voice + soft music;
ch{c}-m.mp3 male (one octave lower, same tune) voice only; ch{c}-mm.mp3 male voice + soft music.
Verse timings stay identical to audio_offsets.json. usage: mix_chapters.py [chapters...]"""
import os, sys, json, subprocess, wave, numpy as np, librosa, soundfile as sf
B = "/home/claude/build"; OUT = "/home/claude/gita-app/audio"; SR = 22050; GAP = int(0.35 * SR); MUSIC_GAIN = 0.3
F0LOG = f"{B}/male_shift.json"
shifts = json.load(open(F0LOG)) if os.path.exists(F0LOG) else {}
def f0med(y):
    f = librosa.yin(y, fmin=70, fmax=500, sr=SR, frame_length=2048)
    r = librosa.feature.rms(y=y, frame_length=2048, hop_length=512)[0][:len(f)]
    return float(np.median(f[r > np.percentile(r, 50)]))
def fit(x, n): return x[:n] if len(x) >= n else np.pad(x, (0, n - len(x)))
def male(path, c, v):
    y, _ = librosa.load(path, sr=SR)
    F = f0med(y); key = f"{c}.{v}"
    if F < 190:  # already a male-range voice
        shifts[key] = [round(F), 0]; return y
    shifts[key] = [round(F), -12]
    tmp = f"{B}/sep/_male.wav"
    r1, r2 = 2 ** (-3 / 12), 2 ** (-9 / 12)  # total pitch -12 st (one octave, same notes); formants -3 st
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-af",
                    f"rubberband=pitch={r1}:formant=shifted:pitchq=quality,rubberband=pitch={r2}:formant=preserved:pitchq=quality", tmp], check=True)
    z, _ = librosa.load(tmp, sr=SR)
    return z * (np.sqrt((y ** 2).mean()) / max(np.sqrt((z ** 2).mean()), 1e-9))  # keep loudness same as original voice
def enc(sig, out):
    w = out + ".wav"; sf.write(w, np.clip(sig, -1, 1), SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", w, "-codec:a", "libmp3lame", "-b:a", "24k", "-ar", str(SR), "-ac", "1", out], check=True)
    os.remove(w)
for c in map(int, sys.argv[1:]):
    n = len(os.listdir(f"{B}/audio_verses/{c}"))
    parts = {k: [] for k in ("f", "fm", "m", "mm")}
    for v in range(1, n + 1):
        L = sf.info(f"{B}/wav/{c}_{v}.wav").frames
        voice = fit(librosa.load(f"{B}/sep/{c}_{v}_voice.wav", sr=SR)[0], L)
        music = fit(librosa.load(f"{B}/sep/{c}_{v}_music.wav", sr=SR)[0], L)
        mv = fit(male(f"{B}/sep/{c}_{v}_voice.wav", c, v), L)
        sil = np.zeros(GAP, dtype=np.float32)
        for k, sig in (("f", voice), ("fm", voice + MUSIC_GAIN * music), ("m", mv), ("mm", mv + MUSIC_GAIN * music)):
            parts[k] += [sig.astype(np.float32), sil]
    for k, p in parts.items():
        enc(np.concatenate(p), f"{OUT}/ch{c}-{k}.mp3")
    json.dump(shifts, open(F0LOG, "w"))
    print("chapter", c, "done", flush=True)
