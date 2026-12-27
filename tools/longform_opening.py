#!/usr/bin/env python3
"""Opening engines for Your Channel (trailer_reference/TRAILER_BRIEF.md; docs/rules/04_BUILD.md "Opening engines").

A scene in long.scenes[] may be a compact engine spec instead of a hand-written scene:

  {"engine": "A" | "C" | "D" | "E" | "case", ...spec...}

expand() turns it into ordinary opening scenes (section "opening") with the right scene kinds, the gaps after each
sentence, hits only where the spec asks, the title late and "then": "silence". Hand-written opening scenes keep
working: a scene without "engine" is passed through untouched. Two engine scenes in a row join (A for 40 s, then D).

  .venv/bin/python tools/longform_opening.py projects/<slug>            # print the expanded opening and its estimate
  .venv/bin/python tools/longform_opening.py projects/<slug> --write    # write it into script.json (old file kept as script.pre_engine.json)

tools/make_video.py writes the expansion into script.json before anything else reads the script; tools/longform.py and
tools/source_mix.py also expand in memory, so a spec is never narrated as it stands.

A step (a line of the opening) is {"say": "...", plus any of:
   "image": file            one calm real picture under the line (the faceless "presenter line"): kind `statement`
   "text": "..."            the words on screen, if they should differ from "say";  "highlight": ["words"]
   "show": {visual} | [..]  any ordinary visual(s) to show while the line is spoken, instead of the statement
   "answers": [files]       3 to 7 real pictures or clip pieces that answer the line in the gap after it: kind `answerburst`
   "gap": seconds           the voice-free time after the line (default: pictures x seconds_each, kept inside 2 to 5 s)
   "stamp": "WORD"          a one-word stamp over the answers;  "hit": true  a deep hit on this line (meaningful words only)
   "pace", "exaggeration", "cfg_weight", "seconds_each", "source", "window"}
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINES = ("A", "C", "D", "E", "case")
VOICE_KEYS = ("pace", "exaggeration", "cfg_weight", "sentence_gap", "gap_before", "mood")


def _files(x):
    return [x] if isinstance(x, (str, dict)) else list(x or [])


def _first_file(items):
    for it in items or []:
        p = it.get("file") if isinstance(it, dict) else it
        if p and not str(p).lower().endswith((".mp4", ".mov", ".webm", ".m4v", ".mkv", ".ogv")):
            return p
    return None


def _scene(spec, step, narration, visuals, gap_after=None, **extra):
    sc = {"section": "opening", "_engine": spec["engine"], "narration": narration or "", "visuals": visuals}
    for k in VOICE_KEYS:
        if step.get(k) is not None:
            sc[k] = step[k]
        elif spec.get(k) is not None and k != "gap_before":
            sc[k] = spec[k]
    if gap_after is not None:
        sc["gap_after"] = round(float(gap_after), 2)
    sc.update(extra)
    return sc


def _statement(spec, step, text=None, kicker=None):
    """The line as bold text over one calm real picture (or on the dark card when no picture is given)."""
    img = step.get("image") or step.get("over") or _first_file(_files(step.get("answers") or step.get("pictures")))
    st = {"text": text or step.get("text") or step.get("say") or "", "source": step.get("image_source") or step.get("source") or spec.get("source")}
    if img:
        st["image"] = img
    if step.get("highlight"):
        st["highlight"] = step["highlight"]
    if kicker or step.get("kicker"):
        st["kicker"] = kicker or step["kicker"]
    v = {"statement": st}
    cues = [] if not step.get("highlight") else (step.get("cues") or [" ".join(str(h).split()[:2]) for h in step["highlight"]])
    words = st["text"].split()
    if step.get("parts"):
        st["parts"] = list(step["parts"])
    elif len(words) > 9 and "\n" not in st["text"]:
        # a long line arrives in two halves, the second on its own first words, so nothing sits still for 4 s
        mid = len(words) // 2
        cut = next((i + 1 for i in sorted(range(2, len(words) - 2), key=lambda i: abs(i + 1 - mid)) if words[i].endswith((",", ";", ":")) and abs(i + 1 - mid) <= 3), mid)
        st["parts"] = [" ".join(words[:cut]), " ".join(words[cut:])]
    if st.get("parts"):
        cues = cues + [" ".join(p.split()[:2]) for p in st["parts"][1:]]
    if cues:
        v["cues"] = cues
    if step.get("hit"):
        v["hit"] = True
    return v


def _voiced(spec, step, **kw):
    if step.get("show"):
        vs = json.loads(json.dumps(_files(step["show"])))
        if step.get("hit") and vs:
            vs[0]["hit"] = True
        return vs
    return [_statement(spec, step, **kw)]


def _answers(spec, step, lo=2.0, hi=5.0):
    """The gap after a line, filled by an answer burst. Returns (visual or None, gap seconds)."""
    pics = _files(step.get("answers"))
    if not pics:
        return None, step.get("gap")
    each = min(0.9, max(0.4, float(step.get("seconds_each", spec.get("seconds_each", 0.62)))))
    gap = float(step.get("gap") or min(hi, max(lo, len(pics) * each)))
    ab = {"pictures": pics, "seconds_each": round(min(each, gap / len(pics)), 2), "window": step.get("window") or spec.get("window") or "rounded",
          "source": step.get("source") or spec.get("source")}
    for k in ("stamp", "label", "bw"):
        if step.get(k) is not None:
            ab[k] = step[k]
    return {"answerburst": ab, "gap": True, "seconds": round(gap, 2)}, gap


def _step_scene(spec, step, **kw):
    burst, gap = _answers(spec, step)
    vis = _voiced(spec, step, **kw) + ([burst] if burst else [])
    return _scene(spec, step, step.get("say"), vis, gap_after=gap if gap is not None else 0.5)


def _title(spec):
    t = spec.get("title")
    if not t:
        return []
    t = {"title": t} if isinstance(t, str) else dict(t)
    lt = {"title": t.get("title") or t.get("say") or "", "hold": float(t.get("hold", 4.5)), "then": t.get("then", "silence")}
    for k in ("art", "kicker", "thumb"):
        if t.get(k):
            lt[k] = t[k]
    if t.get("assemble") is not None:
        # the title as the signature "pieces come together" moment: {"assemble": {"pieces": [...], "form": "title" | "image" | "grid", "image", "kicker"}}
        a = dict(t["assemble"]) if isinstance(t["assemble"], dict) else {}
        a.update({"title": lt["title"], "hold": max(5.0, lt["hold"]), "then": lt["then"], "is_title": True})
        if lt.get("kicker"):
            a.setdefault("kicker", lt["kicker"])
        return [_scene(spec, t, t.get("say") or "", [{"assemble": a, "hold": True}], pace=t.get("pace", 0.94))]
    return [_scene(spec, t, t.get("say") or "", [{"latetitle": lt, "hold": True}], pace=t.get("pace", 0.94))]


def engine_a(spec):
    """Call and answer: each line, then 2 to 5 s without the voice while real pictures answer it."""
    return [_step_scene(spec, st) for st in spec.get("lines", [])] + _title(spec)


def engine_c(spec):
    """Roll call: a known slogan, then lines that share a frame, each answered by a cast card."""
    out = []
    if spec.get("slogan"):
        s = spec["slogan"] if isinstance(spec["slogan"], dict) else {"say": spec["slogan"]}
        out.append(_step_scene(spec, s))
    for c in spec.get("cast", []):
        hold = min(2.3, max(1.3, float(c.get("hold", 1.8))))
        card = {"pictures": _files(c.get("pictures")), "name": c.get("name"), "role": c.get("role"), "hold": hold,
                "seconds_each": c.get("seconds_each", spec.get("seconds_each", 0.5)), "source": c.get("source") or spec.get("source")}
        if c.get("color"):
            card["color"] = c["color"]
        v = {"castcard": card}
        if c.get("hit"):
            v["hit"] = True
        out.append(_scene(spec, c, c.get("say"), [v], gap_after=c.get("gap", round(hold - 0.3, 2))))
    if spec.get("punchline"):
        p = spec["punchline"] if isinstance(spec["punchline"], dict) else {"say": spec["punchline"]}
        p.setdefault("hit", True)
        out.append(_step_scene(spec, p))
    return out + _title(spec)


def engine_d(spec):
    """The list: single words, each on screen about a second with a hit, each followed by real pictures of that word."""
    out = []
    if spec.get("lead"):
        ld = spec["lead"] if isinstance(spec["lead"], dict) else {"say": spec["lead"]}
        out.append(_step_scene(spec, ld))
    words = spec.get("words", [])
    said = []
    for i, w in enumerate(words):
        w = {"word": w} if isinstance(w, str) else w
        pics = _files(w.get("pictures"))
        each = min(0.8, max(0.3, float(w.get("seconds_each", spec.get("seconds_each", 0.5)))))
        run = len(pics) * each
        lw = {"word": w["word"], "pictures": pics, "seconds_each": each, "word_seconds": float(w.get("word_seconds", 1.0)),
              "said": list(said) if spec.get("column", True) else [], "source": w.get("source") or spec.get("source")}
        if w.get("over") or spec.get("over"):
            lw["over"] = w.get("over") or spec.get("over")
        say = w.get("say", (w["word"].rstrip(".") + ".") if spec.get("say_words", True) else "")
        out.append(_scene(spec, w, say, [{"listword": lw, "hit": True}], gap_after=round(max(0.3, run), 2), pace=w.get("pace", spec.get("pace", 0.92))))
        said.append(w["word"])
    return out + _title(spec)


def engine_e(spec):
    """Chorus, statement, montage: a verdict and real quotes on black; what the video is about; a silent dated montage; the title."""
    out = []
    quotes = spec.get("quotes", [])
    v = spec.get("verdict") or {}
    v = {"say": v} if isinstance(v, str) else v
    word = v.get("word") or spec.get("verdict_word")
    if quotes:
        spoken = [q.get("say") for q in quotes]
        ch = {"quotes": [{k: q[k] for k in ("text", "speaker", "role", "source", "date", "year", "portrait", "highlight") if q.get(k)} for q in quotes]}
        if word:
            ch["verdict"] = word
        if spec.get("as_reported"):
            ch["as_reported"] = True
        if v.get("say") and v.get("image"):
            out.append(_step_scene(spec, v))
            lead = ""
        else:
            lead = v.get("say") or ""
        if all(spoken):  # the narrator reads each credited quote: one chorus that builds on the first words of each
            text = " ".join(([lead] if lead else []) + spoken)
            vis = {"chorus": ch, "cues": [" ".join(str(s).split()[:2]) for s in spoken]}
            out.append(_scene(spec, v, text, [vis], gap_after=spec.get("chorus_gap", 0.8)))
        else:  # read on screen, music up: about 2.4 s a quote without the voice
            each = float(spec.get("quote_seconds", 2.4))
            vis = {"chorus": ch, "gap": True, "seconds": round(each * len(quotes), 2)}
            if lead:
                out.append(_scene(spec, v, lead, _voiced(spec, v) + [vis], gap_after=each * len(quotes)))
            else:
                out.append(_scene(spec, v, "", [vis]))
    if spec.get("statement"):
        s = spec["statement"] if isinstance(spec["statement"], dict) else {"say": spec["statement"]}
        out.append(_step_scene(spec, s))
    mont = spec.get("montage") or []
    if mont:
        each = float(spec.get("montage_seconds_each", 3.2))
        mm = {"items": mont, "seconds_each": each, "source": spec.get("montage_source") or spec.get("source")}
        out.append(_scene(spec, {}, "", [{"mastmontage": mm, "seconds": round(each * len(mont), 2)}]))
    return out + _title(spec)


def engine_case(spec):
    """The case opening (docs/rules/04_STYLE.md part A): the question in the first 3 s, the answer everyone believes,
    "but I think", one sourced contradiction, the question again by about 95 s. A case video has no title card."""
    out = []
    for key, kicker in (("question", None), ("belief", None), ("turn", "I think"), ("contradiction", None)):
        st = spec.get(key)
        for one in (st if isinstance(st, list) else [st] if st else []):
            one = {"say": one} if isinstance(one, str) else one
            out.append(_step_scene(spec, one, kicker=kicker if key == "turn" else None))
    for st in spec.get("lines", []):
        out.append(_step_scene(spec, st))
    ag = spec.get("again")
    if ag:
        ag = {"say": ag} if isinstance(ag, str) else dict(ag)
        ag.setdefault("hit", True)
        sc = _step_scene(spec, ag)
        sc["gap_after"] = max(float(sc.get("gap_after", 0)), float(ag.get("gap", 1.5)))  # the silence a title would give
        out.append(sc)
    return out + _title(spec)


BUILD = {"A": engine_a, "C": engine_c, "D": engine_d, "E": engine_e, "case": engine_case}


def expand(scenes):
    """Scenes with every engine spec replaced by its opening scenes. No engine specs: the same list, untouched."""
    if not any(isinstance(sc, dict) and sc.get("engine") for sc in scenes):
        return scenes
    out = []
    for sc in scenes:
        eng = sc.get("engine")
        if not eng:
            out.append(sc); continue
        if eng not in BUILD:
            raise SystemExit(f"script.json: unknown opening engine {eng!r} (use one of {', '.join(ENGINES)})")
        out += BUILD[eng](sc)
    return out


def needs_expanding(script):
    return any(isinstance(sc, dict) and sc.get("engine") for sc in (script.get("long") or {}).get("scenes", []))


def materialize(project, script=None):
    """Write the expansion into script.json (once), so every tool reads ordinary scenes. The compact specs are kept
    in "opening_spec" and the old file as script.pre_engine.json. Returns the script."""
    project = Path(project)
    script = script or json.loads((project / "script.json").read_text())
    if not needs_expanding(script):
        return script
    (project / "script.pre_engine.json").write_text(json.dumps(script, indent=1))
    script["opening_spec"] = [sc for sc in script["long"]["scenes"] if sc.get("engine")]
    script["long"]["scenes"] = expand(script["long"]["scenes"])
    (project / "script.json").write_text(json.dumps(script, indent=1))
    return script


def summary(scenes):
    import longform
    prep, tl = longform.estimate_timeline(scenes)
    shots = longform.plan_shots(longform.prepare_scenes(prep), tl)
    return longform.opening_report(scenes, tl, shots)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    proj = Path(sys.argv[1]).resolve()
    sc = json.loads((proj / "script.json").read_text())
    if "--write" in sys.argv:
        sc = materialize(proj, sc); scenes = sc["long"]["scenes"]
    else:
        scenes = expand(sc["long"]["scenes"])
    for s in scenes:
        if s.get("section") == "opening":
            kinds = [next((k for k in v if k not in ("gap", "seconds", "cues", "at", "hit", "hold", "cut", "label")), "?") for v in s.get("visuals", [])]
            print(f"  [{s.get('_engine', '-')}] {(s.get('narration') or '(no voice)')[:70]!r}  gap {s.get('gap_after', '-')}  {kinds}")
    print(json.dumps(summary(scenes), indent=1))
