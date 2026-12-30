#!/usr/bin/env python3
"""The week of one long video: which stage is due today, which topic the week has, and whether a step may run.

  .venv/bin/python tools/week_plan.py today                         week, stage (research / update / build / check / none), topic, project
  .venv/bin/python tools/week_plan.py queue add --week 2027-W02 --topic "<topic>" [--angle "<how to tell it>"] [--notes "..."] [--project <folder>] [--by owner]
  .venv/bin/python tools/week_plan.py queue list
  .venv/bin/python tools/week_plan.py queue set-project --week 2027-W02 --project <folder>      after the research run made the project
  .venv/bin/python tools/week_plan.py may post   projects/<slug>    exit 0 if the post may be made now, else 1 with the reason
  .venv/bin/python tools/week_plan.py may update projects/<slug>
  .venv/bin/python tools/week_plan.py may build  projects/<slug>
  .venv/bin/python tools/week_plan.py may publish projects/<slug>
"this-week" in place of the folder means this week's project.
Every command takes --date YYYY-MM-DD to ask about another day.

The week (config/week_plan.json; docs/WEEK_PLAN.md):
  research day   find the hottest topic that fits the channel, or take the one queued for this week; research, story, script, fact check
  update days    same story, no video yet: new facts and evidence, re-check what can change, improve the script, clear pictures.
                 Each run adds a dated entry to projects/<slug>/UPDATES.md
  build day      a last update of the facts, then voice, build, render and reviews; shown to the owner
  check day      the day it goes out: a last look at the news, a small re-edit if a fact changed. Published only with the owner's approval
Gates:
  post    only for this week's project, only after its fact check says PASS, from the research day to the day before the build
  update  only for this week's project, on an update day, once the first fact check exists
  build   only for this week's project, on the build day, with the fact check at PASS and an UPDATES.md entry dated that same day
          (the last update of the facts comes before the voice). By default the narrator is the channel's made-up voice and
          nothing waits for a recording. With "voice": {"own_recording": true} it also needs the
          owner's recording in projects/<slug>/recording/: no recording means the build waits, never a made-up voice instead
          A finished build writes projects/<slug>/BUILT.json; after that the gate says no, so a later scheduled start does nothing
  publish only on the check day, with an UPDATES.md entry dated that day (the last look at the news)
A private config/week_plan.local.json (kept out of git) overrides config/week_plan.json key by key.
The queue (research/topics/long_queue.json, kept out of git) hands a topic to a week: the owner's own choice, or a project that
was held over. A week with no entry chooses its own topic. A project named for another week is never taken by this one.
"""
import datetime as dt, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUEUE = ROOT / "research/topics/long_queue.json"
DEFAULT = {"days": {"research": 1, "update": [2], "build": [3], "check": [4]}, "publish": {"day": 4, "hour": 18},
           "post": {"from_day": 1, "to_day": 3}, "voice": {"own_recording": False}}
AUDIO = {".wav", ".m4a", ".mp3", ".aac", ".flac", ".ogg", ".opus", ".aiff", ".aif", ".caf", ".amr", ".3gp", ".mp4", ".mov"}


def cfg():
    try:
        c = json.loads((ROOT / "config/week_plan.json").read_text())
    except Exception:  # noqa: BLE001
        c = {}
    try:
        c.update(json.loads((ROOT / "config/week_plan.local.json").read_text()))
    except Exception:  # noqa: BLE001
        pass
    return {k: c.get(k, v) for k, v in DEFAULT.items()}


def days(c, k):
    v = c["days"].get(k, [])
    return v if isinstance(v, list) else [v]


def recording(project):
    """The owner's own recording files for this project, if any."""
    d = Path(project) / "recording"
    return sorted(f for f in d.iterdir() if f.is_file() and f.suffix.lower() in AUDIO and f.stat().st_size > 0) if d.is_dir() else []


def week_id(d):
    y, w, _ = d.isocalendar(); return f"{y}-W{w:02d}"


def stage(d):
    c = cfg(); wd = d.weekday()
    return "+".join(k for k in ("research", "update", "build", "check") if wd in days(c, k)) or "none"


def queue():
    return json.loads(QUEUE.read_text()) if QUEUE.exists() else []


def save(q):
    QUEUE.parent.mkdir(parents=True, exist_ok=True); QUEUE.write_text(json.dumps(q, indent=1, ensure_ascii=False))


def entry(week):
    return next((e for e in queue() if e.get("week") == week), None)


def project_for(week):
    """This week's project folder, or None. The queue's own project wins; a folder held for another week is never taken."""
    e = entry(week)
    if e and e.get("project"):
        p = ROOT / "projects" / e["project"]; return p if p.is_dir() else None
    held = {x.get("project") for x in queue() if x.get("week") != week and x.get("project")}
    y, w = week.split("-W")
    hits = sorted(p for p in (ROOT / "projects").glob(f"{y}-w{w}-*") if p.is_dir() and p.name not in held) if (ROOT / "projects").is_dir() else []
    return hits[-1] if hits else None


def fact_check(project):
    """'PASS', 'FAIL' or 'none', from the Result line of FACT_CHECK.md."""
    f = Path(project) / "FACT_CHECK.md"
    if not f.exists():
        return "none"
    m = re.search(r"^\W*Result\W+(\w+)", f.read_text(), flags=re.M | re.I)
    return "PASS" if m and m.group(1).upper() == "PASS" else "FAIL"


def updated_on(project, d):
    f = Path(project) / "UPDATES.md"
    return f.exists() and bool(re.search(rf"^##\s*{d.isoformat()}\b", f.read_text(), flags=re.M))


def may(what, project, d):
    """(True or False, why)."""
    project = Path(project).resolve(); week = week_id(d); mine = project_for(week); c = cfg(); wd = d.weekday()
    if mine is None or mine.resolve() != project:
        return False, f"{project.name} is not the project of week {week}" + (f" (that is {mine.name})" if mine else " (the week has no project yet)")
    fc = fact_check(project)
    if what == "post":
        if fc != "PASS":
            return False, f"no post before the script passes its fact check (FACT_CHECK.md: {fc})"
        if not c["post"]["from_day"] <= wd <= c["post"]["to_day"]:
            return False, "a post is made from the research day to the day before the build"
        return True, "the script passed its fact check: the post may be made"
    if what == "update":
        if wd not in days(c, "update"):
            return False, "today is not an update day"
        if fc == "none":
            return False, "there is no script and fact check to update yet: do the research step first"
        return True, "update day: look for new facts, re-check what can change, improve the script"
    if what == "build":
        if wd not in days(c, "build") + days(c, "check"):
            return False, "the video is built on the build day, after the last update of the facts"
        if not updated_on(project, d):
            return False, f"UPDATES.md has no entry dated {d.isoformat()}: do today's last update of the facts before the voice"
        if fc != "PASS":
            return False, f"the fact check must say PASS after the last update (FACT_CHECK.md: {fc})"
        if (project / "BUILT.json").exists():
            return False, "this video is already built and waiting for the owner (BUILT.json): no second build"
        if c["voice"].get("own_recording") and not recording(project):
            return False, "waiting for the owner's recording in recording/: hold voice, timing and render, and never use a made-up voice instead"
        return True, "the facts were updated today and the fact check passed: build"
    if what == "publish":
        if wd not in days(c, "check"):
            return False, "the video goes out on the check day"
        if not updated_on(project, d):
            return False, f"UPDATES.md has no entry dated {d.isoformat()}: look at today's news before it goes out"
        return True, "today's news check is written down: it may go out once the owner has approved this video"
    return False, "unknown step"


if __name__ == "__main__":
    a = sys.argv[1:]
    opt = lambda name, d="": a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else d
    day = dt.date.fromisoformat(opt("--date")) if opt("--date") else dt.date.today()
    if a[:1] == ["today"]:
        w = week_id(day); e = entry(w); p = project_for(w)
        print(f"week: {w}\nday: {day.isoformat()} ({day.strftime('%A')})\nstage: {stage(day)}")
        print("topic: " + (f"{e['topic']} (queued by {e.get('by', 'someone')})" if e else "none queued: choose the hottest topic that fits the channel"))
        if e and e.get("angle"):
            print("angle: " + e["angle"])
        if e and e.get("notes"):
            print("notes: " + e["notes"])
        print("project: " + (f"projects/{p.name} (fact check: {fact_check(p)})" if p else "none yet"))
    elif a[:2] == ["queue", "add"] and opt("--week") and opt("--topic"):
        q = [e for e in queue() if e.get("week") != opt("--week")]
        q.append({"week": opt("--week"), "topic": opt("--topic"), "angle": opt("--angle"), "notes": opt("--notes"), "project": opt("--project"), "by": opt("--by", "owner"), "added": dt.date.today().isoformat()})
        save(sorted(q, key=lambda e: e["week"])); print(f"queued for {opt('--week')}: {opt('--topic')}")
    elif a[:2] == ["queue", "set-project"] and opt("--week") and opt("--project"):
        q = queue(); e = next((x for x in q if x.get("week") == opt("--week")), None)
        if e is None:
            e = {"week": opt("--week"), "topic": "", "by": "run", "added": dt.date.today().isoformat()}; q.append(e)
        e["project"] = opt("--project"); save(sorted(q, key=lambda e: e["week"])); print(f"{opt('--week')}: project {opt('--project')}")
    elif a[:2] == ["queue", "list"]:
        for e in queue():
            print(f"{e['week']}  {e.get('topic', '')}" + (f"  [project {e['project']}]" if e.get("project") else "") + f"  ({e.get('by', '')})")
    elif a[:1] == ["may"] and len(a) > 2 and a[1] in ("post", "update", "build", "publish"):
        if a[2] == "this-week":                       # for a scheduler that does not know the folder's name
            tw = project_for(week_id(day))
            if tw is None:
                print("no: this week has no project yet"); sys.exit(1)
            a[2] = str(tw)
        ok, why = may(a[1], a[2], day); print(("yes: " if ok else "no: ") + why); sys.exit(0 if ok else 1)
    else:
        sys.exit(__doc__)
