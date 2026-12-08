"""Line-level alignment: each verse = optional speaker header + its half-verses (2 lines, or 2 pairs of lines
for 4-line metres). Items are matched to pause-separated units by dynamic programming."""
import json, re, numpy as np
from align import units, FILES, syl, V
def verse_items(v):
    key = f"{v['c']}.{v['v']}"
    lines = [l for l in v["iast"].split("\n") if l.strip()]
    if len(lines) == 4: lines = [lines[0] + " " + lines[1], lines[2] + " " + lines[3]]
    elif len(lines) == 3: lines = [lines[0] + " " + lines[1], lines[2]]
    it = []
    if v.get("head_iast"): it.append((key, "head", syl(v["head_iast"]), "head"))
    for i, l in enumerate(lines): it.append((key, f"l{i}", syl(l), "line"))
    return it
def align(segs, items):
    speech = sum(e - s for s, e, _ in segs)
    req = sum(x[2] for x in items if x[3] in ("line", "head"))
    rate = speech / (req * 1.08)
    U, I = len(segs), len(items); INF = 1e18
    cost = np.full((I + 1, U + 1), INF); back = np.zeros((I + 1, U + 1), dtype=int); cost[0, 0] = 0
    for i in range(1, I + 1):
        key, part, sy, kind = items[i - 1]
        maxm = 30 if kind == "opt" else 3
        for u in range(U + 1):
            best, arg = INF, -1
            if kind in ("opt", "head"):
                sk = cost[i - 1, u] + (0.2 if kind == "opt" else 2.5)
                if sk < best: best, arg = sk, u
            for m in range(1, min(maxm, u) + 1):
                a = u - m; pc = cost[i - 1, a]
                if pc >= INF: continue
                d = segs[u - 1][1] - segs[a][0]
                if kind == "opt": c = 0.2 + 0.02 * m + max(0, (d - 60) / 10) ** 2
                else: c = 8 * np.log(d / (sy * rate)) ** 2 + 0.8 * (m - 1)
                if pc + c < best: best, arg = pc + c, a
            cost[i, u], back[i, u] = best, arg
    spans = {}; u = U
    for i in range(I, 0, -1):
        a = back[i, u]
        if a < u:
            key = items[i - 1][0]; s0, e0 = segs[a][0], segs[u - 1][1]
            if key in spans: spans[key] = (min(s0, spans[key][0]), max(e0, spans[key][1]))
            else: spans[key] = (s0, e0)
        u = a
    return spans, rate, cost[I, U]
if __name__ == "__main__":
    res = {}
    for f, chs in FILES.items():
        segs, _ = units(f"/home/claude/kapre/{f}.wav")
        items = []
        for c in chs:
            items.append((f"intro{c}", "", 0, "opt"))
            for v in [x for x in V if x["c"] == c]: items += verse_items(v)
            items.append((f"colophon{c}", "", 0, "opt"))
        spans, rate, tot = align(segs, items)
        print(f, "units", len(segs), "items", len(items), "rate", round(rate, 3), "cost", round(tot, 1), flush=True)
        for k, (s, e) in spans.items(): res[k] = [f, round(s, 2), round(e, 2)]
    json.dump(res, open("/home/claude/kapre/segments2.json", "w"))
    old = json.load(open("/home/claude/kapre/segments.json"))
    diff = [k for k in res if "." in k and abs(res[k][1] - old[k][1]) > 1.5]
    print("verses", sum("." in k for k in res), "differ from first split:", len(diff), diff[:60])
    print({k: (round(v[2] - v[1], 1)) for k, v in res.items() if "." not in k})
