#!/usr/bin/env python3
"""Builds the pack a fresh-eyes reviewer judges (docs/rules/12_REVIEW_GATE.md, .claude/skills/human-review).

  .venv/bin/python tools/review_pack.py projects/<slug> [--round 1]

Writes projects/<slug>/review_pack/round<N>/ with only finished files: final/ (videos, thumbnails, upload sheets),
frames/ (time-stamped contact sheets), audio/ (speech-to-text of the FINAL mixed audio + AUDIO_REPORT.json),
shelf/ (our thumbnail at phone size among real competitor thumbnails) and RULES.txt. Nothing is uploaded.
"""
import argparse, json, random, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONT = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def dur(p):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]).stdout.strip() or 0)


def sheet(video, out, t0, t1, fps, width, cols=5, rows=4):
    """Contact sheets of video[t0:t1] at fps, time code burned in. Returns the files written."""
    if t1 - t0 <= 0.05:
        return []
    out = Path(out)
    # this ffmpeg has no drawtext, so times go in a text file beside the sheets
    vf = f"fps={fps},scale={width}:-2,tile={cols}x{rows}:padding=4:margin=4"
    r = run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t0}", "-t", f"{t1 - t0}", "-i", str(video), "-vf", vf, "-q:v", "4", str(out.with_name(out.stem + "_%03d.jpg"))])
    if r.returncode:
        print("sheet failed:", r.stderr[-300:])
    files = sorted(out.parent.glob(out.stem + "_*.jpg"))
    per = cols * rows
    lines = [f"{out.stem}: frames read left to right, top to bottom; one frame every {1 / fps:.2f} s"]
    for i, f in enumerate(files):
        a0 = t0 + i * per / fps
        lines.append(f"{f.name}: first frame at {a0:.1f} s, last at {min(t1, a0 + (per - 1) / fps):.1f} s")
    out.with_name(out.stem + "_TIMES.txt").write_text("\n".join(lines) + "\n")
    return sorted(out.parent.glob(out.stem + "_*.jpg"))


def transcript(video, out):
    from faster_whisper import WhisperModel
    import numpy as np, soundfile as sf, tempfile
    global _M
    try:
        _M
    except NameError:
        _M = WhisperModel("small.en", device="cpu", compute_type="int8")
    with tempfile.TemporaryDirectory() as td:
        w = Path(td) / "a.wav"
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", "16000", str(w)])
        a, _ = sf.read(str(w))
    segs, _ = _M.transcribe(a.astype(np.float32), beam_size=3, vad_filter=True)
    lines = [f"[{int(s.start // 60)}:{s.start % 60:05.2f} - {int(s.end // 60)}:{s.end % 60:05.2f}] {s.text.strip()}" for s in segs]
    Path(out).write_text("\n".join(lines) + "\n")
    return len(lines)


def audio_numbers(video):
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vn", "-af", "ebur128=peak=true,silencedetect=noise=-50dB:d=0.8", "-f", "null", "-"])
    err = r.stderr
    mom = [(float(t), float(m)) for t, m in re.findall(r"t:\s*([\d.]+)\s+TARGET.*?M:\s*(-?[\d.]+)", err)]
    per_s, cur, acc = [], 0, []
    for t, m in mom:
        if int(t) != cur:
            if acc:
                per_s.append(round(max(acc), 1))
            cur, acc = int(t), []
        acc.append(m)
    I = re.findall(r"I:\s*(-?[\d.]+) LUFS", err); TP = re.findall(r"Peak:\s*(-?[\d.]+) dBFS", err)
    sil = [{"start": round(float(a), 2), "seconds": round(float(b), 2)} for a, b in zip(re.findall(r"silence_end: ([\d.]+)", err), re.findall(r"silence_duration: ([\d.]+)", err))]
    for s in sil:
        s["start"] = round(s["start"] - s["seconds"], 2)
    return {"integrated_lufs": float(I[-1]) if I else None, "true_peak_dbfs": float(TP[-1]) if TP else None, "silences_0_8s_or_more": sil, "momentary_loudness_per_second_lufs": per_s}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("project"); ap.add_argument("--round", type=int, default=0); a = ap.parse_args()
    P = Path(a.project); P = P if P.is_absolute() else ROOT / P
    slug = P.name; out = P / "output"
    n = a.round or (2 if (P / "review_pack/round1").exists() else 1)
    pack = P / f"review_pack/round{n}"
    if pack.exists():
        shutil.rmtree(pack)
    for d in ("final", "frames", "audio", "shelf"):
        (pack / d).mkdir(parents=True)
    long = out / f"LONG_{slug}.mp4"
    shutil.copy2(long, pack / "final/LONG.mp4")
    from longform_run import shorts_on
    reels = sorted(out.glob(f"SHORT?_{slug}.mp4")) if shorts_on(json.loads((P / "script.json").read_text())) else []  # Shorts are out of the workflow since 2026-12-26
    for k, r in enumerate(reels, 1):
        shutil.copy2(r, pack / f"final/REEL{k}.mp4")
        u = out / f"UPLOAD_SHORT{k}_{slug}.txt"
        if u.exists():
            shutil.copy2(u, pack / f"final/UPLOAD_REEL{k}.txt")
    if (out / f"UPLOAD_LONG_{slug}.txt").exists():
        shutil.copy2(out / f"UPLOAD_LONG_{slug}.txt", pack / "final/UPLOAD_LONG.txt")
    pick = out / "thumbnail_long.png"
    others = [t for t in sorted(out.glob("thumbnail_[A-Z].png")) if t.read_bytes() != pick.read_bytes()]
    shutil.copy2(pick, pack / "final/thumbnail_1.png")
    for k, t in enumerate(others[:2], 2):
        shutil.copy2(t, pack / f"final/thumbnail_{k}.png")
    # frames
    D = dur(long)
    checks = json.loads((out / "LONGFORM_CHECKS.json").read_text()) if (out / "LONGFORM_CHECKS.json").exists() else {}
    mix = json.loads((out / "SOURCE_MIX.json").read_text()) if (out / "SOURCE_MIX.json").exists() else {}
    title_at = float(((mix.get("opening") or {}).get("title_at_s")) or 90)
    F = pack / "frames"
    sheet(long, F / "long_opening_a", 0, 10, 2, 480)
    sheet(long, F / "long_opening_b", 10, title_at + 5, 1, 480)
    sheet(long, F / "long_body", title_at + 5, max(title_at + 6, D - 90), 0.25, 480)
    sheet(long, F / "long_ending", max(0, D - 90), D, 0.5, 480)
    for k, r in enumerate(reels, 1):
        d = dur(r)
        sheet(r, F / f"reel{k}_a", 0, 3, 4, 270, cols=6, rows=2)
        sheet(r, F / f"reel{k}_b", 3, d, 1, 270, cols=8, rows=3)
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(r), "-frames:v", "1", "-vf", "scale=270:480", str(F / f"reel{k}_first.jpg")])
        sheet(r, F / f"reel{k}_loop_end", max(0, d - 1), d, 6, 270, cols=6, rows=1)
    # audio
    A = pack / "audio"
    rep = {"note": "Measured from the final files. Nobody on the project has listened to this mix.", "long": audio_numbers(long), "long_mix_report": checks.get("sound"), "voice": checks.get("voice")}
    transcript(long, A / "TRANSCRIPT_LONG.txt")
    sj = json.loads((out / "SHORTS.json").read_text()) if (out / "SHORTS.json").exists() else []
    for k, r in enumerate(reels, 1):
        transcript(r, A / f"TRANSCRIPT_REEL{k}.txt")
        rep[f"reel{k}"] = dict(audio_numbers(r), build=next(({q: v for q, v in s.items() if q in ("seconds", "loudness_lufs", "music_lift_db", "real_material_share", "music_vs_voice", "end_seconds", "fade_out_s")} for s in sj if s.get("n") == k), None))
    # music against voice, scene by scene (rule 6.10 item 3): the lowest number of the long video and of each reel up front;
    # the full tables are in long_mix_report.music_vs_voice and reel<k>.build.music_vs_voice
    def _mvv(m):
        return None if not m else {q: m.get(q) for q in ("min_db", "min_scene", "min_at_s", "limit_db", "ok", "opening_under_voice_db", "body_under_voice_db",
                                                         "opening_louder_than_body_under_voice_db", "opening_louder_than_body_in_gaps_db", "gap_lift_min_db", "gap_lift_median_db", "gaps_under_9_db")}
    rep["music_vs_voice"] = {"long": _mvv((checks.get("sound") or {}).get("music_vs_voice"))} | {f"reel{k}": _mvv(((rep.get(f"reel{k}") or {}).get("build") or {}).get("music_vs_voice")) for k in range(1, len(reels) + 1)}
    extra = json.loads((P / "script_extra.json").read_text()) if (P / "script_extra.json").exists() else {}
    rep["library_tracks"] = [c for c in ((extra.get("music") or {}).get("chapters") or []) if isinstance(c, dict) and c.get("file")]
    (A / "AUDIO_REPORT.json").write_text(json.dumps(rep, indent=1))
    for f in (out / "DELIVERY.json", P / "work/VOICE_CHECK.json"):
        if f.exists():
            shutil.copy2(f, A / f.name)
    # shelf: ours among real competitor thumbnails at phone size
    from PIL import Image
    th = ROOT / "research/packaging/thumbs"
    titles = {}
    for tsv in (ROOT / "research/packaging").glob("list_*.tsv"):
        for ln in tsv.read_text().splitlines():
            c = ln.split("\t")
            if len(c) >= 3:
                titles[c[0]] = (tsv.stem.replace("list_", ""), c[2])
    rnd = random.Random(slug + str(n))
    by = {}
    for f in sorted(th.glob("*.jpg")):
        by.setdefault(f.stem.split("_")[0], []).append(f)
    pool = [rnd.choice(v) for v in by.values()]; rnd.shuffle(pool); pool = pool[:11]
    at = rnd.choice([i for i in range(12) if i not in (0, 11)])
    cells = pool[:at] + [pick] + pool[at:]
    W = Image.new("RGB", (3 * 320 + 4 * 12, 4 * 180 + 5 * 12), (15, 15, 15)); lines = []
    script = json.loads((P / "script.json").read_text())
    for i, f in enumerate(cells[:12]):
        im = Image.open(f).convert("RGB").resize((320, 180), Image.LANCZOS)
        W.paste(im, (12 + (i % 3) * 332, 12 + (i // 3) * 192))
        vid = f.stem.split("_", 1)[1] if f != pick else None
        ch, t = titles.get(vid, (f.stem.split("_")[0], "(title not saved)")) if vid else ("?", script.get("title"))
        lines.append(f"{i + 1}. row {i // 3 + 1}, column {i % 3 + 1}: {t}")
    W.save(pack / "shelf/shelf_phone.png")
    (pack / "shelf/shelf_titles.txt").write_text("\n".join(lines) + "\n")
    (pack / "RULES.txt").write_text("\n".join(str(ROOT / p) for p in ["docs/rules/04_DESIGN.md", "docs/rules/03_TITLE_AND_THUMBNAIL.md", "docs/rules/02_STORYTELLING.md", "docs/rules/06_MUSIC_AND_SOUND.md", "docs/rules/08_DESCRIPTION_AND_METADATA.md"]) + "\n")
    print(json.dumps({"pack": str(pack.relative_to(ROOT)), "round": n, "reels": len(reels), "frames": len(list(F.glob('*.jpg'))), "long_lufs": rep["long"]["integrated_lufs"], "ours_at": at + 1}))


if __name__ == "__main__":
    main()
