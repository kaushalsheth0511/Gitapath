"""Join per-verse recitations into one MP3 per chapter and record each verse's start/end time."""
import json, os, subprocess, wave, sys
SRC = "/home/claude/gita-app/audio"; OUT = "/home/claude/gita-app/audio2"; W = "/home/claude/build/wav"
SR = 22050; GAP = int(0.35 * SR)
offsets = {}
def job(c):
    n = len(os.listdir(f"{SRC}/{c}"))
    frames = bytearray(); offs = {}
    silence = b"\x00\x00" * GAP
    for v in range(1, n + 1):
        w = f"{W}/{c}_{v}.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{SRC}/{c}/{v}.mp3", "-ac", "1", "-ar", str(SR), "-sample_fmt", "s16", w], check=True)
        with wave.open(w) as f:
            data = f.readframes(f.getnframes())
        start = len(frames) // 2
        frames += data
        offs[v] = [round(start / SR, 3), round((len(frames) // 2) / SR, 3)]
        frames += silence
    cw = f"{W}/ch{c}.wav"
    with wave.open(cw, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(bytes(frames))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", cw, "-codec:a", "libmp3lame", "-b:a", "40k", "-ar", str(SR), "-ac", "1", f"{OUT}/ch{c}.mp3"], check=True)
    return c, offs
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(8) as ex:
    for c, offs in ex.map(job, range(1, 19)):
        offsets[c] = offs
json.dump(offsets, open("/home/claude/build/audio_offsets.json", "w"))
print("done")
