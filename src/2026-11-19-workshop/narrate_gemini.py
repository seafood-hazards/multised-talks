"""Synthesise the narration with Gemini TTS (usage: narrate_gemini.py WORK_DIR [--dry-run] [--retake N,...]).

Outputs:
  2026-11-19-workshop/assets/audio/slide-NN.mp3   one file per main slide, for the read-aloud button
  captions.json      [start, end, text] per sentence, per slide, built into the deck by build.py
  timeline.json      per-slide audio length, used by make_video.py
  WORK_DIR/slide-NN.wav   full-quality audio, used by make_video.py

Voice Sadaltager, en-GB, a friendly conversational style, the Interactions API, and the
key from GEMINI_API_KEY only:

    GEMINI_API_KEY=$(secret-tool lookup service gemini-api) timeout 900 \
        python narrate_gemini.py WORK_DIR

The paid tier allows 100 requests a day, and a request per sentence would need about
125, so each slide is sent in chunks of up to three sentences. Takes are cached in
gemini_takes/ by a hash of what was sent, so only changed chunks cost a request.
A run with every take cached needs no key and no network.
--retake N asks for new takes of slide N on purpose. Caption times inside a chunk are
split by text length and moved to the nearest pause in the audio.
"""
import argparse
import base64
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import time
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
TAKES = HERE / "gemini_takes"
MODEL, VOICE, LANGUAGE = "gemini-3.8-flash-tts", "Sadaltager", "en-GB"
STYLE = "friendly British English, speaking at a natural, conversational pace"
MAX_SENTENCES, MAX_WORDS = 3, 55  # per request
LEAD, GAP, TAIL = 0.5, 0.45, 0.3  # seconds of silence before, between and after chunks
PRICE = 9.0  # US dollars per million audio output tokens (2026)

data = json.loads((HERE / "narration.json").read_text(encoding="utf-8"))


def spoken(text):
    for k, v in data["pronounce"].items():
        text = text.replace(k, v)
    return text


def chunks(sentences):
    """Consecutive sentences grouped into requests of at most MAX_SENTENCES and MAX_WORDS."""
    out, cur = [], []
    for s in sentences:
        if cur and (len(cur) == MAX_SENTENCES or sum(len(x.split()) for x in cur + [s]) > MAX_WORDS):
            out.append(cur); cur = []
        cur.append(s)
    return out + ([cur] if cur else [])


def request_key(text):
    blob = json.dumps([text, VOICE, STYLE, LANGUAGE, MODEL], ensure_ascii=False)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:20]


def synthesise(client, text):
    """One request, waiting on per-minute limits. Returns (wav bytes, output tokens)."""
    from google.genai._gaos.lib.compat_errors import APIConnectionError, APIStatusError
    for attempt in range(6):
        try:
            r = client.interactions.create(
                model=MODEL,
                input=[{"type": "text", "text": text,
                        "annotations": [{"type": "speech_metadata", "style": STYLE}]}],
                response_modalities=["audio"],
                generation_config={"speech_config": [{"voice": VOICE, "language": LANGUAGE}]},
                response_format={"type": "audio", "mime_type": "audio/wav"},
            )
            break
        except APIStatusError as e:
            if e.status_code == 429 and "PerDay" in str(e):
                sys.exit("\nThe daily request quota is used up. Finished chunks are kept: rerun tomorrow.")
            if e.status_code != 429 and e.status_code < 500:
                raise
            m = re.search(r"retryDelay'?\"?:\s*'?\"?(\d+(?:\.\d+)?)s", str(e))
            wait = float(m.group(1)) + 1 if m else min(10 * 2 ** attempt, 120)
        except APIConnectionError:
            wait = min(10 * 2 ** attempt, 120)
        print(f"waiting {wait:.0f} s ... ", end="", flush=True)
        time.sleep(wait)
    else:
        sys.exit("gave up after 6 attempts")
    a = r.output_audio
    if a is None or not a.data:
        sys.exit(f"no audio in the response (status {r.status})")
    wav = a.data if isinstance(a.data, bytes) else base64.b64decode(a.data)
    if wav[:4] != b"RIFF":
        sys.exit(f"expected a WAV file, got {a.mime_type}")
    return wav, r.usage.total_output_tokens


def read_wav(path):
    with wave.open(str(path)) as w:
        assert w.getnchannels() == 1 and w.getsampwidth() == 2
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16), w.getframerate()


def envelope(a, rate, win=0.15):
    """Loudness every 10 ms, smoothed over `win` seconds."""
    hop = rate // 100
    n = len(a) // hop
    rms = np.sqrt((a[:n * hop].astype(np.float64).reshape(n, hop) ** 2).mean(axis=1))
    k = max(1, int(win * 100))
    return np.convolve(rms, np.ones(k) / k, mode="same"), hop


def trim(a, rate):
    """Cut the silence Gemini leaves at both ends, keeping 60 ms."""
    env, hop = envelope(a, rate, 0.03)
    loud = np.nonzero(env > 0.02 * env.max())[0]
    if not len(loud):
        return a
    pad = int(0.06 * rate)
    return a[max(0, loud[0] * hop - pad): min(len(a), (loud[-1] + 1) * hop + pad)]


def boundaries(a, rate, sentences):
    """Where each sentence of a chunk starts and ends, in seconds from the chunk start."""
    dur = len(a) / rate
    if len(sentences) == 1:
        return [0.0, dur]
    env, hop = envelope(a, rate)
    sizes = np.array([len(s) for s in sentences], dtype=float)
    guess = np.cumsum(sizes)[:-1] / sizes.sum() * dur
    cuts = []
    for g in guess:
        lo, hi = int(max(0, g - 0.9) * 100), int(min(dur, g + 0.9) * 100)
        cuts.append((lo + int(np.argmin(env[lo:hi]))) * hop / rate if hi > lo else g)
    return [0.0] + sorted(cuts) + [dur]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("work", type=Path, help="scratch folder for the slide wav files")
    ap.add_argument("--dry-run", action="store_true", help="list the requests, send nothing")
    ap.add_argument("--retake", default="", help="slides to take again even if unchanged, e.g. 3,5")
    args = ap.parse_args()
    retake = {int(x) for x in args.retake.split(",") if x}
    TAKES.mkdir(exist_ok=True)

    plan = []  # (slide, sentences, text, key)
    for i, sentences in enumerate(data["slides"], 1):
        for c in chunks(sentences):
            text = spoken(" ".join(c))
            plan.append((i, c, text, request_key(text)))
    todo = [p for p in plan if p[0] in retake or not (TAKES / f"{p[3]}.wav").exists()]
    print(f"{len(plan)} chunks, {len(todo)} to request (voice {VOICE}, {LANGUAGE}, {MODEL})")
    if args.dry_run:
        for i, c, text, _ in todo:
            print(f"  slide {i}: {text}")
        return

    if todo:
        key = os.environ.get("GEMINI_API_KEY") or sys.exit("GEMINI_API_KEY is not set")
        from google import genai
        client = genai.Client(api_key=key, http_options={"timeout": 120_000})
        tokens = 0
        for n, (i, c, text, k) in enumerate(todo, 1):
            print(f"  {n:2d}/{len(todo)} slide {i} ... ", end="", flush=True)
            wav, used = synthesise(client, text)
            (TAKES / f"{k}.wav").write_bytes(wav)
            (TAKES / f"{k}.json").write_text(json.dumps(
                {"text": text, "voice": VOICE, "style": STYLE, "language": LANGUAGE, "model": MODEL,
                 "output_tokens": used}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            tokens += used
            print(f"{used} tokens")
        print(f"{tokens} audio tokens: about ${tokens * PRICE / 1e6:.2f}")

    out_dir = REPO / "2026-11-19-workshop/assets/audio"
    out_dir.mkdir(parents=True, exist_ok=True)
    args.work.mkdir(parents=True, exist_ok=True)
    captions, timeline = [], []
    for i, sentences in enumerate(data["slides"], 1):
        if not sentences:
            (out_dir / f"slide-{i:02d}.mp3").unlink(missing_ok=True)
            captions.append([]); timeline.append(0)
            continue
        mine = [p for p in plan if p[0] == i]
        rate = read_wav(TAKES / f"{mine[0][3]}.wav")[1]
        sil = lambda s: np.zeros(int(s * rate), dtype=np.int16)
        parts, caps, t = [sil(LEAD)], [], LEAD
        for j, (_, c, _, k) in enumerate(mine):
            a, r = read_wav(TAKES / f"{k}.wav")
            assert r == rate
            a = trim(a, rate)
            b = boundaries(a, rate, c)
            caps += [[round(t + b[m], 2), round(t + b[m + 1], 2), s] for m, s in enumerate(c)]
            gap = TAIL if j == len(mine) - 1 else GAP
            parts += [a, sil(gap)]
            t += len(a) / rate + gap
        audio = np.concatenate(parts)
        wav = args.work / f"slide-{i:02d}.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            w.writeframes(audio.tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-b:a", "64k",
                        str(out_dir / f"slide-{i:02d}.mp3")], check=True)
        captions.append(caps)
        timeline.append(round(len(audio) / rate, 3))
        print(f"slide {i}: {len(audio) / rate:6.1f} s, {sum(len(s.split()) for s in sentences)} words")

    (HERE / "captions.json").write_text(json.dumps(captions, ensure_ascii=False, indent=1), encoding="utf-8")
    (HERE / "timeline.json").write_text(json.dumps(timeline), encoding="utf-8")
    print(f"total {sum(timeline) / 60:.1f} min")


if __name__ == "__main__":
    main()
