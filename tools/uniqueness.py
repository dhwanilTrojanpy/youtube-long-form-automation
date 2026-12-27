#!/usr/bin/env python3
"""Uniqueness gate: makes sure our topic angle, title and script are our own.

  .venv/bin/python tools/uniqueness.py projects/<slug> [long|short] [--search]

Checks
1. Script vs every competitor transcript we have studied (research/transcripts/): no run of 12+ identical words,
   and under 2% shared 8-word phrases. BLOCK if broken (copying = reused content + copyright risk).
2. Title vs ~all competitor titles in data/kpis.db: BLOCK if near-identical (word overlap >= 80%), WARN at 60%.
3. Angle saturation (--search): searches YouTube for our title; if 3+ of the top 20 results already tell the same
   angle, BLOCK: find a fresher angle (tools/angle_finder.py).
4. Animation: BLOCK if more than 15% of scenes reuse the exact set-up of an earlier video; WARN if no "hero" scene.
Writes output/UNIQUENESS_<fmt>.json. compliance.py calls checks 1-2 automatically.
"""
import json, re, sqlite3, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STOP = set("the a an of to in on and or for is was were be it this that with as at by from how why what who when".split())



def _variant_of(project):
    """A re-edit of the same video ("variant_of": "<slug>" in its script) is not compared with its original.
    Only one of the two may ever be uploaded."""
    try:
        return json.loads((Path(project) / "script.json").read_text()).get("variant_of")
    except Exception:
        return None

def words(t):
    return re.findall(r"[a-z0-9']+", (t or "").lower())


def grams(ws, k):
    return {" ".join(ws[i:i + k]) for i in range(len(ws) - k + 1)}


def tok(title):
    return {w for w in words(title) if w not in STOP and len(w) > 2}


def jacc(a, b):
    return len(a & b) / max(1, len(a | b))


def check(project, fmt="long", search=False):
    project = Path(project).resolve()
    s = json.loads((project / "script.json").read_text())
    part = s.get(fmt, {})
    text = " ".join(sc.get("narration", "") for sc in part.get("scenes", []))
    title = part.get("title") or s.get("title", "")
    W = words(text); g8, g12 = grams(W, 8), grams(W, 12)
    issues, worst = [], (0, None)
    for p in (ROOT / "research" / "transcripts").glob("*.json"):
        rec = json.loads(p.read_text())
        ow = words(" ".join(x[1] for x in rec.get("segments", [])))
        if g12 & grams(ow, 12):
            issues.append({"level": "BLOCK", "rule": "copied script", "msg": f"12+ identical words with '{rec.get('title')}' ({rec.get('channel')}); rewrite in our own words"})
        ov = len(g8 & grams(ow, 8)) / max(1, len(g8))
        if ov > worst[0]:
            worst = (ov, rec.get("title"))
    if worst[0] > 0.02:
        issues.append({"level": "BLOCK", "rule": "copied script", "msg": f"{worst[0]:.1%} of 8-word phrases match '{worst[1]}'"})
    T = tok(title); near = []
    db = ROOT / "data" / "kpis.db"
    if db.exists() and T:
        for (ct,) in sqlite3.connect(db).execute("select title from videos"):
            j = jacc(T, tok(ct))
            if j >= 0.6:
                near.append((round(j, 2), ct))
    for j, ct in sorted(near, reverse=True)[:3]:
        issues.append({"level": "BLOCK" if j >= 0.8 else "WARN", "rule": "copied title", "msg": f"title {j:.0%} like '{ct}'"})
    sat = None
    if search and title:
        sys.path.insert(0, str(ROOT / "tools")); import research
        hits = research.search(title, 20, sp="EgIQAQ%253D%253D")
        same = [h["title"] for h in hits if jacc(T, tok(h["title"])) >= 0.5]
        sat = {"similar_in_top20": len(same), "examples": same[:5]}
        if len(same) >= 3:
            issues.append({"level": "BLOCK", "rule": "angle saturated", "msg": f"{len(same)} of the top 20 videos already tell this angle; find new evidence, a new question or a newer viewpoint"})
    # 4. our own animation must be new for every video: no reused scene set-ups from earlier videos, and one hero scene
    import hashlib
    def sig(sc):
        return hashlib.md5(json.dumps([sc.get("kind"), sc.get("data") or sc.get("visual")], sort_keys=True, default=str).encode()).hexdigest()
    mine = [sig(sc) for sc in part.get("scenes", []) if sc.get("kind")]
    for other in (ROOT / "projects").glob("*/script.json"):
        if other.parent == project or other.parent.name.startswith("_") or other.parent.name == _variant_of(project):
            continue
        theirs = {sig(sc) for sc in json.loads(other.read_text()).get(fmt, {}).get("scenes", []) if sc.get("kind")}
        rep = sum(m in theirs for m in mine)
        if mine and rep / len(mine) > 0.15:
            issues.append({"level": "BLOCK", "rule": "repeated animation", "msg": f"{rep} scenes reuse the exact set-up of {other.parent.name}; design new scenes for this story"})
    # 5. topic variety: a channel never returns to the same topic unless both videos belong to the same planned series
    def topic_words(sj):
        t = " ".join([sj.get("title", ""), sj.get("topic", ""), " ".join(sj.get("tags", [])[:8])])
        return {w for w in tok(t) if len(w) > 3}
    def series_of(sj):
        se = sj.get("series")
        return (se.get("name") if isinstance(se, dict) else se) or None
    mineT, mineS = topic_words(s), series_of(s)
    for other in (ROOT / "projects").glob("*/script.json"):
        if other.parent == project or other.parent.name.startswith("_") or other.parent.name == _variant_of(project):
            continue
        oj = json.loads(other.read_text())
        if oj.get("channel") != s.get("channel"):
            continue
        shared = mineT & topic_words(oj)
        if len(shared) >= 3 and len(shared) / max(1, min(len(mineT), len(topic_words(oj)))) >= 0.4:
            same_series = mineS and mineS == series_of(oj) and (s.get("series") or {}).get("planned", True)
            if not same_series:
                issues.append({"level": "BLOCK", "rule": "repeated topic", "msg": f"same topic as {other.parent.name} ({', '.join(sorted(shared)[:5])}); pick a new topic or make both parts of one named series"})
    if fmt == "long" and part.get("scenes") and not any(sc.get("hero") for sc in part["scenes"]):
        issues.append({"level": "WARN", "rule": "no hero scene", "msg": "mark one scene \"hero\": true: an animation designed only for this story (its own model, map, characters or diagram)"})
    res = {"project": project.name, "format": fmt, "pass": not any(i["level"] == "BLOCK" for i in issues),
           "max_phrase_overlap": round(worst[0], 4), "closest_transcript": worst[1], "angle": sat, "issues": issues}
    (project / "output").mkdir(exist_ok=True)
    (project / "output" / f"UNIQUENESS_{fmt}.json").write_text(json.dumps(res, indent=1))
    return res


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    r = check(a[0], a[1] if len(a) > 1 else "long", "--search" in sys.argv)
    print(json.dumps(r, indent=1)); sys.exit(0 if r["pass"] else 1)
