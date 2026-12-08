"""Split Kapre recitation files into verses.
1) cut each file into 'units' at pauses >= GAP seconds
2) dynamic programming: assign consecutive units to the expected item sequence
   (optional chapter intro, each verse, chapter colophon), minimising mismatch between
   unit-group duration and duration expected from the verse's syllable count.
Writes segments.json: {"c.v": [file, start, end]}"""
import json, re, numpy as np, librosa, sys
GAP = 0.42
FILES = {"sa-hi-gita01-03": [1, 2, 3], "GitaAdhyay04-07": [4, 5, 6, 7], "GitaAdhyay08-11": [8, 9, 10, 11],
         "GitaAdhyay12-17": [12, 13, 14, 15, 16, 17], "GitaAdhyay18-18": [18]}
D = json.load(open("/home/claude/gita-app/gita.json"))
V = D["verses"]
VOW = re.compile(r"ai|au|[aāiīuūṛṝḷeo]")
def syl(t): return len(VOW.findall((t or "").lower()))
def units(path):
    y, sr = librosa.load(path, sr=22050); hop = 220
    r = librosa.feature.rms(y=y, frame_length=882, hop_length=hop)[0]; db = 20 * np.log10(r + 1e-9)
    thr = np.percentile(db, 15) + 8; sil = db < thr
    t = lambda i: i * hop / sr
    segs = []; i = 0; n = len(sil); start = None
    while i < n:
        if sil[i]:
            j = i
            while j < n and sil[j]: j += 1
            if (j - i) * hop / sr >= GAP or j == n:
                if start is not None: segs.append([t(start), t(i), (j - i) * hop / sr])
                start = None
            i = j
        else:
            if start is None: start = i
            i += 1
    if start is not None: segs.append([t(start), t(n), 0])
    return segs, len(y) / sr  # [start, end, gap_after]

def align(segs, items):
    # items: list of (key, syllables, optional)
    speech = sum(e - s for s, e, _ in segs)
    req = sum(s for _, s, o in items if not o)
    rate = speech / (req * 1.03)  # sec per syllable (allow for optional parts)
    U, I = len(segs), len(items)
    INF = 1e18
    cost = np.full((I + 1, U + 1), INF); back = np.zeros((I + 1, U + 1), dtype=int)
    cost[0, 0] = 0
    dur = lambda a, b: segs[b - 1][1] - segs[a][0]
    MAXM = 14
    for i in range(1, I + 1):
        key, sy, opt = items[i - 1]
        exp = sy * rate
        for u in range(0, U + 1):
            best, arg = INF, -1
            if opt and cost[i - 1, u] < best: best, arg = cost[i - 1, u] + 0.3, u  # skip optional item
            for m in range(1, min(MAXM, u) + 1):
                a = u - m
                if cost[i - 1, a] >= INF: continue
                d = dur(a, u)
                if opt: c = 0.2 + max(0, (d - 40) / 10) ** 2
                else: c = (np.log(d / exp)) ** 2 * 6
                # prefer item boundaries at long pauses
                g = segs[u - 1][2]
                c += 0.6 * max(0, 0.9 - g)
                if cost[i - 1, a] + c < best: best, arg = cost[i - 1, a] + c, a
            cost[i, u], back[i, u] = best, arg
    out = {}; u = U
    for i in range(I, 0, -1):
        a = back[i, u]
        if a < u: out[items[i - 1][0]] = (segs[a][0], segs[u - 1][1])
        u = a
    return out, rate, cost[I, U]

if __name__ == "__main__":
    res = {}
    for f, chs in FILES.items():
        segs, total = units(f"/home/claude/kapre/{f}.wav")
        items = []
        for c in chs:
            items.append((f"intro{c}", 8, True))
            for v in [x for x in V if x["c"] == c]:
                items.append((f"{c}.{v['v']}", syl(v["iast"]) + syl(v.get("head_iast")), False))
            items.append((f"colophon{c}", 50, True))
        out, rate, tot = align(segs, items)
        print(f, "units", len(segs), "items", len(items), "rate", round(rate, 3), "cost", round(tot, 1), flush=True)
        for k, (s, e) in out.items(): res[k] = [f, round(s, 2), round(e, 2)]
    json.dump(res, open("/home/claude/kapre/segments.json", "w"), indent=0)
    print("verses aligned", sum(1 for k in res if "." in k))
