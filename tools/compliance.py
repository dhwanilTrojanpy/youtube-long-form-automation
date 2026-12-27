#!/usr/bin/env python3
"""Pre-publish compliance gate: keeps videos inside YouTube's monetization and community rules.

Checks (each based on a YouTube rule; see research/policy/ for the live pages):
  inauthentic/repetitive  - script must differ from our previous scripts (word 5-gram overlap < 25%)
                          - structure must vary: the opening line and chapter pattern are not copies
  reused content          - real footage is a supporting layer under original narration: each clip <= 15 s,
                            footage <= 45% of the runtime, every clip credited
  synthetic disclosure    - AI images or a synthetic voice -> containsSyntheticMedia / altered content flag on
  no fake real people     - no AI pictures of named real people (prompts mentioning a name are blocked)
  advertiser-friendly     - counts graphic violence, profanity, shocking words in title/thumbnail/script
  misleading metadata     - main title words must appear in the script; thumbnail text must be backed by it
  sensitive topics        - flags topics that YouTube limits ads on (tragedies, extremism, graphic crime) so the
                            writer handles them in an educational, non-graphic way
  made for kids           - always 'not made for kids' unless the channel is truly for children
  news excerpts           - broadcaster excerpts under 20% of the runtime, 10 s target each, official link in the credit
The full list of YouTube's rules by department is docs/rules/00_YOUTUBE_PLATFORM_RULES.md.
Exit code 1 if any BLOCK issue; WARN issues are reported but do not stop.
"""
import json, re, sys
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROFANITY = re.compile(r"\b(fuck\w*|shit\w*|bitch\w*|cunt|asshole|motherf\w*)\b", re.I)
GRAPHIC = re.compile(r"\b(gore|decapitat\w*|mutilat\w*|dismember\w*|blood-soaked|torture[ds]?|beheading|corpse[s]?|"
                     r"suicide|self-harm|rape[ds]?)\b", re.I)
SHOCK_TITLE = re.compile(r"\b(shocking|disgusting|graphic|you won't believe|gone wrong|18\+|nsfw)\b", re.I)
SENSITIVE = re.compile(r"\b(nazi|hitler|holocaust|genocide|terroris\w*|massacre|school shooting|serial killer|isis|"
                       r"cartel|mass shooting|war crime\w*)\b", re.I)
NAME = re.compile(r"\b([A-Z][a-z]+ [A-Z][a-z]+)\b")
# Platform rules (docs/rules/00_YOUTUBE_PLATFORM_RULES.md, owner 2026-12-23). Projects built before that file keep the
# older, softer level for the checks it added: the owner said not to rework them.
GRANDFATHERED = set()  # project slugs built before the platform rules file, if any
EXCERPT_SHARE = 0.20   # broadcaster news excerpts, share of the running time (P4.2)
EXCERPT_TARGET = 10.0  # seconds each; 15 s stays the hard limit


def _new(project):
    """Level for a check added with the platform rules file: BLOCK, or WARN for a grandfathered project."""
    return "WARN" if Path(project).name in GRANDFATHERED else "BLOCK"



def _variant_of(project):
    """A re-edit of the same video ("variant_of": "<slug>" in its script) is not compared with its original.
    Only one of the two may ever be uploaded."""
    try:
        return json.loads((Path(project) / "script.json").read_text()).get("variant_of")
    except Exception:
        return None

def shingles(text, k=5):
    w = re.findall(r"[a-z']+", text.lower())
    return {" ".join(w[i:i + k]) for i in range(max(0, len(w) - k + 1))}


def _collage_rules(project, s, scenes, vis, add):
    """Your Channel (docs/rules/04_STYLE.md): photos, pages and headlines are not "footage". Moving clips stay a
    supporting layer (each 15 s or less, 45% of the running time or less). No AI-made visual. Every clip, headline, page,
    post and quote carries a source line. The story must have passed /fact-check-story."""
    import longform
    old = [k for v in vis for k in ("prompt", "search", "clip", "explain", "paperworld", "inkdraw", "isocity", "rebuild") if k in v]
    if old:
        add("BLOCK", "longform style", f"visual kinds {sorted(set(old))} are not used on this channel (they search for or generate pictures); use the collage kinds in docs/rules/04_BUILD.md")
    for si, sc in enumerate(scenes):
        for v in sc.get("visuals", []):
            kind, d = longform.kind_of(v)
            if not kind:
                continue
            if v.get("ai") or d.get("ai"):
                add("BLOCK", "no AI visuals", f"scene {si + 1}: a {kind} is marked AI-made; this channel shows none (owner, 2026-12-23)")
            files = [d.get(k) for k in ("file", "image", "portrait", "art")] + [x.get("file") if isinstance(x, dict) else x for x in (d.get("pictures") or []) + (d.get("images") or [])]
            for f in [f for f in files if isinstance(f, str)]:
                c = longform.credit_of(longform.find_file(project, f) or "")
                if c and "ai generated" in str(c.get("license", "")).lower():
                    add("BLOCK", "no AI visuals", f"scene {si + 1}: {f} is an AI-made picture")
                if any(x in f for x in ("video_reference/", "trailer_reference/", "dont_like_videos/", "video_samples/")):
                    add("BLOCK", "reused content", f"scene {si + 1}: {f} comes from a study folder; reference material is never reused")
                if kind in ("clipwindow", "burst", "cutoutcard", "bleed", "behindtext") and longform.find_file(project, f) and not c and not (d.get("source") or d.get("credit")):
                    add("BLOCK", "source line", f"scene {si + 1}: {f} has no credit file beside it and no source in the script")
            items = d.get("items") if kind == "headline" and d.get("items") else [d]
            for it in items if kind in ("clipwindow", "bleed", "headline", "page", "postcard", "quotecard") else []:
                has_src = it.get("source") or it.get("outlet") or it.get("masthead") or (kind == "postcard" and it.get("handle")) \
                    or (kind in ("clipwindow", "bleed") and longform.credit_of(longform.find_file(project, it.get("file") or it.get("image")) or ""))
                if not has_src:
                    add("BLOCK", "source line", f"scene {si + 1}: a {kind} has no source line (outlet or archive, and the date)")
                elif kind in ("clipwindow", "headline", "postcard") and not (it.get("date") or it.get("year")):   # a bleed takes its date from the clip's credit file
                    add("WARN", "source line", f"scene {si + 1}: a {kind} has a source but no date")
            if kind == "quotecard" and not d.get("speaker"):
                add("BLOCK", "source line", f"scene {si + 1}: a quote has no speaker")
            if kind in ("clipwindow", "bleed") and float(v.get("seconds", d.get("seconds", 0)) or 0) > 15:
                add("BLOCK", "reused content", f"scene {si + 1}: a clip is longer than 15 seconds")
    try:  # moving clips as a share of the running time
        prep, tl = longform.estimate_timeline(scenes)
        longform.gather_files(project, prep, log=lambda *a: None)
        shots = longform.plan_shots(longform.prepare_scenes(prep), tl)
        mov = sum(x["end"] - x["start"] for x in shots if x["kind"] in ("clipwindow", "bleed") and str(x["data"].get("_path", x["data"].get("file", ""))).lower().endswith(longform.VIDEO_EXT))
        for x in shots:
            if x["kind"] in ("clipwindow", "bleed") and x["end"] - x["start"] > 15.05 and str(x["data"].get("_path", "")).lower().endswith(longform.VIDEO_EXT):
                add("BLOCK", "reused content", f"a clip stays on screen {x['end'] - x['start']:.0f} s; the limit is 15")
        if tl["duration"] and mov / tl["duration"] > 0.45:
            add("BLOCK", "reused content", f"moving clips are {mov / tl['duration']:.0%} of the running time; keep them at 45% or less")
        # broadcaster news excerpts (P4.2): under 20% of the running time, 10 s or less each, official source recorded
        exs = 0.0
        for x in shots:
            pth = str(x["data"].get("_path", x["data"].get("file", "")))
            if x["kind"] not in ("clipwindow", "bleed") or not pth.lower().endswith(longform.VIDEO_EXT):
                continue
            c = longform.credit_of(x["data"].get("_path") or longform.find_file(project, x["data"].get("file")) or "")
            if not longform.is_news(c):
                continue
            ln = x["end"] - x["start"]
            exs += ln
            if ln > EXCERPT_TARGET + 0.05:
                add("WARN", "news excerpt", f"a news excerpt runs {ln:.0f} s; the owner's limit is 10 s or less (15 s hard limit)")
            if not any(str(c.get(k) or "").startswith("http") for k in ("url", "final_url", "source_url", "page_url")):
                add(_new(project), "news excerpt", f"{Path(pth).name}: no link to the broadcaster's own official channel or site in its credit file")
        if tl["duration"] and exs / tl["duration"] > EXCERPT_SHARE:
            add(_new(project), "news excerpt", f"news excerpts are {exs / tl['duration']:.0%} of the running time; keep them under {EXCERPT_SHARE:.0%}")
    except Exception as e:
        add("WARN", "reused content", f"clip share could not be worked out: {e}")
    fc = Path(project) / "FACT_CHECK.md"
    verdict = ""
    if fc.exists():
        m = re.search(r"\b(?:verdict|result|status)\b[^\n]*?\b(PASS|FAIL|NOT PASS|BLOCK)\b", fc.read_text(), re.I) or re.search(r"^\W*\**(PASS|FAIL|NOT PASS)\b", fc.read_text(), re.I | re.M)
        verdict = m.group(1).upper() if m else ""
    test = Path(project).name.startswith("_")
    if verdict != "PASS":
        add("WARN" if test else "BLOCK", "fact check", ("FACT_CHECK.md is missing" if not fc.exists() else "FACT_CHECK.md does not say PASS") + (" (test project: not blocked)" if test else "; run /fact-check-story first"))


def check(project, fmt="long"):
    project = Path(project).resolve()
    s = json.loads((project / "script.json").read_text())
    part = s.get(fmt, {})
    scenes = part.get("scenes", [])
    text = " ".join(sc.get("narration", "") for sc in scenes)
    title = part.get("title") or s.get("title", "")
    thumb = " ".join(str(v) for v in (part.get("thumbnail") or s.get("thumbnail") or {}).values() if isinstance(v, str))
    issues = []

    def add(level, rule, msg):
        issues.append({"level": level, "rule": rule, "msg": msg})

    # 1. uniqueness against every other project
    me = shingles(text)
    for other in (ROOT / "projects").glob("*/script.json"):
        if other.parent == project or other.parent.name.startswith("_") or other.parent.name == _variant_of(project) \
                or _variant_of(other.parent) == project.name:  # the same exclusion seen from the original's side
            continue
        o = json.loads(other.read_text()).get(fmt, {})
        ot = " ".join(sc.get("narration", "") for sc in o.get("scenes", []))
        ov = len(me & shingles(ot)) / max(1, len(me))
        if ov > 0.25:
            add("BLOCK", "inauthentic/repetitive", f"{ov:.0%} of phrases repeat {other.parent.name}; rewrite in new words")
        first = (scenes[0]["narration"].split(".")[0] if scenes else "").lower()
        ofirst = ((o.get("scenes") or [{}])[0].get("narration", "").split(".")[0]).lower()
        if first and first == ofirst:
            add("BLOCK", "inauthentic/repetitive", f"opening line is identical to {other.parent.name}")
    # 2. footage share and clip length
    vis = [v for sc in scenes for v in sc.get("visuals", [])]
    collage = s.get("channel") == "your-channel" or s.get("style") == "collage"
    if collage:
        _collage_rules(project, s, scenes, vis, add)
    foot = [v for v in vis if "footage" in v]
    if not collage and vis and len(foot) / len(vis) > 0.45:
        add("WARN", "reused content", f"{len(foot)}/{len(vis)} visuals are footage; keep it under 45% so narration and our own graphics carry the video")
    for v in foot:
        if v.get("seconds", 0) > 15:
            add("BLOCK", "reused content", "a footage clip is longer than 15 seconds")
    kinds = {k for v in vis for k in ("footage", "map", "cutout", "clipping", "question", "compare", "search", "prompt",
                                           "explain", "counter", "globe", "glitch", "network", "isocity", "rebuild", "tablet", "timeline3", "inkdraw", "headlines") if k in v}
    if collage:
        import longform as _u
        kinds = {_u.kind_of(v)[0] for v in vis}
    if fmt == "long" and len(kinds) < 3:
        add("WARN", "inauthentic/repetitive", "fewer than 3 kinds of visuals; vary maps, cut-outs, clippings, footage, graphics")
    # 3. AI pictures of real people
    for v in vis:
        p = v.get("prompt", "")
        for nm in NAME.findall(p):
            if nm.split()[0] not in ("The", "A", "An", "In", "Old", "New", "North", "South", "East", "West"):
                person = re.search(r"\b(portrait|face|man|woman|king|queen|emperor|president|minister|he|she|his|her|person)\b", p, re.I)
                add("BLOCK" if person else "WARN", "synthetic media of real people", f"AI prompt names a person ('{nm}'); use a real archive picture instead")
    # 4. disclosure
    def _file_ai(v):  # a hand-picked "file" picture whose credit (<name>.json beside it) says it is AI-made
        try:
            return "ai generated" in json.loads((ROOT / v["file"]).with_suffix(".json").read_text()).get("license", "").lower()
        except Exception:
            return False
    uses_ai = any("prompt" in v or (v.get("file") and _file_ai(v)) for v in vis)
    add("INFO", "synthetic disclosure", "Set 'altered or synthetic content' = yes" if uses_ai else
        "No AI pictures; synthetic voice is allowed without the label, which upload_youtube.py sets conservatively anyway")
    # 5. advertiser-friendly
    for label, src in (("title", title), ("thumbnail", thumb)):
        if PROFANITY.search(src) or GRAPHIC.search(src):
            add("BLOCK", "advertiser-friendly", f"{label} has profanity or graphic words")
        if SHOCK_TITLE.search(src):
            add(_new(project), "advertiser-friendly", f"{label} uses shock bait ('{SHOCK_TITLE.search(src).group(0)}')")
    g = len(GRAPHIC.findall(text)); pr = len(PROFANITY.findall(text))
    if pr:
        add(_new(project), "advertiser-friendly", f"{pr} profanity word(s) in narration; remove (especially in the first 30 seconds)")
    if g > 3:
        add("WARN", "advertiser-friendly", f"{g} graphic words in narration; describe events without graphic detail")
    if SENSITIVE.search(text + " " + title):
        add("WARN", "sensitive topic", "sensitive subject: keep it educational and factual, no glorification, no graphic imagery, "
            "add context; expect limited ads on some videos")
    # 6. misleading metadata
    tw = [w for w in re.findall(r"[A-Za-z]{5,}", title) if w.lower() not in ("their", "there", "which", "about", "would", "could")]
    said = (text + " " + " ".join(json.dumps(sc.get("visuals", [])) for sc in scenes)).lower()  # spoken or shown on screen
    missing = [w for w in tw if w.lower()[:5] not in said]  # first five letters, so "pictures" matches "picture"
    if tw and len(missing) / len(tw) > 0.5:
        add(_new(project), "misleading metadata", f"most title words are not in the story: {missing[:5]}; the title must promise only what the video delivers")
    # 7. uniqueness vs competitors (transcripts we studied + competitor titles)
    try:
        import uniqueness
        issues += uniqueness.check(project, fmt)["issues"]
    except Exception as e:
        add("WARN", "uniqueness", f"uniqueness check could not run: {e}")
    blocks = [i for i in issues if i["level"] == "BLOCK"]
    res = {"project": project.name, "format": fmt, "pass": not blocks, "issues": issues}
    (project / "output").mkdir(exist_ok=True)
    (project / "output" / f"COMPLIANCE_{fmt}.json").write_text(json.dumps(res, indent=1))
    return res


if __name__ == "__main__":
    r = check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "long")
    print(json.dumps(r, indent=1)); sys.exit(0 if r["pass"] else 1)
