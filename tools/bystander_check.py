#!/usr/bin/env python3
"""No identifiable uninvolved person on screen while a sensitive claim is spoken (review of 2026-12-23, fairness rule).

    .venv/bin/python tools/bystander_check.py projects/<slug>

script.json lists, under "photos_with_other_people", every picture that shows an identifiable person other than
the story's subject (written at asset time: look at each people photo once). A scene is SENSITIVE when its narration
or on-screen text has one of the words in config/sensitive_words.txt (spying, relationship, misconduct ...), or when
the scene carries "sensitive": true. A sensitive scene (long video or reel) may not show a listed picture, unless
the scene names that person ("allow_people": ["file stem"]). Exit 1 on a hit. Writes output/BYSTANDER_CHECK.json.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT = ["spy", "spying", "espionage", "recruited", "intelligence", "ministry of state security", "relationship", "relationships",
           "affair", "misconduct", "violation", "violations", "lack of candor", "investigat", "subpoena", "charged", "fraud", "accus",
           "allegation", "alleged", "conflict of interest", "wrongdoing", "harass", "arrest", "indict", "lawsuit", "sued"]


def words():
    f = ROOT / "config/sensitive_words.txt"
    if f.exists():
        return [w.strip().lower() for w in f.read_text().splitlines() if w.strip() and not w.startswith("#")]
    return DEFAULT


def pictures(obj):
    out = []
    if isinstance(obj, dict):
        for v in obj.values():
            out += pictures(v)
    elif isinstance(obj, list):
        for v in obj:
            out += pictures(v)
    elif isinstance(obj, str) and re.search(r"\.(jpe?g|png|webp)$", obj, re.I):
        out.append(Path(obj).stem)
    return out


def texts(obj):
    out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            out += texts(v) if not (isinstance(v, str) and k in ("image", "source", "file")) else []
    elif isinstance(obj, list):
        for v in obj:
            out += texts(v)
    elif isinstance(obj, str):
        out.append(obj)
    return out


def main():
    P = Path(sys.argv[1]); P = P if P.is_absolute() else ROOT / P
    script = json.loads((P / "script.json").read_text())
    listed = {Path(x).stem for x in script.get("photos_with_other_people", [])}
    W = words(); hits = []
    groups = [("long", script["long"]["scenes"])] + [(f"reel{k}", sh.get("scenes", [])) for k, sh in enumerate(script.get("shorts", []), 1)]
    for name, scenes in groups:
        for i, sc in enumerate(scenes):
            said = " ".join([sc.get("narration") or ""] + texts(sc.get("visuals") or [])).lower()
            why = [w for w in W if w in said]
            if not (why or sc.get("sensitive")):
                continue
            allow = set(sc.get("allow_people") or [])
            for pic in pictures(sc.get("visuals") or []):
                if pic in listed and pic not in allow:
                    hits.append({"where": name, "scene": i + 1, "picture": pic, "word": (why or ["marked sensitive"])[0], "says": (sc.get("narration") or "")[:80]})
    rep = {"pass": not hits, "listed_pictures": len(listed), "hits": hits,
           "note": "Scene-level check. It trusts the list: a people photo not looked at and not listed is not caught."}
    (P / "output").mkdir(exist_ok=True); (P / "output/BYSTANDER_CHECK.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False))
    if "photos_with_other_people" not in script:
        print("bystander check: script.json has no \"photos_with_other_people\" list (write one, even if empty)"); return 1
    for h in hits:
        print(f"BYSTANDER {h['where']} scene {h['scene']}: {h['picture']} beside \"{h['word']}\": {h['says']}")
    print("bystander check:", "pass" if not hits else f"{len(hits)} hit(s)")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
