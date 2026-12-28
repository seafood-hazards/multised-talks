# Multised talks

Slides from talks about the Multised database, published with GitHub Pages at
<https://seafood-hazards.github.io/multised-talks/>.

| Folder | Talk |
| --- | --- |
| `2026-11-19-workshop/` | Multised database, preliminary results and challenges. Baseline workshop, day 2, Bergen, 19 November 2026. With narration. |
| `2026-10-12-updates/` | Recent Multised updates, 12 October 2026. As given, except the Whitehead et al. (1985) citation was removed because the paper was never found. |
| `2026-08-18-status/` | Multised status update, 18 August 2026. |

Each talk is a single self-contained HTML deck. The workshop talk has its narration in
`assets/audio/`, an AI-generated voice (Google Gemini TTS).

## Changing a talk

The October and August decks are edited directly in their `index.html`.

The workshop deck is built from `src/2026-11-19-workshop/`. Its eight main slides come from
`main_slides.html`, and slides 2 to 26 of the October deck are added as backup slides. So a
change to the October deck also reaches the workshop backup slides at the next build.

You need Python 3 with `numpy` and `google-genai`, `ffmpeg`, and Google Chrome for the video.
`WORK` below is any scratch folder, for example `/tmp/multised-work`.

```bash
cd src/2026-11-19-workshop

# After changing the slides, extra.css, charts_extra.js or engine.js
python build.py

# After changing narration.json, record the changed sentences, then build again
GEMINI_API_KEY=... python narrate_gemini.py WORK
python build.py

# Optional video and SRT captions, written to local/video/
python narrate_gemini.py WORK    # writes the full-quality audio, from the saved takes
python make_video.py WORK
```

Commit and push, and Pages updates the site within a minute or two.

## Files that are not in git

These are kept on the working computer only. `.gitignore` leaves them out.

| Path | What it is | How to get it back |
| --- | --- | --- |
| `src/2026-11-19-workshop/gemini_takes/` | Saved Gemini voice takes, 45 WAV files with a JSON note each, about 29 MB. Needed only to change the narration. | If they are lost, `narrate_gemini.py` asks Gemini for all 45 again. That costs about 0.14 US dollars and 45 of the 100 requests allowed each day, and the voice will sound a little different. |
| `local/video/` | The workshop talk as an MP4 video (28 MB) with an SRT caption file. | Rebuild with `make_video.py`, see above. |
| `local/inputs/ReplyFHF_TypeData_v1_20260427.docx` | EFSA's note on data extraction for trace elements in marine sediment, received in April 2026. | Ask EFSA or the project team. Not ours to publish. |
| `local/inputs/Elements Workshop Agenda.pdf` | Agenda of the Bergen workshop, 18 and 19 November 2026. | From the workshop organisers at the Institute of Marine Research. |
| `local/inputs/Elements in sediments workshop Day 2 questions.pptx` | Questions for day 2 of the workshop. | From the workshop organisers at the Institute of Marine Research. |
| `local/inputs/m608.pdf` | Miljødirektoratet guide M-608, limit values for classifying water, sediment and biota, revised 30 October 2020. | Free to download from miljodirektoratet.no. Search for M-608. |
| `local/inputs/presentation.md` | The brief for the October deck. | Not needed to build anything. |
