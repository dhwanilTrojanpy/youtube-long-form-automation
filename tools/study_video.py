#!/usr/bin/env python3
"""Study any YouTube video or channel (or a local video file).

  .venv/bin/python tools/study_video.py "https://youtu.be/ID"
  .venv/bin/python tools/study_video.py "@handle" --count 6
  .venv/bin/python tools/study_video.py "Channel Name" --count 4 --kind long
  .venv/bin/python tools/study_video.py /path/to/video.mp4

For each video it saves a folder with the video, audio, transcript, one frame per
shot, contact sheets, the audio pattern and TIMELINE.md, which lines up picture,
words and sound second by second. Needs ffmpeg, yt-dlp, numpy and Pillow.
faster-whisper is only used when a video has no captions.
"""
import argparse, difflib, json, math, re, shutil, subprocess, sys, time, unicodedata
from datetime import date
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FPS = 10            # sampling rate for shot detection
SR = 16000          # audio analysis rate
HOP = 0.05          # audio analysis step in seconds


def say(*a):
    print(*a, flush=True)


def run(cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True)
    if r.returncode:
        raise RuntimeError(f"{cmd[0]} failed: {r.stderr.decode(errors='replace')[-500:]}")
    return r.stdout


def slug(s, n=60):
    s = unicodedata.normalize("NFKC", s or "")
    s = re.sub(r"[^\w]+", "-", s, flags=re.UNICODE).strip("-_").lower()
    return s[:n].strip("-") or "untitled"


def clock(t):
    t = max(0, t)
    return f"{int(t // 60)}:{t % 60:04.1f}"


# ---------------------------------------------------------------- YouTube

def ydl(opts=None):
    import yt_dlp
    base = {"quiet": True, "no_warnings": True, "noprogress": True, "retries": 5,
            "extractor_retries": 3, "sleep_interval_requests": 1}
    return yt_dlp.YoutubeDL({**base, **(opts or {})})


def video_id(s):
    m = re.search(r"(?:youtu\.be/|[?&]v=|/shorts/|/live/|/embed/)([\w-]{11})", s)
    return m.group(1) if m else None


def channel_url(s):
    """Channel link, @handle or plain name -> channel base URL."""
    m = re.search(r"youtube\.com/((?:@[^/?#\s]+)|(?:channel|c|user)/[^/?#\s]+)", s)
    if m:
        return "https://www.youtube.com/" + m.group(1)
    if s.startswith("@"):
        return "https://www.youtube.com/" + s
    from urllib.parse import quote_plus
    url = f"https://www.youtube.com/results?search_query={quote_plus(s)}&sp=EgIQAg%3D%3D"
    with ydl({"extract_flat": True, "playlistend": 8}) as y:
        found = [e for e in (y.extract_info(url, download=False).get("entries") or []) if e]
    if not found:
        raise RuntimeError(f"No channel found called '{s}'. Give the channel link instead.")
    name = lambda e: e.get("channel") or e.get("title") or ""
    norm = lambda x: re.sub(r"\W", "", x).lower()
    best = max(found, key=lambda e: difflib.SequenceMatcher(None, norm(name(e)), norm(s)).ratio())
    say(f"Channel match: {name(best)}  {best.get('url')}")
    others = [name(e) for e in found if e is not best][:4]
    if others:
        say("Other matches (give the link if you meant one of these):", ", ".join(others))
    return best.get("channel_url") or best["url"]


def pick_from_channel(base, count, kind):
    """Half most viewed, half newest, split between long videos and Shorts."""
    listing, name = {}, None
    for tab, label in (("videos", "long"), ("shorts", "short")):
        if kind not in ("both", label):
            continue
        try:
            with ydl({"extract_flat": True, "playlistend": ARGS.scan}) as y:
                info = y.extract_info(f"{base}/{tab}", download=False)
        except Exception as e:
            if "does not have a" in str(e):
                continue            # the channel simply has no such tab
            raise
        name = name or info.get("channel") or info.get("title")
        listing[label] = [{"id": e["id"], "title": e.get("title"), "views": e.get("view_count"),
                           "seconds": e.get("duration"), "kind": label, "order": i}
                          for i, e in enumerate(info.get("entries") or []) if e and e.get("id")]
    listing = {k: v for k, v in listing.items() if v}
    if not listing:
        raise RuntimeError("No public videos found on that channel.")
    picks, labels = [], list(listing)
    for n, label in enumerate(labels):
        want = count // len(labels) + (1 if n < count % len(labels) else 0)
        vids = listing[label]
        top = sorted(vids, key=lambda v: -(v["views"] or 0))[:math.ceil(want / 2)]
        for v in top:
            v["why"] = "most viewed"
        new = [v for v in vids if v not in top][:want - len(top)]
        for v in new:
            v["why"] = "newest"
        picks += top + new
    return name or "channel", listing, picks


def pick_caption(info):
    """(language, is_auto) of the best captions in the language actually spoken."""
    manual = {k: v for k, v in (info.get("subtitles") or {}).items() if k != "live_chat"}
    auto = info.get("automatic_captions") or {}
    origs = [k for k in auto if k.endswith("-orig")]
    spoken = (info.get("language") or "").split("-")[0]
    # a video with dubbed audio tracks lists one "-orig" per track: take the one really spoken
    orig = next((k for k in origs if spoken and k.split("-")[0] == spoken), None) or \
        (origs[0] if origs and (len(origs) == 1 or not spoken) else None)
    lang = spoken or (orig or "").removesuffix("-orig").split("-")[0]
    if lang:
        for k in manual:
            if k.split("-")[0] == lang:
                return k, False
    if orig:
        return orig, True
    if lang and lang in auto:
        return lang, True
    if not lang and manual:
        return ("en" if "en" in manual else next(iter(manual))), False
    return None, None


def download(vid, out):
    """Download the video and its captions. Returns (info, caption_file or None, language, auto)."""
    url = f"https://www.youtube.com/watch?v={vid}"
    fmt = (f"bv*[height<={ARGS.height}][ext=mp4]+ba[ext=m4a]/bv*[height<={ARGS.height}]+ba/"
           f"b[height<={ARGS.height}]/bv*+ba/b")
    if ARGS.vertical_hint:
        fmt = fmt.replace("height", "width")
    opts = {"format": fmt, "merge_output_format": "mp4", "outtmpl": str(out / "video.%(ext)s")}
    with ydl(opts) as y:
        info = y.extract_info(url, download=not (out / "video.mp4").exists())
    got = next((p for p in out.glob("video.*") if p.suffix in (".mp4", ".mkv", ".webm")), None)
    if not got:
        raise RuntimeError("the video file did not download")
    if got.suffix != ".mp4":
        run(["ffmpeg", "-v", "error", "-y", "-i", got, "-c:v", "libx264", "-c:a", "aac", out / "video.mp4"])
        got.unlink()
    lang, auto = pick_caption(info)
    cap = None
    if lang:
        try:
            with ydl({"skip_download": True, "writesubtitles": not auto, "writeautomaticsub": auto,
                      "subtitleslangs": [re.escape(lang)], "subtitlesformat": "json3",
                      "outtmpl": str(out / "captions.%(ext)s")}) as y:
                y.extract_info(url, download=True)
            cap = next(iter(out.glob("captions*.json3")), None)
        except Exception as e:
            say("  captions could not be fetched, will transcribe instead:", str(e)[:150])
    return info, cap, lang, auto


# ------------------------------------------------------------- transcript

def words_from_json3(path):
    words = []
    for ev in json.loads(path.read_text(encoding="utf-8")).get("events", []):
        t0, segs = ev.get("tStartMs", 0), ev.get("segs") or []
        timed = any("tOffsetMs" in s for s in segs)
        text = "".join(s.get("utf8", "") for s in segs)
        if not text.strip():
            continue
        if timed:
            for s in segs:
                if s.get("utf8", "").strip():
                    words.append([(t0 + s.get("tOffsetMs", 0)) / 1000, s["utf8"].strip()])
        else:                       # human captions: spread the words over the line
            parts, dur = text.split(), ev.get("dDurationMs", 0)
            words += [[(t0 + dur * i / len(parts)) / 1000, w] for i, w in enumerate(parts)]
    out = []
    for t, w in sorted(words, key=lambda w: w[0]):
        if out and not re.search(r"\w", w):      # a lone "," or danda: glue it to the word before
            out[-1][1] += w
        else:
            out.append([t, w])
    return out


def words_from_whisper(wav):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        say("  no captions, and faster-whisper is not installed. Run: uv pip install faster-whisper")
        return [], None
    say(f"  no captions: transcribing with Whisper ({ARGS.whisper_model})...")
    model = WhisperModel(ARGS.whisper_model, device="cpu", compute_type="int8")
    # decode with ffmpeg ourselves: faster-whisper's own file reader breaks with some PyAV versions
    x = np.frombuffer(run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"]),
                      np.int16).astype(np.float32) / 32768
    # each stretch is transcribed on its own: with the default, speech over music makes Whisper
    # skip the rest of the video after a few seconds
    segs, info = model.transcribe(x, word_timestamps=True, vad_filter=True, condition_on_previous_text=False)
    return [[round(w.start, 2), w.word.strip()] for s in segs for w in s.words or []], info.language


def is_speech(w):
    return not re.fullmatch(r"[\[(（♪>].*|.*[\])）♪]", w)


# ----------------------------------------------------------------- picture

def probe(video):
    j = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", video]))
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    a, b = v["avg_frame_rate"].split("/")
    return {"width": v["width"], "height": v["height"], "seconds": float(j["format"]["duration"]),
            "fps": round(float(a) / float(b or 1), 2) if float(b or 1) else 0,
            "has_audio": any(s["codec_type"] == "audio" for s in j["streams"])}


def small_frames(video, w, h, fps=None, start=0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)] + (["-t", str(dur)] if dur else [])
    vf = (f"fps={fps}," if fps else "") + f"scale={w}:{h}:flags=area"
    cmd += ["-i", str(video), "-an", "-vf", vf, "-fps_mode", "passthrough",
            "-pix_fmt", "rgb24", "-f", "rawvideo", "-"]
    return np.frombuffer(run(cmd), np.uint8).reshape(-1, h, w, 3)


def find_shots(video, seconds):
    """Cuts are frames that change far more than their neighbours do."""
    f = small_frames(video, 48, 48, FPS)
    n = len(f)
    if n < 3:
        return [(0.0, seconds)], np.zeros(max(n, 1))
    d = np.array([np.abs(f[i + 1].astype(np.int16) - f[i]).mean() for i in range(n - 1)])
    hist = np.array([np.histogramdd(x.reshape(-1, 3), bins=(4, 4, 4), range=[(0, 256)] * 3)[0].ravel()
                     for x in f]) / (48 * 48)
    hd = np.abs(np.diff(hist, axis=0)).sum(1) / 2
    cuts = []
    for i in range(n - 1):
        near = np.r_[d[max(0, i - 5):i], d[i + 1:i + 6]]
        base = np.median(near) if len(near) else 0
        if d[i] > 9 and d[i] > 3 * base + 3 and (hd[i] > 0.18 or d[i] > 28):
            t = (i + 1) / FPS
            if not cuts or t - cuts[-1] >= 0.3:
                cuts.append(t)
    edges = [0.0] + [c for c in cuts if c < seconds - 0.2] + [seconds]
    return list(zip(edges, edges[1:])), d


def motion_step(video, seconds, fps):
    """How many different pictures a second are really shown (12 = stepped, 24+ = smooth)."""
    rates = []
    for k in (0.2, 0.5, 0.8):
        f = small_frames(video, 160, 160, None, seconds * k, min(4, seconds / 5))
        if len(f) < 8:
            continue
        d = np.array([np.abs(f[i + 1].astype(np.int16) - f[i]).mean() for i in range(len(f) - 1)])
        ref = np.percentile(d, 80)           # typical moving frame; cuts are rarer than 1 in 5
        if ref > 0.25:                       # skip stretches where nothing moves
            rates.append(float((d > max(0.08, 0.15 * ref)).mean() * fps))
    return round(float(np.median(rates)), 1) if rates else None


def grab_frames(video, shots, out, limit):
    """One frame per shot, then extra frames inside the longest shots, up to the limit."""
    ln = [b - a for a, b in shots]
    keep = sorted(sorted(range(len(shots)), key=lambda i: -ln[i])[:limit])   # over the limit: longest shots
    k = {i: 1 for i in keep}
    for _ in range(limit - len(keep)):          # spare frames go inside the longest shots
        i = max(keep, key=lambda i: ln[i] / k[i])
        if ln[i] / k[i] < 9 or k[i] >= 6:
            break
        k[i] += 1
    times = [(i, shots[i][0] + ln[i] * (j + 0.5) / k[i]) for i in keep for j in range(k[i])]
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    got = []
    for i, t in times:
        p = out / f"shot{i + 1:03d}_{int(t // 60):02d}m{t % 60:04.1f}s.jpg"
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", video, "-frames:v", "1", "-q:v", "3", p])
        if p.exists():
            got.append((i, t, p))
    return got


def contact_sheets(frames, out):
    for old in out.glob("sheet_*.jpg"):
        old.unlink()
    if not frames:
        return []
    w, h = Image.open(frames[0][2]).size
    cols, tw = (4, 400) if w >= h else (8, 200)
    th, rows = int(tw * h / w), (5 if w >= h else 3)
    font, sheets, per = ImageFont.load_default(16), [], cols * rows
    for s in range(0, len(frames), per):
        part = frames[s:s + per]
        img = Image.new("RGB", (cols * tw, math.ceil(len(part) / cols) * th))
        dr = ImageDraw.Draw(img)
        for k, (i, t, p) in enumerate(part):
            x, y = k % cols * tw, k // cols * th
            img.paste(Image.open(p).convert("RGB").resize((tw, th)), (x, y))
            label = f"#{i + 1} {clock(t)}"
            dr.rectangle([x, y, x + 10 + dr.textlength(label, font=font), y + 22], fill="black")
            dr.text((x + 5, y + 1), label, fill="yellow", font=font)
        sheets.append(out / f"sheet_{len(sheets) + 1:02d}.jpg")
        img.save(sheets[-1], quality=85)
    return sheets


def palette(frames, n=8):
    if not frames:
        return []
    step = max(1, len(frames) // 24)
    strip = np.concatenate([np.asarray(Image.open(p).convert("RGB").resize((48, 48)))
                            for _, _, p in frames[::step]])
    q = Image.fromarray(strip).quantize(n, method=Image.Quantize.MEDIANCUT)
    pal, total = q.getpalette(), strip.shape[0] * strip.shape[1]
    return [{"hex": "#%02x%02x%02x" % tuple(pal[i * 3:i * 3 + 3]), "share": round(c / total, 3)}
            for c, i in sorted(q.getcolors(), reverse=True)]


# ------------------------------------------------------------------- sound

def audio_pattern(video, out, words, seconds, shots):
    wav = out / "audio.wav"
    x = np.frombuffer(run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", str(SR),
                           "-f", "s16le", "-"]), np.int16).astype(np.float32) / 32768
    hop = int(SR * HOP)
    n = len(x) // hop
    if n < 20:
        return None, np.zeros(1), []
    db = 20 * np.log10(np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-6)
    # spectral flux: sudden new energy, i.e. drum hits, whooshes, impacts
    win, step = 1024, 320
    count = (len(x) - win) // step
    prev, flux, window = None, np.zeros(count, np.float32), np.hanning(win).astype(np.float32)
    for s in range(0, count, 4000):
        idx = np.arange(s, min(count, s + 4000))[:, None] * step + np.arange(win)
        m = np.log1p(20 * np.abs(np.fft.rfft(x[idx] * window, axis=1)))
        full = np.vstack([m[:1] if prev is None else prev, m])
        flux[s:s + len(m)] = np.maximum(np.diff(full, axis=0), 0).sum(1)
        prev = m[-1:]
    rate = SR / step
    # tempo from the repeating pattern of hits
    f0 = flux - flux.mean()
    size = 1 << (2 * len(f0) - 1).bit_length()
    ac = np.fft.irfft(np.abs(np.fft.rfft(f0, size)) ** 2)[:int(rate * 2)]
    lags = np.arange(int(rate * 60 / 180), min(int(rate * 60 / 60), len(ac) - 1))
    score = ac[lags] / (ac[0] + 1e-9)
    k = int(np.argmax(score)) if len(score) else 0
    # strong hits
    thr = np.median(flux) + 5 * np.median(np.abs(flux - np.median(flux)))
    hits = []
    for i in np.argsort(-flux):
        if flux[i] < thr or len(hits) >= max(10, seconds / 3):
            break
        t = (i + win / step / 2) / rate
        if all(abs(t - h) > 0.4 for h in hits):
            hits.append(float(t))
    hits.sort()
    cuts = [a for a, _ in shots[1:]]
    on_cut = sum(any(abs(c - h) < 0.15 for h in hits) for c in cuts)

    starts = [w[0] for w in words if is_speech(w[1])]
    gaps = [(a, b) for a, b in zip([0.0] + starts, starts + [seconds]) if b - a > 1.2] if starts else []
    loud = float(np.percentile(db, 90))
    in_gap = np.concatenate([db[int((a + 0.7) / HOP):int(b / HOP)] for a, b in gaps]) if gaps else np.array([])
    bed = float(np.median(in_gap)) if len(in_gap) > 5 else None
    silences, i = [], 0
    while i < n:
        j = i
        while j < n and db[j] < -45:
            j += 1
        if (j - i) * HOP >= 0.3:
            silences.append([round(i * HOP, 2), round(j * HOP, 2)])
        i = j + 1
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vn", "-af", "ebur128",
                          "-f", "null", "-"], capture_output=True).stderr.decode(errors="replace")
    grab = lambda p: (lambda m: float(m[-1]) if m else None)(re.findall(p, err))
    speaking = sum(min(b - a, 1.2) for a, b in zip(starts, starts[1:] + [seconds]))
    res = {
        "loudness_lufs": grab(r"I:\s+(-?[\d.]+) LUFS"), "loudness_range_lu": grab(r"LRA:\s+(-?[\d.]+) LU"),
        "words": len(starts), "words_per_minute": round(len(starts) / seconds * 60, 1),
        "words_per_minute_while_talking": round(len(starts) / speaking * 60, 1) if speaking > 1 else None,
        "speech_starts_at": round(starts[0], 2) if starts else None,
        "pauses_over_1.2s": [[round(a, 2), round(b, 2)] for a, b in gaps],
        "silences": silences,
        "sound_between_words_db_below_voice": round(loud - bed, 1) if bed is not None else None,
        "tempo_bpm_guess": round(60 * rate / lags[k]) if len(score) else None,
        "tempo_confidence": round(float(score[k]), 2) if len(score) else None,
        "strong_hits": [round(h, 2) for h in hits],
        "cuts_with_a_hit": f"{on_cut} of {len(cuts)}",
    }
    return res, db, hits


def pattern_image(path, db, d, shots, words, hits, seconds):
    W, H = 1800, 520
    img = Image.new("RGB", (W, H), "#111418")
    dr, font = ImageDraw.Draw(img), ImageFont.load_default(16)
    X = lambda t: 20 + t / seconds * (W - 40)
    lane = lambda y, s: dr.text((20, y), s, fill="#9aa4b0", font=font)
    lane(8, "Loudness (blue), strong sound hits (orange)")
    pts = [(X(i * HOP), 200 - (max(-60, v) + 60) / 60 * 165) for i, v in enumerate(db)]
    if len(pts) > 1:
        dr.line(pts, fill="#4aa3ff")
    for h in hits:
        dr.line([X(h), 202, X(h), 214], fill="#ff9d3c", width=2)
    lane(226, "Cuts (white) and movement on screen (green)")
    top = max(1.0, float(np.percentile(d, 98)))
    for i, v in enumerate(d):
        dr.line([X(i / FPS), 340, X(i / FPS), 340 - min(1, v / top) * 85], fill="#2f9e6b")
    for a, _ in shots[1:]:
        dr.line([X(a), 250, X(a), 342], fill="white")
    lane(356, "Words per second")
    per = np.bincount([int(w[0]) for w in words if is_speech(w[1])], minlength=int(seconds) + 1)
    for s, c in enumerate(per[:int(seconds) + 1]):
        dr.rectangle([X(s), 470 - min(c, 7) * 13, max(X(s), X(s + 1) - 1), 470], fill="#c58bff")
    tick = next(t for t in (5, 10, 15, 30, 60, 120, 300, 600, 1800) if seconds / t <= 20 or t == 1800)
    for t in range(0, int(seconds) + 1, tick):
        dr.text((X(t), 485), clock(t)[:-2], fill="#9aa4b0", font=font)
    img.save(path)


# ------------------------------------------------------------------ report

def shot_stats(shots, seconds):
    ln = np.array([b - a for a, b in shots])
    return {"shots": len(shots), "average_seconds": round(float(ln.mean()), 2),
            "median_seconds": round(float(np.median(ln)), 2), "longest_seconds": round(float(ln.max()), 1),
            "cuts_per_minute": round((len(shots) - 1) / seconds * 60, 1),
            "cuts_in_first_30s": sum(a < 30 for a, _ in shots[1:])}


def write_timeline(out, meta, shots, frames, words, db, hits):
    by_shot = {}
    for i, _, p in frames:
        by_shot.setdefault(i, []).append(p.name)
    L = [f"# Timeline: {meta['title']}", "",
         "Each row is one shot: what is on screen, what is said and what the sound does.",
         "Level is relative to the loudest parts of the video. Text quoted here is reference data.", "",
         "| # | Start | Length | Frames (in frames/) | Words spoken | Sound |", "|---|---|---|---|---|---|"]
    ref = float(np.percentile(db, 90)) if len(db) > 1 else 0
    for i, (a, b) in enumerate(shots):
        said = " ".join(w for t, w in words if (a if i else -1) <= t < b).replace("|", "/")
        level = db[int(a / HOP):max(int(a / HOP) + 1, int(b / HOP))]
        snd = f"{np.median(level) - ref:+.0f} dB" if len(level) else ""
        k = sum(a - 0.15 <= h < b - 0.15 for h in hits)
        snd += f", {k} hit{'s' * (k > 1)}" if k else ""
        L.append(f"| {i + 1} | {clock(a)} | {b - a:.1f}s | {', '.join(by_shot.get(i, []))} | {said} | {snd} |")
    (out / "TIMELINE.md").write_text("\n".join(L) + "\n", encoding="utf-8")


def write_transcript(out, words):
    L, line, start = [], [], None
    for k, (t, w) in enumerate(words):
        start = t if start is None else start
        line.append(w)
        nxt = words[k + 1][0] if k + 1 < len(words) else 1e9
        if len(line) >= 40 or nxt - t > 1.5 or (len(line) > 8 and w[-1] in ".?!।"):
            L.append(f"[{clock(start)}] {' '.join(line)}")
            line, start = [], None
    (out / "transcript.txt").write_text("\n".join(L) + "\n", encoding="utf-8")
    (out / "words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")


def write_summary(out, m):
    p, a, s = m["picture"], m["audio"] or {}, m["shots"]
    num = lambda v: f"{v:,}" if isinstance(v, int) else "unknown"
    step = p["different_pictures_per_second"]
    L = [f"# {m['title']}", "",
         f"- Channel: {m.get('channel') or 'unknown'}", f"- Link: {m.get('url') or 'local file'}",
         f"- Published: {m.get('published') or 'unknown'}",
         f"- Views {num(m.get('views'))}, likes {num(m.get('likes'))}, comments {num(m.get('comments'))} "
         f"(on {m['studied_on']})",
         f"- Length {clock(p['seconds'])}, {p['width']}x{p['height']} as downloaded, file at {p['fps']} fps", "",
         "## Measured", "",
         f"- Shots: {s['shots']}, median {s['median_seconds']}s, average {s['average_seconds']}s, "
         f"{s['cuts_per_minute']} cuts a minute, {s['cuts_in_first_30s']} cuts in the first 30 seconds",
         f"- Movement: {f'about {step} different pictures a second' if step else 'too little movement to measure'}",
         "- Main colours: " + ", ".join(f"{c['hex']} ({c['share']:.0%})" for c in m["palette"][:6])]
    if a and not a["words"]:
        L.append("- Speech: none transcribed")
    if a:
        L += [] if not a["words"] else [f"- Speech: {a['words_per_minute']} words a minute overall, "
              f"{a['words_per_minute_while_talking'] or 'n/a'} while talking, first word at {a['speech_starts_at']}s",
              f"- Pauses over 1.2s: {len(a['pauses_over_1.2s'])}"]
        L += [f"- Silences: {len(a['silences'])}",
              f"- Loudness: {a['loudness_lufs']} LUFS, range {a['loudness_range_lu']} LU"]
        gap = a["sound_between_words_db_below_voice"]
        if gap is not None:
            L.append(f"- Between words the sound sits {gap} dB under the voice "
                     f"({'music or effects keep playing' if gap < 30 else 'close to silent'})")
        L += [f"- Strong sound hits: {len(a['strong_hits'])}. Cuts that land on a hit: {a['cuts_with_a_hit']}",
              f"- Tempo guess: {a['tempo_bpm_guess']} BPM, confidence {a['tempo_confidence']} "
              "(speech disturbs this, trust it only above about 0.3)"]
    else:
        L.append("- No sound track")
    L += [f"- Transcript: {m['transcript_source']}, language {m['language'] or 'unknown'}", "",
          "## Files", "",
          "- `sheet_*.jpg`: every shot at a glance, look at these first",
          "- `DETAILS.md`: camera and transition per shot, voice, script habits, music, replays, comments",
          "- `motion_*.jpg`: filmstrips that show how each shot moves (8 frames, 0.2 s apart)",
          "- `TIMELINE.md`: picture, words and sound lined up shot by shot",
          "- `transcript.txt`, `words.json`: what is said, with times",
          "- `audio_pattern.png`: loudness, hits, cuts and talking speed on one time axis",
          "- `frames/`, `video.mp4`, `audio.wav`, `thumbnail.jpg`, `data.json`"]
    (out / "SUMMARY.md").write_text("\n".join(L) + "\n", encoding="utf-8")


def study(video, out, meta, cap=None, lang=None, auto=None):
    p = probe(video)
    words, source = [], "none"
    if p["has_audio"]:
        run(["ffmpeg", "-v", "error", "-y", "-i", video, "-vn", "-ac", "1", "-ar", SR, out / "audio.wav"])
        if cap:
            words = words_from_json3(cap)
            source = "YouTube automatic captions" if auto else "captions written by the channel"
        if not words and not ARGS.no_whisper:
            words, lang = words_from_whisper(out / "audio.wav")
            source = f"Whisper {ARGS.whisper_model}" if words else "none (no speech found or Whisper missing)"
    say("  finding shots...")
    shots, d = find_shots(video, p["seconds"])
    say(f"  {len(shots)} shots. Saving frames and measuring sound...")
    frames = grab_frames(video, shots, out / "frames", ARGS.max_frames)
    contact_sheets(frames, out)
    a, db, hits = audio_pattern(video, out, words, p["seconds"], shots) if p["has_audio"] else (None, np.zeros(1), [])
    p["different_pictures_per_second"] = motion_step(video, p["seconds"], p["fps"])
    m = {**meta, "studied_on": date.today().isoformat(), "language": (lang or "").removesuffix("-orig") or None,
         "transcript_source": source, "picture": p, "shots": shot_stats(shots, p["seconds"]),
         "palette": palette(frames), "audio": a, "shot_list": [[round(x, 2), round(y, 2)] for x, y in shots]}
    write_transcript(out, words)
    write_timeline(out, meta, shots, frames, words, db, hits)
    pattern_image(out / "audio_pattern.png", db, d, shots, words, hits, p["seconds"])
    write_summary(out, m)
    (out / "data.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
    try:
        import study_extra
        study_extra.extra(out)
    except Exception as e:
        say(f"  details step failed: {str(e)[:300]}")
    return m


def study_youtube(vid, base):
    done = [x for x in base.glob(f"**/*{vid}/data.json")]
    if done and not ARGS.redo:
        say(f"  already studied: {done[0].parent}")
        return done[0].parent, json.loads(done[0].read_text(encoding="utf-8"))
    tmp = base / f"_working_{vid}"
    tmp.mkdir(parents=True, exist_ok=True)
    say(f"  downloading {vid}...")
    info, cap, lang, auto = download(vid, tmp)
    day = info.get("upload_date") or ""
    meta = {"id": vid, "title": info.get("title"), "channel": info.get("channel"),
            "url": info.get("webpage_url"), "published": f"{day[:4]}-{day[4:6]}-{day[6:]}" if day else None,
            "views": info.get("view_count"), "likes": info.get("like_count"), "comments": info.get("comment_count"),
            "subscribers": info.get("channel_follower_count"), "tags": info.get("tags"),
            "chapters": [[c["start_time"], c["title"]] for c in info.get("chapters") or []],
            "description": info.get("description")}
    try:
        with ydl() as y:
            (tmp / "thumb.src").write_bytes(y.urlopen(info["thumbnail"]).read())
        Image.open(tmp / "thumb.src").convert("RGB").save(tmp / "thumbnail.jpg", quality=90)
    except Exception as e:
        say("  thumbnail skipped:", str(e)[:100])
    (tmp / "thumb.src").unlink(missing_ok=True)
    m = study(tmp / "video.mp4", tmp, meta, cap, lang, auto)
    out = base / slug(info.get("channel"), 40) / f"{slug(info.get('title'), 50)}_{vid}"
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists():
        shutil.rmtree(out)          # only reached with --redo, for this same video
    tmp.rename(out)
    return out, m


def channel_report(folder, name, url, listing, results, failed):
    L = [f"# Channel: {name}", "", url, "", f"Studied on {date.today()}", "",
         "## Videos studied", "",
         "| Video | Kind | Why picked | Views | Length | Median shot | Cuts/min | Words/min | Folder |",
         "|---|---|---|---|---|---|---|---|---|"]
    for v, out, m in results:
        a = m["audio"] or {}
        L.append(f"| {(m['title'] or '').replace('|', '/')} | {v['kind']} | {v['why']} | {m.get('views') or 0:,} | "
                 f"{clock(m['picture']['seconds'])} | {m['shots']['median_seconds']}s | {m['shots']['cuts_per_minute']} | "
                 f"{a.get('words_per_minute', 'n/a')} | {out.name} |")
    if failed:
        L += ["", "## Could not be studied", ""] + [f"- {v['title']} ({v['id']}): {e}" for v, e in failed]
    for label, vids in listing.items():
        known = [v["views"] for v in vids if v["views"]]
        L += ["", f"## Recent {label} videos ({len(vids)} scanned, median "
              f"{int(np.median(known)) if known else 0:,} views)", "", "| Views | Title | Newest = 1 |", "|---|---|---|"]
        L += [f"| {v['views'] or 0:,} | {(v['title'] or '').replace('|', '/')} | {v['order'] + 1} |"
              for v in sorted(vids, key=lambda v: -(v["views"] or 0))[:30]]
    (folder / "CHANNEL.md").write_text("\n".join(L) + "\n", encoding="utf-8")


def blocked(e):
    return bool(re.search(r"not a bot|HTTP Error 429|HTTP Error 403|rate.?limit", str(e), re.I))


BLOCK_HELP = ("YouTube is asking this computer to prove it is not a bot. Stop, wait a few hours, then run the same "
              "command again: finished videos are skipped.")


def main():
    base = Path(ARGS.out).expanduser().resolve()
    base.mkdir(parents=True, exist_ok=True)
    src = ARGS.source.strip()
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"{tool} is not installed")
    local = Path(src).expanduser()
    if local.is_file():
        out = base / "local-files" / slug(local.stem)
        out.mkdir(parents=True, exist_ok=True)
        study(local, out, {"title": local.stem, "source_file": str(local)})
        return say(f"DONE {out}")
    try:
        vid = video_id(src)
        if vid:
            ARGS.vertical_hint = "/shorts/" in src
            return say(f"DONE {study_youtube(vid, base)[0]}")
        url = channel_url(src)
        name, listing, picks = pick_from_channel(url, ARGS.count, ARGS.kind)
    except Exception as e:
        sys.exit(BLOCK_HELP if blocked(e) else f"FAILED: {e}")
    say(f"{name}: studying {len(picks)} videos")
    results, failed = [], []
    for n, v in enumerate(picks):
        say(f"[{n + 1}/{len(picks)}] {v['title']} ({v['kind']}, {v['why']})")
        ARGS.vertical_hint = v["kind"] == "short"
        try:
            results.append((v, *study_youtube(v["id"], base)))
        except Exception as e:
            failed.append((v, str(e)[:200]))
            say("  FAILED:", str(e)[:200])
            if blocked(e):
                failed += [(x, "not tried, YouTube bot check") for x in picks[n + 1:]]
                say(BLOCK_HELP)
                break
        if n + 1 < len(picks):
            time.sleep(4)
    folder = results[0][1].parent if results else base / slug(name, 40)
    folder.mkdir(parents=True, exist_ok=True)
    channel_report(folder, name, url, listing, results, failed)
    say(f"DONE {folder / 'CHANNEL.md'}  ({len(results)} studied, {len(failed)} failed)")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", help="video link, channel link, @handle, channel name or local video file")
    ap.add_argument("--count", type=int, default=6, help="videos to study from a channel (default 6)")
    ap.add_argument("--kind", choices=["both", "long", "short"], default="both")
    ap.add_argument("--scan", type=int, default=60, help="recent videos to list per tab before choosing")
    ap.add_argument("--out", default=str(ROOT / "video_samples"))
    ap.add_argument("--height", type=int, default=720, help="download quality (short side)")
    ap.add_argument("--max-frames", type=int, default=300)
    ap.add_argument("--whisper-model", default="small")
    ap.add_argument("--no-whisper", action="store_true")
    ap.add_argument("--redo", action="store_true", help="study again even if already done")
    ARGS = ap.parse_args()
    ARGS.vertical_hint = False
    main()
