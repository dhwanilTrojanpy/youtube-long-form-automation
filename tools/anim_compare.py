#!/usr/bin/env python3
"""Before/after stills of the Your Channel scene kinds, from the test piece's saved props.

  .venv/bin/python tools/anim_compare.py stills docs/style_test/anim_before   # mid-arrival + settled frame per kind
  .venv/bin/python tools/anim_compare.py stills docs/style_test/anim_after
  .venv/bin/python tools/anim_compare.py sheets                               # docs/style_test/anim_compare_<kind>.jpg
  .venv/bin/python tools/anim_compare.py kinds projects/_longform_open_test docs/style_test/open_kinds  # every visual of a script, 3 frames each

Stills come from the CollageTest composition through remotion/stills.mjs (one bundle for all of them).
The test piece's media must be staged (remotion/public/jobs/_longform_test; build with PROPS_ONLY=1 KEEP_JOB=1).
"""
import json, subprocess, sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RM = ROOT / "remotion"
ST = ROOT / "docs" / "style_test"
# kind -> (index of the shot in the test piece, mid-arrival frame, settled frame); None = pick by kind
PICK = {"headline": (None, 7, 100), "page": (None, 100, 215), "cutoutcard": (None, 9, 150), "quotecard": (None, 10, 80), "postcard": (None, 8, 45),
        "barchart": (None, 60, 165), "seatchart": (None, 40, 140), "timeline2": (None, 126, 235), "nodes": (None, 42, 130), "datecard": (None, 5, 50),
        "chaptercard": (None, 9, 38), "clipwindow": (9, 5, 45), "map": (None, 34, 115), "chapterlist": (None, 16, 95), "latetitle": (None, 8, 60)}


def run_jobs(jobs, name):
    jf = ST / f"_{name}_jobs.json"; ST.mkdir(parents=True, exist_ok=True)
    jf.write_text(json.dumps(jobs))
    r = subprocess.run(["node", "stills.mjs", str(jf)], cwd=RM)
    jf.unlink(missing_ok=True)
    return r.returncode == 0


def stills(outdir, theme=None):
    props = json.loads((ROOT / "projects/_longform_test/work/long/remotion_props.json").read_text())
    out = Path(outdir).resolve(); out.mkdir(parents=True, exist_ok=True)
    jobs = []
    for kind, (idx, mid, settled) in PICK.items():
        s = props["shots"][idx] if idx is not None else next(x for x in props["shots"] if x["kind"] == kind)
        L = int(round((s["end"] - s["start"]) * 30))
        p = {"kind": s["kind"], "data": s["data"], "at": s.get("at"), "len": max(L, settled + 2), "theme": theme if theme is not None else props.get("theme"), "label": s.get("label")}
        jobs.append({"comp": "CollageTest", "props": p, "frame": mid, "out": str(out / f"{kind}_1_arriving.jpg")})
        jobs.append({"comp": "CollageTest", "props": p, "frame": settled, "out": str(out / f"{kind}_2_settled.jpg")})
    return run_jobs(jobs, out.name)


def sheets():
    b, a = ST / "anim_before", ST / "anim_after"
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 30)
    except Exception:
        font = ImageFont.load_default()
    for kind in PICK:
        cells = [(b / f"{kind}_1_arriving.jpg", "BEFORE, arriving"), (a / f"{kind}_1_arriving.jpg", "AFTER, arriving"),
                 (b / f"{kind}_2_settled.jpg", "BEFORE, settled"), (a / f"{kind}_2_settled.jpg", "AFTER, settled")]
        if not all(c[0].exists() for c in cells):
            print("skip", kind); continue
        W, H, pad, bar = 960, 540, 12, 44
        sheet = Image.new("RGB", (2 * W + 3 * pad, 2 * (H + bar) + 3 * pad), (30, 30, 30))
        d = ImageDraw.Draw(sheet)
        for i, (f, cap) in enumerate(cells):
            x, y = pad + (i % 2) * (W + pad), pad + (i // 2) * (H + bar + pad)
            d.text((x + 4, y + 6), f"{kind}: {cap}", fill=(240, 240, 240), font=font)
            sheet.paste(Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS), (x, y + bar))
        sheet.save(ST / f"anim_compare_{kind}.jpg", quality=88)
        print("sheet", kind)


def kinds(project, outdir, only=None):
    """Three frames (arriving, middle, end) of every visual in a script, staged the way a build stages them."""
    sys.path.insert(0, str(ROOT / "tools"))
    import shutil, longform
    project = Path(project).resolve(); slug = project.name
    script = json.loads((project / "script.json").read_text())
    scenes = script["long"]["scenes"]
    try:
        import longform_opening
        scenes = longform_opening.expand(scenes)
    except ImportError:
        pass
    prep, tl = longform.estimate_timeline(scenes)
    probs = longform.gather_files(project, prep, log=lambda *a: None)
    if probs:
        print("\n".join(probs)); return False
    prep = longform.prepare_scenes(prep)
    shots = longform.plan_shots(prep, tl)
    job = RM / "public" / "jobs" / slug
    if job.exists():
        shutil.rmtree(job)
    job.mkdir(parents=True)
    longform.stage_media(project, shots, job, slug, log=print)
    out = Path(outdir).resolve(); out.mkdir(parents=True, exist_ok=True)
    jobs, seen = [], {}
    for s in shots:
        k = s["kind"]
        if only and k not in only:
            continue
        seen[k] = seen.get(k, 0) + 1
        L = max(20, int(round((s["end"] - s["start"]) * 30)))
        p = {"kind": k, "data": {a: b for a, b in s["data"].items() if not a.startswith("_")}, "at": s.get("at"), "len": L, "theme": script.get("look") or {}, "label": s.get("label")}
        for tag, fr in (("a", min(8, L - 1)), ("b", L // 2), ("c", max(0, L - 4))):
            jobs.append({"comp": "CollageTest", "props": p, "frame": fr, "out": str(out / f"{k}{seen[k]}_{tag}.jpg"), "scale": 0.5})
    return run_jobs(jobs, out.name)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "stills":
        th = json.loads(sys.argv[3]) if len(sys.argv) > 3 else None
        sys.exit(0 if stills(sys.argv[2], th) else 1)
    elif cmd == "sheets":
        sheets()
    elif cmd == "kinds":
        sys.exit(0 if kinds(sys.argv[2], sys.argv[3], sys.argv[4].split(",") if len(sys.argv) > 4 else None) else 1)
    else:
        print(__doc__)
