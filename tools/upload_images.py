#!/usr/bin/env python3
"""Upload-ready copies of channel art and thumbnails, under YouTube's file limits (owner, 2026-12-23).

    .venv/bin/python tools/upload_images.py make  <folder> [<folder> ...]   # writes <folder>/upload_ready/
    .venv/bin/python tools/upload_images.py check <folder> [<folder> ...]   # exit 1 if any copy is missing or over

Limits (YouTube Help, read 2026-12-23; the owner's own ceiling is 6 MB for every image; we keep to the stricter):
  banner     6 MB or smaller, 2560x1440 recommended (min 2048x1152)   -> we keep under 4 MB
  avatar     15 MB on the page; we keep under 4 MB
  watermark  square, 150x150 or more, less than 1 MB, transparency kept (PNG)
  thumbnail  JPG or PNG, 16:9 (9:16 for Shorts); we keep under 2 MB so it passes on every device
The originals are never changed. A PNG is first re-saved optimised; if still over its limit it becomes a
high-quality JPEG (quality 95, no colour subsampling), stepping the quality down only as far as needed.
"""
import sys
from pathlib import Path
from PIL import Image

MB = 1024 * 1024
RULES = [("watermark", 1 * MB, True), ("banner", 4 * MB, False), ("avatar", 4 * MB, False), ("thumbnail", 2 * MB, False), ("_first", 2 * MB, False)]


def rule(name):
    for key, cap, alpha in RULES:
        if key in name.lower():
            return cap, alpha
    return None


def targets(folder):
    return sorted(f for f in Path(folder).iterdir() if f.suffix.lower() in (".png", ".jpg", ".jpeg") and rule(f.name) and not f.name.startswith("sample_"))


def make(folder):
    out = Path(folder) / "upload_ready"; out.mkdir(exist_ok=True)
    rows = []
    for f in targets(folder):
        cap, alpha = rule(f.name)
        im = Image.open(f)
        if f.stat().st_size <= cap and f.suffix.lower() != ".png":
            dst = out / f.name; dst.write_bytes(f.read_bytes())
        else:
            dst = out / (f.stem + ".png")
            im.save(dst, optimize=True)
            if dst.stat().st_size > cap or (not alpha and dst.stat().st_size > 2 * MB):
                if alpha:
                    raise SystemExit(f"{f}: still over {cap} bytes as PNG and must keep transparency; make it smaller")
                dst.unlink(); dst = out / (f.stem + ".jpg")
                for q in (95, 92, 90, 87, 85):
                    im.convert("RGB").save(dst, quality=q, subsampling=0, optimize=True)
                    if dst.stat().st_size <= cap:
                        break
        rows.append((f.name, f.stat().st_size, dst.name, dst.stat().st_size, im.size))
        print(f"{f.name}: {f.stat().st_size / MB:.2f} MB -> upload_ready/{dst.name}: {dst.stat().st_size / MB:.2f} MB  {im.size[0]}x{im.size[1]}")
    return rows


def check(folder):
    bad = []
    out = Path(folder) / "upload_ready"
    for f in targets(folder):
        cap, _ = rule(f.name)
        got = [g for g in out.glob(f.stem + ".*")] if out.exists() else []
        if not got:
            bad.append(f"{f}: no upload-ready copy (run upload_images.py make)")
        elif got[0].stat().st_size > cap:
            bad.append(f"{got[0]}: {got[0].stat().st_size / MB:.2f} MB is over the {cap / MB:.0f} MB limit")
        elif got[0].stat().st_mtime < f.stat().st_mtime:
            bad.append(f"{got[0]}: older than its original (run upload_images.py make)")
    return bad


if __name__ == "__main__":
    cmd, folders = sys.argv[1], sys.argv[2:]
    if cmd == "make":
        for d in folders:
            make(d)
    else:
        bad = [b for d in folders for b in check(d)]
        print("\n".join(bad) or "upload images: all under the limits")
        sys.exit(1 if bad else 0)
