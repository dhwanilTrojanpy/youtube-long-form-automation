#!/usr/bin/env python3
"""Source mix of a Your Channel video: share of running time per kind of source.

  .venv/bin/python tools/source_mix.py projects/<slug>            # the rendered plan if there is one, else the script
  .venv/bin/python tools/source_mix.py projects/<slug> --planned  # from script.json alone (before narration)

Sources: real footage and photos (clip windows, photo bursts, cut-out photos of real people) | real documents
(headlines, pages, posts, sourced quotes) | made graphics (charts, maps, node diagrams, timelines, cards) | AI-made |
other. Also the longest stretch without real material and the longest stretch with nothing new on screen.
Fails outside docs/rules/04_STYLE.md part C: real 45-55%, documents 10-15%, made graphics 25-35%, AI 0, never 12 s
without real material, never 4 s with nothing new, first picture real. More real material than the target is a note,
not a failure. make_video.py runs it on the plan before narrating and again after the render.
Writes output/SOURCE_MIX.json. Exit code 1 on failure.
"""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import longform  # noqa: E402


def report(project, planned=False):
    project = Path(project).resolve()
    script = json.loads((project / "script.json").read_text())
    import longform_opening
    scenes = longform_opening.expand(script["long"]["scenes"])  # an opening engine spec becomes ordinary scenes
    plan_file = project / "work" / "long" / "longform_plan.json"
    if not planned and plan_file.exists():
        p = json.loads(plan_file.read_text())
        shots = [dict(s, data={"times": s.get("times", [])}) for s in p["shots"]]
        # the saved plan keeps the timing; rebuild the element data from the script for the "nothing new" count
        prep, _ = longform.estimate_timeline(scenes)
        longform.gather_files(project, prep, log=lambda *a: None)
        tl = next(iter(sorted((project / "work" / "long").glob("timeline_*.json"), key=lambda f: -f.stat().st_mtime)), None)
        if tl:
            timeline = json.loads(tl.read_text())
            if len(timeline["scenes"]) == len(prep):
                shots = longform.plan_shots(prep, timeline, script.get("look"))
        opening = longform.opening_report(prep, timeline, shots) if tl and len(timeline["scenes"]) == len(prep) else None
        rep = longform.check_plan(shots, p["duration"], p.get("opening_end", 0.0), opening, look=script.get("look") or {}, slug=project.name)
        rep["basis"] = "render plan (real narration timing)"
    else:
        prep, timeline = longform.estimate_timeline(scenes)
        longform.gather_files(project, prep, log=lambda *a: None)
        prep = longform.prepare_scenes(prep)
        shots = longform.plan_shots(prep, timeline, script.get("look"))
        rep = longform.check_plan(shots, timeline["duration"], longform.opening_end_of(prep, timeline), longform.opening_report(prep, timeline, shots), look=script.get("look") or {}, slug=project.name)
        rep["basis"] = "script estimate (175 words a minute)"
    rep["project"] = project.name
    rep["by_kind_seconds"] = {}
    for s in shots:
        rep["by_kind_seconds"][s["kind"]] = round(rep["by_kind_seconds"].get(s["kind"], 0) + s["end"] - s["start"], 1)
    (project / "output").mkdir(exist_ok=True)
    (project / "output" / ("SOURCE_MIX_plan.json" if rep["basis"].startswith("script") else "SOURCE_MIX.json")).write_text(json.dumps(rep, indent=1))
    return rep


if __name__ == "__main__":
    r = report(sys.argv[1], planned="--planned" in sys.argv)
    print(json.dumps(r, indent=1)); sys.exit(0 if r["pass"] else 1)
