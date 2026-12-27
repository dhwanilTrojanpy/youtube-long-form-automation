"""Check a long video's upload package before it is posted. Reads local files only; no network.

  .venv/bin/python tools/upload_check.py projects/<slug> [--out report.json] [--subs folder] [--json upload.json]

Prints PASS/WARN/FAIL per check. Exit code 1 if any check FAILS (warnings do not fail).
Writes a file only with --out.
"""
import argparse
import json
import re
import subprocess
import sys
import unicodedata
from collections import Counter
from pathlib import Path

from PIL import Image

URL = re.compile(r"https?://\S+")
CHAPTER = re.compile(r"^[ \t]*((?:\d{1,2}:)?\d{1,2}:\d{2})(?=\s+\S)", re.M)
CUE_TIME = re.compile(r"^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})\s*$")
results = []


def add(status, name, detail=""):
    results.append({"status": status, "check": name, "detail": detail})


def judge(name, problems, ok, warnings=()):
    """One line for the check, plus one WARN line per warning."""
    add("FAIL" if problems else "PASS", name, "; ".join(problems) if problems else ok)
    for w in warnings:
        add("WARN", name, w)


# ---------- helpers ----------
def chapters(text):
    """Seconds of every line that starts with a time stamp."""
    out = []
    for stamp in CHAPTER.findall(text):
        sec = 0
        for part in stamp.split(":"):
            sec = sec * 60 + int(part)
        out.append(sec)
    return out


def source_links(text, any_heading=False):
    """Links in the 'Sources' block; with any_heading, in the paragraph that holds the most links."""
    paragraphs = re.split(r"\n\s*\n", text)
    named = [p for p in paragraphs if re.match(r"\W*sources\b", p, re.I)]
    return max((len(URL.findall(p)) for p in (paragraphs if any_heading else named)), default=0)


def probe(path):
    """ffprobe facts, or None when the file is missing or unreadable."""
    if not path.is_file():
        return None
    try:
        raw = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                              "stream=codec_type,width,height:format=duration", "-of", "json", str(path)],
                             capture_output=True, text=True, timeout=120, check=True).stdout
        data = json.loads(raw)
        video = next(s for s in data["streams"] if s["codec_type"] == "video")
        return {"w": video["width"], "h": video["height"], "duration": float(data["format"]["duration"]),
                "audio": any(s["codec_type"] == "audio" for s in data["streams"])}
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, StopIteration):
        return None


def read_srt(path):
    """Return (cues, problems); a cue is {time, start, end, text}."""
    try:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
    except (OSError, UnicodeDecodeError) as e:
        return [], [f"cannot read {path.name}: {e}"]
    cues, problems = [], []
    marks = [i for i, line in enumerate(lines) if "-->" in line]
    for n, i in enumerate(marks, 1):
        m = CUE_TIME.match(lines[i])
        if not m:
            problems.append(f"cue {n}: bad time line '{lines[i]}'")
            continue
        if i == 0 or lines[i - 1].strip() != str(n):
            problems.append(f"cue {n}: number line missing or out of order")
        stop = marks[n] - 1 if n < len(marks) else len(lines)
        t = [int(x) for x in m.groups()]
        cues.append({"time": lines[i].strip(), "text": "\n".join(lines[i + 1:stop]).strip(),
                     "start": t[0] * 3600 + t[1] * 60 + t[2] + t[3] / 1000,
                     "end": t[4] * 3600 + t[5] * 60 + t[6] + t[7] / 1000})
    empty = [n for n, c in enumerate(cues, 1) if not c["text"]]
    if empty:
        problems.append(f"empty cues: {empty[:10]}")
    if not cues:
        problems.append("no cues found")
    return cues, problems


def numbers(text):
    """Counter of digit runs, in ASCII digits, without thousands separators (1,000 and 1,50,000)."""
    text = "".join(str(unicodedata.digit(c)) if c.isdecimal() else c for c in text)
    return Counter(re.findall(r"\d+", re.sub(r"(?<=\d),(?=\d{2,3}(?!\d))", "", text)))


# ---------- checks ----------
def check_text(up, video):
    title, desc = (up.get("title") or "").strip(), up.get("description") or ""
    n = len(title)
    judge("1 title", [] if 0 < n <= 100 else [f"{n} characters (needs 1-100)"], f"{n} characters",
          [f"{n} characters, over 60"] if 60 < n <= 100 else [])

    n = len(desc)
    size = f"{n} characters, {len(desc.encode())} bytes"
    judge("2 description length", [] if 0 < n <= 5000 else [f"{size} (needs 1-5000 characters)"], size,
          [f"{n} characters: the posting route cuts at 4,900"] if 4900 < n <= 5000 else [])

    ch, bad = chapters(desc), []
    if len(ch) < 3:
        bad.append(f"only {len(ch)} chapters (needs 3)")
    if ch and ch[0] != 0:
        bad.append("first chapter is not 0:00")
    close = [f"{a}s to {b}s" for a, b in zip(ch, ch[1:]) if b - a < 10]
    if close:
        bad.append("not increasing by at least 10 s: " + ", ".join(close))
    if ch and video and ch[-1] >= video["duration"]:
        bad.append(f"last chapter {ch[-1]}s is not before the video's end {video['duration']:.1f}s")
    judge("3 chapters", bad, f"{len(ch)} chapters, last at {ch[-1] if ch else 0}s",
          [] if video else ["video not readable, last chapter not compared with its length"])

    plain = URL.sub("", desc)
    tags = re.findall(r"#\w+", plain)
    last = plain.rstrip().rsplit("\n", 1)[-1]
    bad = [] if len(tags) == 3 else [f"{len(tags)} hashtags (needs exactly 3)"]
    if len(re.findall(r"#\w+", last)) != len(tags):
        bad.append("hashtags found outside the last line")
    judge("4 hashtags", bad, last.strip())


def check_tags(up):
    tags = [str(t).strip() for t in up.get("tags") or []]
    total = sum(len(t) + (2 if " " in t else 0) for t in tags) + max(len(tags) - 1, 0)
    dup = [t for t, c in Counter(t.casefold() for t in tags).items() if c > 1]
    bad = [] if 20 <= len(tags) <= 25 else [f"{len(tags)} tags (needs 20-25)"]
    if total > 500:
        bad.append(f"{total} characters (limit 500)")
    if dup:
        bad.append("duplicates: " + ", ".join(dup))
    if "" in tags:
        bad.append("empty tag")
    local = any(c.isalpha() and not c.isascii() for t in tags for c in t)
    judge("5 tags", bad, f"{len(tags)} tags, {total} of 500 characters",
          [] if local else ["no tag in the story's own language (all ASCII)"])


def check_credits_and_settings(up):
    desc = up.get("description") or ""
    voice = re.search(r"\bai voice|synthetic|text-to-speech", desc, re.I)
    judge("6 AI-voice line", [] if voice else ["no sentence says the narrator is an AI voice"],
          f"found '{voice.group()}'" if voice else "")

    links = source_links(desc)
    bad = [] if links >= 3 else [f"Sources block has {links} links (needs 3)"]
    if not re.search(r"^\W*music\b|CC-BY|Creative Commons", desc, re.I | re.M):
        bad.append("no music credit")
    if not re.search(r"CC BY|GODL|public domain", desc, re.I):
        bad.append("no photo/thumbnail credit")
    judge("7 sources and credits", bad, f"{links} source links, music and photo credits found")

    bad = [] if up.get("made_for_kids") is False else ["made_for_kids is not false"]
    if not up.get("category"):
        bad.append("category is empty")
    if not isinstance(up.get("altered_or_synthetic_content"), bool):
        bad.append("altered_or_synthetic_content is not set to true or false")
    judge("8 settings", bad, f"{up.get('category')}, not for kids, "
                             f"altered/synthetic={up.get('altered_or_synthetic_content')}")


def check_video(up, path, video):
    if not video:
        return add("FAIL", "9 video file", f"missing or unreadable: {path}")
    w, h, dur, want = video["w"], video["h"], video["duration"], up.get("duration_sec")
    bad = [f"{w}x{h} is below 1920x1080"] if w < 1920 or h < 1080 else []
    if not video["audio"]:
        bad.append("no audio stream")
    if want is not None and abs(dur - float(want)) > 1.5:
        bad.append(f"lasts {dur:.1f}s but duration_sec says {want}")
    judge("9 video file", bad, f"{path.name}, {w}x{h}, {dur:.1f}s, has audio",
          [f"{w}x{h} is not 3840x2160"] if not bad and (w, h) != (3840, 2160) else [])


def check_thumbnail(path):
    try:
        with Image.open(path) as im:
            (w, h), kind = im.size, im.format
    except OSError:
        return add("FAIL", "10 thumbnail", f"missing or unreadable: {path}")
    size, ext, bad, warn = path.stat().st_size, path.suffix.lower(), [], []
    if w < 1280 or h < 720 or abs(w / h - 16 / 9) > 0.01:
        bad.append(f"{w}x{h} (needs 16:9, at least 1280x720)")
    if size > 2_000_000:
        bad.append(f"{size:,} bytes (limit 2,000,000)")
    if ext == ".png":
        warn.append("PNG file: the posting route sends it with a JPEG content type")
    elif ext not in (".jpg", ".jpeg"):
        bad.append(f"{ext or 'no extension'} is not .jpg/.jpeg")
    elif kind != "JPEG":
        warn.append(f"named {ext} but the data is {kind}")
    judge("10 thumbnail", bad, f"{path.name}, {w}x{h}, {size:,} bytes", warn)


def check_captions(path, video):
    cues, bad = read_srt(path)
    wrong = [n for n, c in enumerate(cues, 1)
             if c["end"] <= c["start"] or (n > 1 and c["start"] <= cues[n - 2]["start"])]
    overlap = [n for n in range(2, len(cues) + 1) if cues[n - 1]["start"] < cues[n - 2]["end"] and n not in wrong]
    if wrong:
        bad.append(f"times not increasing at cues {wrong[:10]}")
    if cues and video and cues[-1]["end"] > video["duration"] + 1:
        bad.append(f"last cue ends at {cues[-1]['end']:.1f}s, video at {video['duration']:.1f}s")
    warn = [f"cues overlap the one before: {overlap[:10]}"] if overlap else []
    if not video:
        warn.append("video not readable, last cue not compared with its length")
    judge("11 English captions", bad, f"{len(cues)} cues, last ends {cues[-1]['end'] if cues else 0:.1f}s", warn)


def check_translations(up, folder, captions):
    name = "12 translations"
    files = {p.stem.rsplit("_", 1)[1]: p for p in sorted(folder.glob("LONG_*_captions_*.srt"))}
    own_english, titles_file = files.pop("en", None), folder / "titles.json"
    if not files and not titles_file.is_file():
        return add("WARN", name, f"not present in {folder}")
    english = read_srt(own_english or captions)[0]
    if own_english and captions.is_file() and own_english.read_bytes() != captions.read_bytes():
        add("WARN", name, f"{own_english} differs from the captions to be uploaded")
    if not files:
        add("WARN", name, "no translated subtitle files")
    for lang, path in files.items():
        cues, bad = read_srt(path)
        if len(cues) != len(english):
            bad.append(f"{len(cues)} cues, English has {len(english)}")
        pairs = list(enumerate(zip(english, cues), 1))
        moved = [n for n, (e, c) in pairs if e["time"] != c["time"]]
        if moved:
            bad.append(f"{len(moved)} time lines differ from English, cues {moved[:10]}")
        lost = [(n, numbers(e["text"]) - numbers(c["text"])) for n, (e, c) in pairs]
        lost = [f"{n} ({' '.join(d.elements())})" for n, d in lost if d]
        judge(f"{name} {lang} subtitles", bad, f"{len(cues)} cues, times match English",
              [f"English numbers missing in {len(lost)} cues: " + ", ".join(lost[:10])] if lost else [])
    if not titles_file.is_file():
        return add("WARN", name, "titles.json not present")
    try:
        titles = json.loads(titles_file.read_text(encoding="utf-8"))
        entries = {k: (v["title"], v["description"]) for k, v in titles.items()}
    except (ValueError, KeyError, TypeError, AttributeError) as e:
        return add("FAIL", f"{name} titles.json", f"cannot be used: {type(e).__name__} {e}")
    for lang, (title, desc) in entries.items():
        bad, warn = [], []
        if not 0 < len(title.strip()) <= 100:
            bad.append(f"title {len(title)} characters (needs 1-100)")
        if not 0 < len(desc) <= 5000:
            bad.append(f"description {len(desc)} characters (needs 1-5000)")
        if chapters(desc) != chapters(up.get("description") or ""):
            bad.append("chapter times differ from the English description")
        if not source_links(desc, any_heading=True):
            warn.append("description has no Sources block with links")
        if len(desc.encode()) > 4990:
            warn.append("over 4,990 bytes: fine in Studio (it counts characters), but tools/upload_youtube.py would cut it")
        judge(f"{name} {lang} title/description", bad,
              f"title {len(title)}, description {len(desc)} characters, {len(desc.encode())} bytes", warn)
    odd = sorted(set(files) ^ (set(entries) - {"en"}))
    if odd:
        add("WARN", name, "only subtitles or only a title/description for: " + ", ".join(odd))


def main():
    ap = argparse.ArgumentParser(description="Check a long video's upload package (local files only).")
    ap.add_argument("project", type=Path, help="projects/<slug>")
    ap.add_argument("--out", type=Path, help="write a JSON report here")
    ap.add_argument("--subs", type=Path, help="translations folder (default: output/subtitles_page)")
    ap.add_argument("--json", type=Path, help="another upload json; media still comes from the project's output folder")
    a = ap.parse_args()
    output = a.project.resolve() / "output"
    source = a.json or output / f"UPLOAD_LONG_{a.project.resolve().name}.json"
    try:
        up = json.loads(source.read_text(encoding="utf-8"))
        if not isinstance(up, dict):
            raise ValueError("not a JSON object")
    except (OSError, ValueError) as e:
        up = None
        add("FAIL", "0 upload json", f"cannot read {source}: {e}")
    if up is not None:
        video_path, captions = output / (up.get("video_file") or ""), output / (up.get("captions") or "")
        video = probe(video_path)
        check_text(up, video)
        check_tags(up)
        check_credits_and_settings(up)
        check_video(up, video_path, video)
        check_thumbnail(output / (up.get("thumbnail") or ""))
        check_captions(captions, video)
        check_translations(up, a.subs or output / "subtitles_page", captions)

    for r in results:
        print(f"{r['status']}  {r['check']}: {r['detail']}")
    count = Counter(r["status"] for r in results)
    print(f"\n{'FAILED' if count['FAIL'] else 'PASSED'}: "
          f"{count['PASS']} pass, {count['WARN']} warn, {count['FAIL']} fail")
    if a.out:
        a.out.write_text(json.dumps({"upload_json": str(source), "passed": not count["FAIL"], "counts": count,
                                     "checks": results}, ensure_ascii=False, indent=1), encoding="utf-8")
    return 1 if count["FAIL"] else 0


if __name__ == "__main__":
    sys.exit(main())
