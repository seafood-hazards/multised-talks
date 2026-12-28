"""Join the slides and narration into an MP4 plus an SRT caption file (usage: make_video.py WORK_DIR).

Run narrate_gemini.py WORK_DIR and build.py first. The slide-NN.wav files come from
WORK_DIR. The slides are rendered there with headless Chrome at 1920x1080, light theme,
with ?video, which hides the controls. The video goes to local/video/, which is not in git.
"""
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
DECK = REPO / "2026-11-19-workshop/index.html"
OUT = REPO / "local/video"
HOLD = 1.0  # seconds the slide stays after its narration ends
SILENT = 4.0  # seconds shown for a slide without narration

work = Path(sys.argv[1]).resolve()
timeline = json.loads((HERE / "timeline.json").read_text())
captions = json.loads((HERE / "captions.json").read_text(encoding="utf-8"))
shots = work / "shots"
shots.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

for i in range(1, len(timeline) + 1):
    subprocess.run([
        "google-chrome", "--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1920,1080",
        "--force-device-scale-factor=1", "--virtual-time-budget=5000", f"--user-data-dir={work / 'chrome'}",
        f"--screenshot={shots / f'light-{i}.png'}", f"{DECK.as_uri()}?video&theme=light#{i}"],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

seg_len = lambda dur: dur + HOLD if dur else SILENT
segs = []
for i, dur in enumerate(timeline, 1):
    seg = work / f"seg-{i:02d}.mp4"
    audio_in = ["-i", str(work / f"slide-{i:02d}.wav"), "-af", f"apad=pad_dur={HOLD}"] if dur else \
        ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-loop", "1", "-framerate", "30", "-i", str(shots / f"light-{i}.png"),
        *audio_in, "-t", f"{seg_len(dur):.3f}",
        "-c:v", "libx264", "-tune", "stillimage", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", str(seg)], check=True)
    segs.append(seg)

lst = work / "list.txt"
lst.write_text("".join(f"file '{s}'\n" for s in segs))
out = OUT / "multised_workshop_20261119.mp4"
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
                "-c", "copy", "-movflags", "+faststart", str(out)], check=True)


def ts(t):
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


lines, n, offset = [], 0, 0.0
for dur, caps in zip(timeline, captions):
    for a, b, text in caps:
        n += 1
        lines.append(f"{n}\n{ts(offset + a)} --> {ts(offset + b)}\n{text}\n")
    offset += seg_len(dur)
(OUT / "multised_workshop_20261119.srt").write_text("\n".join(lines), encoding="utf-8")
print(f"{out.relative_to(REPO)}: {offset / 60:.1f} min, {n} captions")
