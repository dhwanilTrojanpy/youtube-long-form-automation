#!/usr/bin/env python3
"""Automatic quality checks on a finished video (run by make_video.py).
Checks YouTube specs: resolution, aspect, frame rate, codecs, length limits,
loudness close to -14 LUFS, captions file, thumbnail size, title/description limits."""
import json, re, subprocess, sys
from pathlib import Path

from PIL import Image

SPEC = {"long": {"W": 1920, "H": 1080, "min": 240, "max": 3600},
        "short": {"W": 1080, "H": 1920, "min": 15, "max": 180}}


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)],
                       capture_output=True, text=True)
    return json.loads(r.stdout or "{}")


def loudness(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?\d+\.\d) LUFS", r.stderr)
    return float(m[-1]) if m else None


def check(video, fmt, meta=None):
    video = Path(video); s = SPEC[fmt]; problems, info = [], {}
    if not video.exists():
        return {"problems": ["video file missing"], "info": {}}
    p = probe(video)
    v = next((x for x in p.get("streams", []) if x["codec_type"] == "video"), None)
    a = next((x for x in p.get("streams", []) if x["codec_type"] == "audio"), None)
    dur = float(p.get("format", {}).get("duration", 0))
    info.update(duration_sec=round(dur, 1), size_mb=round(video.stat().st_size / 1e6, 1))
    if not v:
        problems.append("no video stream")
    else:
        info.update(resolution=f"{v['width']}x{v['height']}", codec=v["codec_name"], fps=v.get("r_frame_rate"))
        if (v["width"], v["height"]) != (s["W"], s["H"]):
            problems.append(f"resolution {v['width']}x{v['height']} (want {s['W']}x{s['H']})")
        if v["codec_name"] != "h264":
            problems.append("video codec not h264")
    if not a:
        problems.append("no audio stream")
    if "preview" not in video.name:
        if dur < s["min"]:
            problems.append(f"too short: {dur:.0f}s (min {s['min']}s for {fmt})")
        if dur > s["max"]:
            problems.append(f"too long: {dur:.0f}s (max {s['max']}s for {fmt})")
        if fmt == "long" and dur < 480:
            info["note"] = "Under 8 min: mid-roll ads not available. Aim for 8-15 min."
    lufs = loudness(video)
    info["loudness_lufs"] = lufs
    if lufs is not None and not (-16.5 <= lufs <= -12):
        problems.append(f"loudness {lufs} LUFS (target -14)")
    if not video.with_suffix(".srt").exists():
        problems.append("captions .srt missing")
    if meta:
        if len(meta["title"]) > 100:
            problems.append("title over 100 characters")
        if len(meta["title"]) > 70:
            info["title_note"] = "Title over ~70 chars gets cut off in search."
        if len(meta["description"]) > 5000:
            problems.append("description over 5000 characters")
        if len(",".join(meta.get("tags", []))) > 500:
            problems.append("tags over 500 characters")
        th = video.parent / (meta.get("thumbnail") or "thumbnail_missing.png")
        if th.is_file():
            im = Image.open(th)
            info["thumbnail"] = f"{im.width}x{im.height}, {th.stat().st_size//1024} KB"
            if th.stat().st_size > 2_000_000:
                problems.append("thumbnail over 2 MB")
        else:
            problems.append("thumbnail missing")
    return {"problems": problems, "info": info}


if __name__ == "__main__":
    print(json.dumps(check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "long"), indent=2))
