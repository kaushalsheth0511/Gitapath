"""Run voice/music separation over every verse (resumable). Writes sep/{c}_{v}_voice.wav and _music.wav."""
import os, sys, time, numpy as np, librosa, soundfile as sf, onnxruntime as ort
sys.argv = [sys.argv[0]]
import importlib.util
spec = importlib.util.spec_from_file_location("sepf", "/home/claude/build/separate_fast.py"); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
so = ort.SessionOptions(); so.intra_op_num_threads = 2
sess = ort.InferenceSession("/home/claude/models/UVR_MDXNET_9482.onnx", so, providers=["CPUExecutionProvider"])
SRC = "/home/claude/build/audio_verses"; OUT = "/home/claude/build/sep"
t0 = time.time(); done = 0
for c in range(1, 19):
    for v in range(1, len(os.listdir(f"{SRC}/{c}")) + 1):
        ov, om = f"{OUT}/{c}_{v}_voice.wav", f"{OUT}/{c}_{v}_music.wav"
        if os.path.exists(om): continue
        y, _ = librosa.load(f"{SRC}/{c}/{v}.mp3", sr=m.SR, mono=True)
        voc = m.separate(sess, np.stack([y, y])).mean(0)
        sf.write(ov + ".tmp.wav", librosa.resample(voc, orig_sr=m.SR, target_sr=22050), 22050)
        sf.write(om + ".tmp.wav", librosa.resample(y - voc, orig_sr=m.SR, target_sr=22050), 22050)
        os.replace(ov + ".tmp.wav", ov); os.replace(om + ".tmp.wav", om)
        done += 1
        print(f"{c}.{v} done {done} elapsed {time.time()-t0:.0f}s", flush=True)
print("ALL DONE", flush=True)
