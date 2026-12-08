"""Rebuild chapter audio at 32 kbps.
f / fm : original voice (separated stem) without / with soft music  -> timings audio_offsets.json
m / mm : Brahma Shri Narendra Kapre (courtesy The Matheson Trust) without / with the same soft music bed
         -> timings male_offsets.json"""
import os, sys, json, subprocess, numpy as np, librosa, soundfile as sf
B="/home/claude/build"; OUT="/home/claude/gita-app/audio"; SR=22050; GAP=int(0.35*SR); MG=0.3
seg=json.load(open("/home/claude/kapre/segments2.json"))
kap={}
def kw(f):
    if f not in kap: kap[f]=librosa.load(f"/home/claude/kapre/{f}.wav",sr=SR)[0]
    return kap[f]
def fit(x,n): return x[:n] if len(x)>=n else np.pad(x,(0,n-len(x)))
def loop(x,n,xf=int(0.5*SR)):
    if len(x)>=n or len(x)<2*xf: return fit(x,n)
    out=x.copy()
    while len(out)<n:
        r=np.linspace(0,1,xf); out=np.concatenate([out[:-xf], out[-xf:]*(1-r)+x[:xf]*r, x[xf:]])
    return out[:n]
def fade(x,t=0.25):
    k=min(int(t*SR),len(x)//4); r=np.linspace(0,1,k); x=x.copy(); x[:k]*=r; x[-k:]*=r[::-1]; return x
def rms(x): return np.sqrt((x**2).mean())+1e-9
def enc(sig,out):
    w=out+".wav"; sf.write(w,np.clip(sig,-1,1),SR)
    subprocess.run(["ffmpeg","-v","error","-y","-i",w,"-codec:a","libmp3lame","-b:a","32k","-ar",str(SR),"-ac","1",out],check=True); os.remove(w)
moff=json.load(open(f"{B}/male_offsets.json")) if os.path.exists(f"{B}/male_offsets.json") else {}
for c in map(int,sys.argv[1:]):
    n=len(os.listdir(f"{B}/audio_verses/{c}")); P={k:[] for k in ("f","fm","m","mm")}; pos=0; mo={}
    sil=np.zeros(GAP,dtype=np.float32)
    for v in range(1,n+1):
        L=sf.info(f"{B}/wav/{c}_{v}.wav").frames
        voice=fit(librosa.load(f"{B}/sep/{c}_{v}_voice.wav",sr=SR)[0],L)
        music=fit(librosa.load(f"{B}/sep/{c}_{v}_music.wav",sr=SR)[0],L)
        P["f"]+=[voice,sil]; P["fm"]+=[voice+MG*music,sil]
        f,a,b=seg[f"{c}.{v}"]; a=max(0,a-0.12); b=b+0.25
        k=kw(f)[int(a*SR):int(b*SR)]; k=fade(k*(rms(voice)/rms(k)),0.08)
        mus=fade(loop(music,len(k)))
        mo[v]=[round(pos/SR,3),round((pos+len(k))/SR,3)]; pos+=len(k)+GAP
        P["m"]+=[k.astype(np.float32),sil]; P["mm"]+=[(k+MG*mus).astype(np.float32),sil]
    for key,p in P.items(): enc(np.concatenate(p),f"{OUT}/ch{c}-{key}.mp3")
    moff[str(c)]=mo; json.dump(moff,open(f"{B}/male_offsets.json","w"))
    print("chapter",c,"done",flush=True)
