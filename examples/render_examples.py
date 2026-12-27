#!/usr/bin/env python3
"""Render the README's example pictures: seven made-graphic scene kinds and three frames of the trailer demo.

  .venv/bin/python examples/trailer-demo/make_placeholders.py
  .venv/bin/python examples/render_examples.py            # writes docs/img/*.jpg (needs `npm install` in remotion/)

The scene kinds use demo data (public figures about the Apollo programme) and the theme below. Change THEME to see
the same scenes in another look: every video gets its own.
"""
import json, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "docs/img"
THEME = {"accent1": "#c8281e", "window": "tv", "transition": "unfold", "desk": "grid"}

jobs = []
for j in json.loads((ROOT / "examples/scene-kinds/jobs.json").read_text()):
    props = {"kind": j["kind"], "data": j["data"], "at": j.get("at"), "len": j["frame"] + 2, "theme": THEME}
    jobs.append({"comp": "CollageTest", "props": props, "frame": j["frame"], "out": str(IMG / f"scene_{j['name']}.jpg"), "scale": 0.5})
trailer = json.loads((ROOT / "examples/trailer-demo/props.json").read_text())
for name, frame in (("trailer_scene_1", 120), ("trailer_join", 186), ("trailer_scene_3", 430), ("trailer_title", 600)):
    jobs.append({"comp": "TrailerTemplate", "props": trailer, "frame": frame, "out": str(IMG / f"{name}.jpg"), "scale": 0.5})
with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
    json.dump(jobs, f)
sys.exit(subprocess.run(["node", "stills.mjs", f.name], cwd=ROOT / "remotion").returncode)
