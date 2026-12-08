"""Split a recitation into voice and background music with an MDX-Net ONNX model (Kim_Vocal_2).

usage: separate.py MODEL IN.wav OUT_voice.wav OUT_music.wav
Input: any audio; processed as stereo 44.1 kHz. Outputs are mono 22.05 kHz.
"""
import sys, numpy as np, librosa, soundfile as sf, onnxruntime as ort

N_FFT, HOP, DIM_F, DIM_T, SR = 7680, 1024, 3072, 256, 44100
TRIM = N_FFT // 2
CHUNK = HOP * (DIM_T - 1)
GEN = CHUNK - 2 * TRIM

def stft(x):  # x: (B, 2, L) -> (B, 4, DIM_F, DIM_T)
    out = []
    for b in x:
        chans = []
        for ch in b:
            S = librosa.stft(ch, n_fft=N_FFT, hop_length=HOP, window="hann", center=True, pad_mode="reflect")
            chans += [S.real, S.imag]
        out.append(np.stack(chans)[:, :DIM_F, :DIM_T])
    return np.asarray(out, dtype=np.float32)

def istft(S):  # (B, 4, DIM_F, DIM_T) -> (B, 2, CHUNK)
    nb = N_FFT // 2 + 1
    out = []
    for b in S:
        full = np.zeros((4, nb, b.shape[2]), dtype=np.float32)
        full[:, :DIM_F] = b
        chans = [librosa.istft(full[2 * i] + 1j * full[2 * i + 1], n_fft=N_FFT, hop_length=HOP,
                               window="hann", center=True, length=CHUNK) for i in range(2)]
        out.append(np.stack(chans))
    return np.asarray(out)

def separate(sess, mix):  # mix: (2, L) at 44.1k -> vocals (2, L)
    n = mix.shape[1]
    pad = GEN - n % GEN
    mp = np.concatenate([np.zeros((2, TRIM)), mix, np.zeros((2, pad)), np.zeros((2, TRIM))], 1).astype(np.float32)
    waves = np.asarray([mp[:, i:i + CHUNK] for i in range(0, n + pad, GEN)])
    outs = []
    for i in range(0, len(waves), 2):
        spec = stft(waves[i:i + 2])
        pred = sess.run(None, {"input": spec})[0]
        outs.append(istft(pred)[:, :, TRIM:-TRIM])
    voc = np.concatenate([w for o in outs for w in o], 1)
    return voc[:, :n] * 1.009

if __name__ == "__main__":
    model, src, out_v, out_m = sys.argv[1:5]
    so = ort.SessionOptions(); so.intra_op_num_threads = 2
    sess = ort.InferenceSession(model, so, providers=["CPUExecutionProvider"])
    y, _ = librosa.load(src, sr=SR, mono=True)
    mix = np.stack([y, y])
    voc = separate(sess, mix).mean(0)
    music = y - voc
    sf.write(out_v, librosa.resample(voc, orig_sr=SR, target_sr=22050), 22050)
    sf.write(out_m, librosa.resample(music, orig_sr=SR, target_sr=22050), 22050)
