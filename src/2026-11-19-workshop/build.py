"""Assemble 2026-11-19-workshop/index.html (usage: build.py).

Main slides come from main_slides.html. Slides 2 to 26 of the October deck
(2026-10-12-updates/index.html) are appended as backup slides, and their
chart code is reused. Captions come from captions.json when it exists.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
OLD = (REPO / "2026-10-12-updates/index.html").read_text(encoding="utf-8")
OUT = REPO / "2026-11-19-workshop/index.html"


def between(text, start, end):
    i = text.index(start) + len(start)
    return text[i:text.index(end, i)]


css = between(OLD, "<style>\n", "</style>") + (HERE / "extra.css").read_text(encoding="utf-8")
backup = between(OLD, "<!-- 2. Updated web site -->", "<!-- 27. Thanks -->")
backup = "<!-- Backup slides from the October deck -->\n<!-- 2. Updated web site -->" + backup
backup = backup.replace('<section class="slide"', '<section class="slide backup"')
# The Whitehead et al. (1985) paper was never found, so it is not cited
backup = backup.replace(' and <b style="color:var(--text)">Whitehead et al. (1985)</b>', '')

js_old = between(OLD, "<script>\n", "/* ---------- Deck engine ---------- */")
js_old = js_old.replace(
    "  pct: 'M5 19L19 5",
    "  speaker: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',\n  pct: 'M5 19L19 5",
)
assert "speaker:" in js_old

cap_file = HERE / "captions.json"
captions = json.loads(cap_file.read_text(encoding="utf-8")) if cap_file.exists() else []

controls = between(OLD, "<!-- Controls -->\n", "<script>")
controls = controls.replace(
    '<button id="bFull"',
    '<button id="bRead" title="Read aloud (R)" aria-label="Read the slides aloud"><span class="ico" data-icon="speaker"></span></button>\n  <button id="bFull"',
)
controls = controls.replace(
    '<tr><td><kbd>T</kbd></td>',
    '<tr><td><kbd>R</kbd></td><td>Read aloud on or off, moves on by itself</td></tr>\n'
    '    <tr><td><kbd>C</kbd></td><td>Captions on or off while reading</td></tr>\n'
    '    <tr><td><kbd>T</kbd></td>',
)
controls = controls.replace("<td>Jump to a slide number</td>", "<td>Jump to a main slide</td>")
controls = controls.replace(
    '<tr><td><kbd>O</kbd> <kbd>Esc</kbd></td><td>Overview of all slides</td></tr>',
    '<tr><td><kbd>O</kbd> <kbd>Esc</kbd></td><td>Overview, including backup slides</td></tr>',
)
controls += '<div id="caption" aria-live="polite"></div>\n<div id="toast" role="status"></div>\n'
assert 'id="bRead"' in controls and "<kbd>R</kbd>" in controls

head = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Multised Workshop Talk</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
<style>
{css}</style>
</head>
<body>
<div id="deck">

"""

html = (
    head
    + (HERE / "main_slides.html").read_text(encoding="utf-8")
    + "\n"
    + backup
    + '<div id="footer"><span>Multised database, preliminary results and challenges</span><span id="footNum"></span></div>\n'
    + '<div id="progress"></div>\n</div>\n\n<!-- Controls -->\n'
    + controls
    + "<script>\n"
    + js_old
    + (HERE / "charts_extra.js").read_text(encoding="utf-8")
    + "/* Narration captions per main slide: [start s, end s, text] */\n"
    + "const CAPTIONS = " + json.dumps(captions, ensure_ascii=False) + ";\n\n"
    + (HERE / "engine.js").read_text(encoding="utf-8")
    + "})();\n</script>\n</body>\n</html>\n"
)
OUT.write_text(html, encoding="utf-8")
n_slides = html.count('<section class="slide')
print(f"wrote {OUT.relative_to(REPO)}, {len(html) // 1024} KB, {n_slides} slides")
