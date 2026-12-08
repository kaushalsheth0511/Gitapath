# Gita Path — one shloka a day

A free, family-friendly web app (PWA) for learning the Bhagavad Gita. Works on any phone, installs to the home screen, and keeps working offline after first use.

## Features
- All 18 chapters, 701 verses
- Sanskrit in Devanagari, Gujarati script or Roman (IAST)
- Recitation audio for every verse, with repeat 1× / 3× / 5× / 11×, and "listen to whole chapter"
- Voice: original, or male (Brahma Shri Narendra Kapre, courtesy The Matheson Trust); Music checkbox: soft background music on, or voice only
- Simple meaning in Gujarati, Hindi or English; Swami Sivananda's English translation for every verse
- Today tab: one shloka a day, "I learned it", day streak and progress (701)
- Search by word or verse number (e.g. `2.47`), bookmarks and personal notes (saved on the device)

## Run / host
Static files only. Serve the folder with any web server, or turn on GitHub Pages (Settings → Pages → Deploy from branch → `main` / root).

## Sources and licences
- Sanskrit text: public domain.
- Swami Sivananda's English translation, verse text and recitation audio: from the [gita/gita](https://github.com/gita/gita) dataset (released under The Unlicense).
- Gujarati and Hindi simple meanings, chapter titles/summaries: written for this app.
- Transliteration: generated with `indic_transliteration`.
- Not affiliated with any publisher; no content from commercial Gita apps or books is used.

## Rebuilding the data
`build/build_data.py` regenerates `gita.json` from gita/gita plus `build/m/*.tsv` (meanings) and `build/chapters.tsv`. `build/chapter_audio.py` joins the per-verse recitations into one MP3 per chapter and writes the verse timings.

## Audio versions
Each chapter has four 32 kbps files: `chN-f` (original voice only), `chN-fm` (original voice + soft music), `chN-m` (male voice only), `chN-mm` (male voice + soft music). The original recording was split into voice and music with an MDX-Net vocal model (`build/sep_all.py`). The male voice is the traditional recitation by Brahma Shri Narendra Kapre, used with permission of The Matheson Trust; it was split into verses with `build/align2.py` (pauses + syllable counts) and mixed by `build/build_voices.py`. Verse timings: `a` (original) and `am` (male) in `gita.json`.

## Firebase Hosting (gitapath.web.app)
`firebase.json` deploys the app shell and data only; on *.web.app the app streams audio from GitHub Pages (`https://kaushalsheth0511.github.io/Gitapath/audio/`), so GitHub Pages must stay enabled. Deploy with `firebase deploy --only hosting`.
