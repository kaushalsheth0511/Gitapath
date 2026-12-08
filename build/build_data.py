"""Build gita.json for the app from open/public-domain sources + our own meanings.

Sources used:
- Sanskrit verse text: gita/gita verse.json (text is public domain)
- English: Swami Sivananda translation from gita/gita translation.json (Sivananda d. 1963; public domain in India)
- Transliteration (IAST + Gujarati script): generated here with indic_transliteration
- Hindi/Gujarati simple meanings + chapter summaries: written for this app (build/m/*.tsv, chapters.tsv)
Not used: word meanings, other translations/commentaries, chapter summaries from gita/gita (third-party copyrighted text).
"""
import json, re, sys, os
from indic_transliteration import sanscript
from indic_transliteration.sanscript import transliterate

SRC = sys.argv[1]  # path to gita/gita/data
OUT = sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
DEV_DIGITS = str.maketrans("0123456789", "०१२३४५६७८९")

verses = json.load(open(os.path.join(SRC, "verse.json")))
trans = json.load(open(os.path.join(SRC, "translation.json")))
siv = {t["verse_id"]: t["description"].strip() for t in trans if t["authorName"] == "Swami Sivananda"}

SPEAKERS = {
    "धृतराष्ट्र उवाच": "dhritarashtra", "सञ्जय उवाच": "sanjaya", "अर्जुन उवाच": "arjuna",
    "श्रीभगवानुवाच": "krishna", "श्री भगवानुवाच": "krishna",
}

HEAD_RE = re.compile(r"^\s*(धृतराष्ट्र उवाच|सञ्जय उवाच|संजय उवाच|अर्जुन उवाच|श्री ?भगवानुवाच)")
SPK = {"धृतराष्ट्र": "dhritarashtra", "सञ्जय": "sanjaya", "संजय": "sanjaya", "अर्जुन": "arjuna", "श्री": "krishna"}

def clean_sa(text):
    text = re.sub(r"।।\s*\d+\.\d+\s*।।", "", text).strip()
    head = speaker = None
    m = HEAD_RE.match(text)
    if m:
        head = m.group(1).replace("संजय", "सञ्जय")
        speaker = SPK[head.split()[0] if " " in head else "श्री"]
        text = text[m.end():]
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    if len(lines) == 1 and "।" in lines[0].rstrip("।"):  # verse without line breaks
        a, b = lines[0].split("।", 1)
        lines = [a.strip() + "।", b.strip()]
    return head, lines, speaker

def load_tsv(path, ncols):
    rows = {}
    if not os.path.exists(path):
        return rows
    for line in open(path, encoding="utf-8"):
        line = line.rstrip("\n")
        if not line.strip():
            continue
        parts = line.split("|")
        if len(parts) != ncols:
            raise SystemExit(f"{path}: bad line: {line[:80]}")
        rows[parts[0]] = parts[1:]
    return rows

AUD = json.load(open(os.path.join(HERE, "audio_offsets.json")))
MOFF = json.load(open(os.path.join(HERE, "male_offsets.json"))) if os.path.exists(os.path.join(HERE, "male_offsets.json")) else {}
chap_rows = load_tsv(os.path.join(HERE, "chapters.tsv"), 8)
chapters = []
for n in range(1, 19):
    sa, en, hi, gu, s_en, s_hi, s_gu = chap_rows[str(n)]
    chapters.append({
        "n": n, "sa": sa, "gu_script": transliterate(sa, sanscript.DEVANAGARI, sanscript.GUJARATI),
        "iast": transliterate(sa, sanscript.DEVANAGARI, sanscript.IAST),
        "title": {"en": en, "hi": hi, "gu": gu},
        "summary": {"en": s_en, "hi": s_hi, "gu": s_gu}, "count": 0,
        "av": all(os.path.exists(f"/home/claude/gita-app/audio/ch{n}-{k}.mp3") for k in ("f", "fm", "m", "mm")),
    })

out_verses = []
missing = 0
cur = "dhritarashtra"
for v in sorted(verses, key=lambda x: x["id"]):
    c, n = v["chapter_number"], v["verse_number"]
    head, lines, speaker = clean_sa(v["text"])
    cur = speaker or cur
    if (c, n) == (13, 1): cur = "arjuna"   # dataset omits "arjuna uvāca" before 13.1
    if (c, n) == (13, 2): cur = "krishna"
    lines[-1] = lines[-1].rstrip("।").rstrip() + f"\u00a0॥\u00a0{str(n).translate(DEV_DIGITS)}\u00a0॥"
    sa = "\n".join(lines)
    m = load_tsv(os.path.join(HERE, "m", f"{c:02d}.tsv"), 3).get(str(n))
    if not m:
        missing += 1
    def tr(s, to):
        return transliterate(s, sanscript.DEVANAGARI, to)
    out_verses.append({
        "c": c, "v": n, "spk": cur, "a": AUD[str(c)][str(n)], "am": MOFF.get(str(c), {}).get(str(n)),
        "head": head, "head_gu": tr(head, sanscript.GUJARATI) if head else None,
        "head_iast": tr(head, sanscript.IAST) if head else None,
        "sa": sa, "gu_script": tr(sa, sanscript.GUJARATI),
        "iast": tr(re.sub(r"\s*॥.*॥", "", sa).replace("।", "").strip(), sanscript.IAST),
        "en": siv.get(v["id"], ""),
        "hi": m[0] if m else None, "gu": m[1] if m else None,
    })
    chapters[c - 1]["count"] += 1

json.dump({"chapters": chapters, "verses": out_verses}, open(OUT, "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))
print(f"verses={len(out_verses)} missing_meanings={missing} size={os.path.getsize(OUT)//1024}KB")
