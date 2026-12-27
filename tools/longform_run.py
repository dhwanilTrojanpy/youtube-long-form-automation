#!/usr/bin/env python3
"""One Your Channel project end to end, as a supervisor plan with checkpointed steps that resume.

  .venv/bin/python tools/longform_run.py projects/<slug>            # writes research/runs/plans/<date>_longform_<slug>.json
  .venv/bin/python tools/longform_run.py projects/<slug> --start    # ... and starts it detached (survives Claude / Terminal closing)
  .venv/bin/python tools/longform_run.py projects/<slug> --fresh    # forget finished steps of an earlier run of the same plan
  .venv/bin/python tools/longform_run.py summary projects/<slug>    # the last step: every check in one list (exit 1 if one fails)

Steps (each is saved when done; starting the same plan again continues at the step that stopped):
  1 plan checks   source mix on the script, compliance, uniqueness           (seconds; stops the run when one fails)
  2 voice         make_video.py --stage voice: sentence by sentence into work/long/voice_parts/, resumes
  3 thumbnails    thumb_studio.py make                                        (optional)
  4 long render   make_video.py --stage render: about 3-minute segments in work/long/segments/, resumes, joined exactly
  5 shorts        longform_shorts.py make: the 3 or 4 vertical Shorts planned   (only when script.json has "shorts" and "shorts_enabled" is not false in config/)
  6 summary       source mix on the render, compliance, uniqueness, QA, Shorts check -> output/RUN_SUMMARY.json

Watch:   tail -f research/runs/<plan name>/supervisor.log      (one line per step, a "still running" line every 3 minutes)
         tail -f research/runs/<plan name>/<step>_<try>.log    (the step's own lines: "voice: 41/212 spoken ...", "render: segment 3/7 ...")
         .venv/bin/python tools/supervisor.py live
Resume:  .venv/bin/python tools/supervisor.py start research/runs/plans/<plan name>.json
Nothing is uploaded. The Mac stays awake (caffeinate) but must stay on; a closed lid on battery still sleeps.
"""
import json, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = ".venv/bin/python"


def shorts_on(script):
    """Shorts were taken out of the workflow (owner, 2026-12-26): "shorts_enabled": false in config/. A missing key keeps the old behaviour."""
    cfg = json.loads((ROOT / "config/channel.json").read_text())
    p = ROOT / "config/channels" / f"{script.get('channel')}.json"
    if p.exists():
        cfg.update(json.loads(p.read_text()))
    return bool(cfg.get("shorts_enabled", True))


def make_plan(project, fresh=False):
    project = Path(project).resolve()
    rel = project.relative_to(ROOT).as_posix()
    slug = project.name
    script = json.loads((project / "script.json").read_text())
    if script.get("channel") != "your-channel":
        sys.exit("longform_run.py is for Your Channel projects (channel \"your-channel\")")
    q = f'"{rel}"'
    out = f"{rel}/output"
    steps = [
        {"name": "plan checks", "tries": 1,
         "cmd": f"{PY} tools/script_delivery.py {q} && {PY} tools/bystander_check.py {q} && {PY} tools/source_mix.py {q} --planned && {PY} tools/compliance.py {q} long && {PY} tools/uniqueness.py {q} long"},
        {"name": "voice", "tries": 4, "cmd": f"caffeinate -i {PY} tools/make_video.py {q} --only long --stage voice",
         "expect": [f"{rel}/work/long/voice_ready.json"]},
        {"name": "thumbnails", "optional": True, "tries": 2, "cmd": f"{PY} tools/thumb_studio.py make {q}", "expect": [f"{out}/thumbnail_A.png"]},
        {"name": "long render", "tries": 4, "cmd": f"caffeinate -i {PY} tools/make_video.py {q} --only long --stage render",
         "expect": [f"{out}/LONG_{slug}.mp4"]},
    ]
    n = len((script.get("shorts") or [])[:4])  # 3 or 4 Shorts, as many as the script plans (tools/longform_shorts.py MAX_SHORTS)
    if n and shorts_on(script):
        steps.append({"name": "shorts", "tries": 3, "cmd": f"caffeinate -i {PY} tools/longform_shorts.py make {q}", "expect": [f"{out}/SHORT{n}_{slug}.mp4"]})
    steps.append({"name": "summary", "tries": 1, "cmd": f"{PY} tools/longform_run.py summary {q}", "expect": [f"{out}/RUN_SUMMARY.json"]})
    name = f"{date.today().isoformat()}_longform_{slug.strip('_')}"
    plan = {"name": name, "email": False, "debug_agent": False,
            "report": f"Your Channel end to end: {script.get('long', {}).get('title') or script.get('title')}. Nothing uploaded.", "steps": steps}
    pf = ROOT / "research/runs/plans" / f"{name}.json"
    pf.parent.mkdir(parents=True, exist_ok=True)
    pf.write_text(json.dumps(plan, indent=1))
    state = ROOT / "research/runs" / name / "state.json"
    if fresh and state.exists():
        state.unlink()
    if state.exists():
        st = json.loads(state.read_text())
        print(f"note: this plan ran before ({st.get('status')}; done: {st.get('done')}). Starting it continues after those steps; --fresh starts from step 1 (finished voice parts and render segments are still reused).")
    if (ROOT / "research/cycle/PAUSED").exists():
        print("note: research/cycle/PAUSED exists: " + (ROOT / "research/cycle/PAUSED").read_text().strip()[:160])
    words = sum(len((s.get("narration") or "").split()) for s in script["long"]["scenes"])
    mins = words / 175
    print(f"plan: {pf.relative_to(ROOT)}  ({len(steps)} steps; about {words} words = {mins:.0f} narrated minutes; voice work roughly {mins * 3:.0f} to {mins * 4.5:.0f} min, render roughly {mins * 1.2 + 3:.0f} min)")
    print(f"start:  {PY} tools/supervisor.py start {pf.relative_to(ROOT)}")
    print(f"watch:  tail -f research/runs/{name}/supervisor.log")
    return pf


def summary(project):
    project = Path(project).resolve(); out = project / "output"; slug = project.name
    script = json.loads((project / "script.json").read_text())
    sys.path.insert(0, str(ROOT / "tools"))
    import source_mix, compliance, uniqueness, qa
    rows = []

    def add(name, ok, note=""):
        rows.append({"check": name, "pass": bool(ok), "note": str(note)[:300]})
    try:
        r = source_mix.report(project, planned=False); add("source mix (render)", r["pass"], "; ".join(r["fails"]) or r["share"])
    except Exception as e:
        add("source mix (render)", False, e)
    try:
        r = compliance.check(project, "long"); add("compliance", r["pass"], "; ".join(f"{i['rule']}: {i['msg']}" for i in r["issues"] if i["level"] == "BLOCK"))
    except Exception as e:
        add("compliance", False, e)
    try:
        r = uniqueness.check(str(project), "long", False); add("uniqueness", r["pass"], "; ".join(f"{i['rule']}: {i['msg']}" for i in r["issues"] if i["level"] == "BLOCK"))
    except Exception as e:
        add("uniqueness", False, e)
    video = out / f"LONG_{slug}.mp4"
    meta = json.loads((out / f"UPLOAD_LONG_{slug}.json").read_text()) if (out / f"UPLOAD_LONG_{slug}.json").exists() else None
    r = qa.check(video, "long", meta)
    probs = [p for p in r["problems"] if not (script.get("test_only") and p.startswith("too short"))]
    add("QA long video", not probs, "; ".join(probs) or r["info"])
    uc = out / "LONGFORM_CHECKS.json"
    if uc.exists():
        j = json.loads(uc.read_text()); bad = j["voice"]["fails"] + j["plan"]["fails"] + j.get("missing_sources", [])
        add("voice, plan and source lines", not bad, "; ".join(bad) or f"{j['voice']['wpm_talking']} wpm, {j['voice']['minutes']} min")
    if script.get("shorts") and shorts_on(script):
        f = out / "SHORTS_CHECK.json"
        if f.exists():
            j = json.loads(f.read_text()); want = len(script["shorts"][:4])
            made = [m for m in (j.get("shorts") or []) if (out / f"SHORT{m.get('n')}_{slug}.mp4").exists()]
            short_of = [] if len(made) >= want else [f"{want} Shorts planned, {len(made)} rendered"]
            add("Shorts", j["pass"] and not short_of, "; ".join(j["issues"] + short_of) or j.get("shorts"))
        else:
            add("Shorts", False, "SHORTS_CHECK.json missing")
    # upload-ready images under YouTube's file limits (owner, 2026-12-23): made here, then checked
    import upload_images
    try:
        upload_images.make(out); bad = upload_images.check(out)
    except SystemExit as e:
        bad = [str(e)]
    add("upload-ready images under the size limits", not bad, "; ".join(bad) or f"{out.name}/upload_ready/")
    ok = all(x["pass"] for x in rows)
    (out / "RUN_SUMMARY.json").write_text(json.dumps({"project": slug, "pass": ok, "checks": rows, "uploaded": False}, indent=1))
    for x in rows:
        print(("PASS  " if x["pass"] else "FAIL  ") + x["check"] + (": " + x["note"] if x["note"] else ""))
    print("ALL CHECKS PASSED" if ok else "SOME CHECKS FAILED (output/RUN_SUMMARY.json)")
    return 0 if ok else 1


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if not a:
        sys.exit(__doc__)
    if a[0] == "summary":
        sys.exit(summary(a[1]))
    pf = make_plan(a[0], fresh="--fresh" in sys.argv)
    if "--start" in sys.argv:
        import subprocess
        subprocess.run([sys.executable, str(ROOT / "tools/supervisor.py"), "start", str(pf)], cwd=ROOT)
