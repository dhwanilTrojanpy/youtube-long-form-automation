#!/usr/bin/env python3
"""Your Channel long-video engine: real-material collage (docs/rules/04_STYLE.md, docs/rules/04_BUILD.md).

make_video.py hands a script.json for channel "your-channel" to build_long() here. It
  1. finds every real file the script names (nothing is searched or generated: no AI pictures on this channel),
  2. narrates from the voice sheet with real silences (tts.narrate_sheet) and checks the voice numbers,
  3. turns each scene's visuals into timed shots whose elements arrive on cue words,
  4. checks the source mix, "never 12 s without real material" and "nothing new for 4 s",
  5. mixes voice, the clips' own sound, music that follows the gaps, and effects on arriving elements,
  6. renders the LongformVideo composition (remotion/src/Longform.tsx).

Script format (long.scenes[]):
  {"narration": "...", "section": "opening" | "body", "chapter": "...", "mood": "tense",
   "pace": 1.0, "exaggeration": 0.6, "cfg_weight": 0.5, "gap_after": 2.5, "sentence_gap": 0.28,
   "visuals": [ {"<kind>": {...}, "at": "cue word", "gap": true, "seconds": 4, "cues": ["word", ...],
                 "label": "File representation", "cut": true, "hold": true} ]}
Kinds: clipwindow burst headline page cutoutcard quotecard postcard wordcard map seatchart barchart nodes
timeline2 datecard chaptercard turncard chapterlist latetitle endcard, the trailer kinds answerburst castcard listword chorus
mastmontage statement flashrun, the hero kinds bignumber evidenceboard, and the signature assemble (the pieces come together;
with "is_title": true it is the title moment instead of latetitle). Story kinds (2026-12-24): bleed (a full-screen clip or
still with small text set into the picture), behindtext (a huge word behind the cut-out subject of a photo), reveal (the
title or closing reveal in one of REVEAL_STYLES; latetitle takes the same "style"), and "style": "inpicture" on bignumber
and statement. docs/rules/04_BUILD.md, "Story kinds" and "Reveal styles".
Look: script.look = {"theme": "<name>", "variant": {...}}; `python tools/longform.py look projects/<slug>` picks one that
differs from the last videos (research/longform_themes_used.md). The channel mark is the same in every video. A scene may instead be an opening engine spec
({"engine": "A" | "C" | "D" | "E" | "case", ...}; tools/longform_opening.py, docs/rules/04_BUILD.md "Opening engines").
Handovers between layouts are chosen per pair of shots (pick_transitions). Second Channel never comes through this file.
"""
import hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))

ROOT = Path(__file__).resolve().parent.parent
RM = ROOT / "remotion"
FPS = 30
REAL = ("clipwindow", "burst", "cutoutcard", "answerburst", "castcard", "mastmontage", "flashrun", "bleed", "behindtext")
DOCS = ("headline", "page", "postcard", "quotecard", "chorus")
MADE = ("map", "seatchart", "barchart", "nodes", "timeline2", "datecard", "chaptercard", "turncard", "endcard", "chapterlist", "latetitle", "wordcard", "bignumber", "markcard", "calendar")
# kinds whose source category depends on what they hold: a statement over a real picture is real material, on the dark
# card it is a made graphic; a list word with pictures is real; an evidence board is real when most items are photos
# or clips, else documents
VARIES = ("statement", "listword", "evidenceboard", "assemble", "reveal")  # assemble, reveal: real when made of real pictures
KINDS = REAL + DOCS + MADE + VARIES
NEEDS_SOURCE = ("clipwindow", "burst", "headline", "page", "postcard", "quotecard", "cutoutcard", "answerburst", "castcard", "mastmontage", "chorus", "evidenceboard", "statement", "listword", "flashrun", "assemble", "bleed", "behindtext", "reveal", "markcard")
PICTURE_RUNS = ("burst", "answerburst", "castcard", "listword", "mastmontage", "flashrun")  # several pictures cut inside one shot
DARK = ("burst", "latetitle", "answerburst", "castcard", "listword", "chorus", "mastmontage", "statement", "wordcard", "flashrun", "turncard", "bleed", "behindtext", "reveal")
CLIP_KINDS = ("clipwindow", "bleed")  # kinds that show one real clip (or still) and may play its own sound
# the title and closing reveals (owner, 2026-12-24: a different one in every video). "assemble" is the pieces-come-together one.
REVEAL_STYLES = ("depth", "press", "redact", "board", "split")
# the frame the title lands on in each style (the same numbers as remotion/src/CollageStory.tsx REVEAL_LAND)
REVEAL_LAND = {"depth": 62, "press": 58, "redact": 64, "board": 70, "split": 50}
PHOTO_TYPES = ("photo", "clip")
VIDEO_EXT = (".mp4", ".mov", ".webm", ".m4v", ".mkv", ".ogv")
TARGETS = {"real": (45, 55), "docs": (10, 15), "made": (25, 35)}
MAX_NO_REAL, MAX_NOTHING_NEW, MAX_CLIP = 12.0, 4.0, 15.0
END_LOGO_S = 2.8  # the marker end logo (remotion/src/LongformBrand.tsx MarkerSting, 84 frames)
# kinds that bring their own length when they play without the voice (seconds), and the range the style asks for
CARD_S = {"chaptercard": (3.0, 2.5, 3.5), "turncard": (1.2, 1.0, 1.6), "endcard": (10.0, 8.0, 15.0), "assemble": (5.0, 4.0, 6.0), "reveal": (4.0, 3.0, 5.0), "markcard": (3.0, 2.0, 5.0), "calendar": (5.0, 3.0, 9.0)}
IMAGE_EXT = (".jpg", ".jpeg", ".png", ".webp")
# marks: logos and emblems (owner, 2026-12-24: "whenever you show some specific brand, company or institution try to put
# its logo or symbol"). A visual carries "mark" (one, or up to MARK_MAX); the kind "markcard" shows 1 to MARKCARD_MAX large.
MARK_EXT = (".png", ".jpg", ".jpeg")
MARK_PLACES = ("upper-right", "upper-left", "lower-right", "lower-left", "center")
MARK_MAX, MARKCARD_MAX = 3, 4
# backdrop: a related real picture or clip inside a made card (owner, 2026-12-24: "put related images at the back").
# The made kinds it is designed for; such a shot counts half as real material, half as a made graphic.
BACKDROP_KINDS = ("quotecard", "timeline2", "chapterlist", "barchart", "seatchart", "wordcard", "datecard", "statement", "bignumber", "markcard", "calendar")
MONTH_NAMES = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
# the end card's two slots in the "row" layout as fractions of the frame (remotion/src/CollageCards.tsx EndCard: the
# watch-next frame at 96,250 768x432 and the round subscribe slot, centre 1380,420, radius 150), for YouTube's end-screen editor
END_SCREEN = {"video_element": {"x": round(96 / 1920, 4), "y": round(250 / 1080, 4), "w": round(768 / 1920, 4), "h": round(432 / 1080, 4)},
              "subscribe_element": {"x": round(1230 / 1920, 4), "y": round(270 / 1080, 4), "w": round(300 / 1920, 4), "h": round(300 / 1080, 4)}}

# ---------------------------------------------------------------- the look: one theme and one variant bundle per video
THEMES_FILE = RM / "src" / "longformThemes.json"
LOOK_LOG = ROOT / "research" / "longform_themes_used.md"
# Everything but the logo changes from video to video (owner, 2026-12-23). One option per key makes the bundle
# script.look.variant; remotion/src/Collage.tsx (lookOf) reads the same keys.
VARIANTS = {
    "paper": ["fibre", "speckle", "laid", "dots"],                 # the paper's texture (its tone comes with the theme)
    "desk": ["grid", "blotter", "newsprint", "plain"],             # the faint far layer under the items
    "highlight": ["marker", "underline", "box", "tape"],           # how a highlighted phrase is drawn
    "transition": ["longform", "leak", "flash"],                     # the ONE signature handover
    "chapters": ["photo-split-document", "split-document-photo", "document-photo-split", "photo-document-split"],  # the order the card variants rotate in
    "assemble": ["title", "image", "grid"],                        # how the pieces come together
    "captions": ["strip", "chips", "bare"],
    "endcard": ["row", "stack", "center"],
    "reveal": ["depth", "press", "redact", "board", "split", "assemble"],  # the title / closing reveal (never the last video's)
}
LOOK_COLS = ["theme"] + list(VARIANTS)


def themes():
    return json.loads(THEMES_FILE.read_text())


def _lum(h):
    h = h.lstrip("#"); r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def contrast(a, b):
    la, lb = sorted([_lum(a), _lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def theme_contrast():
    """Every theme must stay readable: ink on paper, the highlight's text on the highlight, text on the deep accent,
    both accents on a dark frame, the caption's spoken word on its strip (4.5 to 1 or more), chart colours on paper (3 to 1)."""
    bad = []
    for name, t in themes().items():
        on1 = max(("#ffffff", "#111111"), key=lambda c: contrast(c, t["accent1"]))
        rows = {"ink on paper": (t["ink"], t["bg"], 7), "ink on a card": ("#171412", t["card"], 7), "text on the highlight": (t["hiText"], t["accent2"], 4.5),
                "deep accent on paper": (t["accent1"], t["bg"], 4.5), "text on the deep accent": (on1, t["accent1"], 4.5), "highlight on a dark frame": (t["accent2"], "#0b0b0c", 4.5),
                "accent on a dark frame": (t["accent1Dark"], "#0b0b0c", 4.5), "soft text on paper": (t["soft"], t["bg"], 4.5), "caption word on its strip": (t["caption"]["hi"], "#100e0c", 4.5)}
        rows.update({f"chart colour {i + 1} on paper": (c, t["bg"], 3) for i, c in enumerate(t["chart"])})
        bad += [f"{name}: {k} is {contrast(a, b):.1f} to 1, needs {need}" for k, (a, b, need) in rows.items() if contrast(a, b) < need]
    return bad


def look_of_script(look):
    """The look a script uses, as one row: its theme (by name, or recognised from its highlight colour) and variant options."""
    look = look or {}
    th = look.get("theme")
    if not th and look.get("accent2"):
        th = next((n for n, t in themes().items() if t["accent2"].lower() == str(look["accent2"]).lower()), None)
    v = look.get("variant") or {}
    row = {"theme": th or ("marker-yellow" if not look.get("accent2") else "custom")}
    for k in VARIANTS:
        val = v.get(k)
        if k == "chapters" and isinstance(val, list):
            val = "-".join(val)
        row[k] = val or (look.get(k) if k in ("desk", "transition") else None) or {"paper": "fibre", "desk": "grid", "highlight": "marker", "transition": "longform", "chapters": "photo-split-document",
                                                                                   "assemble": "grid", "captions": "strip", "endcard": "row", "reveal": "assemble"}[k]
    return row


def looks_used():
    """The log of looks, oldest first: [{date, slug, theme, paper, ...}]."""
    rows = []
    if LOOK_LOG.exists():
        for ln in LOOK_LOG.read_text().splitlines():
            c = [x.strip() for x in ln.strip().strip("|").split("|")]
            if ln.startswith("|") and len(c) >= 3 and re.match(r"\d{4}-\d\d-\d\d", c[0]):
                rows.append(dict(zip(["date", "slug"] + LOOK_COLS, c + [""] * 12)))
                rows[-1]["reveal"] = rows[-1].get("reveal") or "assemble"   # rows written before the reveal column: the pieces-come-together one
    return rows


def log_look(slug, look, when=None):
    """Write the look a video was made with into the log (one row per video; a second render of the same video replaces its row)."""
    from datetime import date
    row = look_of_script(look)
    rows = [r for r in looks_used() if r["slug"] != slug] + [{"date": when or date.today().isoformat(), "slug": slug, **row}]
    head = ["# Looks used by Your Channel videos", "",
            "Every video takes its own colour theme and its own variant bundle; two videos in a row never share a theme or the same",
            "combination (docs/rules/04_STYLE.md, \"One look per video\"). The channel mark is the same in all of them. Written by tools/longform.py when a",
            "long video is rendered; `python tools/longform.py look projects/<slug>` picks the next one from this file.", "",
            "Convention: the last column, `reveal`, is the title / closing reveal the video used (depth, press, redact, board, split or",
            "assemble; docs/rules/04_BUILD.md, \"Reveal styles\"). It is never the same as the video before. Rows without it used assemble.", "",
            "| date | video | " + " | ".join(LOOK_COLS) + " |", "|" + "---|" * (2 + len(LOOK_COLS))]
    LOOK_LOG.parent.mkdir(parents=True, exist_ok=True)
    keep = [l for l in (LOOK_LOG.read_text().splitlines() if LOOK_LOG.exists() else []) if l.startswith("Trailer styles used")]   # the trailer-style line is kept across renders
    LOOK_LOG.write_text("\n".join(head + ["| " + " | ".join(str(r.get(k, "")) for k in ["date", "slug"] + LOOK_COLS) + " |" for r in rows] + ([""] + keep if keep else [])) + "\n")
    return row


def pick_theme(slug="", avoid=None):
    """A theme for a new video: never one of the last two used."""
    used = [r["theme"] for r in looks_used() if r["slug"] != slug]
    names = [n for n in themes() if n not in used[-2:] and n not in (avoid or [])] or list(themes())
    # prefer the themes used least so far, then let the slug decide
    least = min(used.count(n) for n in names)
    names = [n for n in names if used.count(n) == least]
    return names[int(hashlib.md5(("theme" + slug).encode()).hexdigest()[:8], 16) % len(names)]


def pick_form(slug=""):
    """The assemble form for a new video: not the last video's."""
    return pick_look(slug)["variant"]["assemble"]


def pick_look(slug=""):
    """The whole look for a new video: {"theme", "variant": {...}}. The theme differs from the last two videos; every
    variant option differs from the last video's (and from the one before where there are enough options)."""
    prev = [r for r in looks_used() if r["slug"] != slug]
    variant = {}
    for k, opts in VARIANTS.items():
        last = [r.get(k) for r in prev[-2:]]
        ok = [o for o in opts if o not in last] or [o for o in opts if o != (last[-1] if last else None)] or opts
        variant[k] = ok[int(hashlib.md5((k + slug).encode()).hexdigest()[:8], 16) % len(ok)]
    variant["chapters"] = variant["chapters"].split("-")
    return {"theme": pick_theme(slug), "variant": variant}


def look_warnings(look, slug=""):
    """Notes for the plan check: the same theme as the video before, or the same whole combination."""
    prev = [r for r in looks_used() if r["slug"] != slug]
    if not prev:
        return []
    row, last, out = look_of_script(look), prev[-1], []
    if row["theme"] == last["theme"]:
        out.append(f"the colour theme \"{row['theme']}\" is the one the video before used ({last['slug']}); two videos in a row never share a theme. Run: python tools/longform.py look projects/{slug or '<slug>'}")
    same = [k for k in VARIANTS if row[k] == last.get(k)]
    if len(same) == len(VARIANTS):
        out.append(f"the look's variant bundle is identical to the video before ({last['slug']}); change look.variant (python tools/longform.py look ...)")
    elif len(same) > len(VARIANTS) // 2:
        out.append(f"the look shares {len(same)} of {len(VARIANTS)} variant choices with the video before ({', '.join(same)})")
    used_ = ((look or {}).get("variant") or {}).get("reveal")   # set by the script, or by look_with_reveal from the plan's own title / closing shot
    earlier_ = [r for r in prev if (r.get("reveal") or "assemble") == used_]
    if used_ and earlier_:
        last = earlier_[-1]
        out.append(f"the title / closing reveal \"{row['reveal']}\" was already used by an earlier video ({last['slug']}); the owner's rule (2026-12-24) is that a reveal style is never used twice: pick another of {', '.join(VARIANTS['reveal'])} (\"style\" on latetitle, \"ending\" on the closing card, or look.variant.reveal)")
    tr_ = ((look or {}).get("variant") or {}).get("trailer")   # the trailer style (docs/rules/02_STORYTELLING.md, "Trailer styles"): never one an earlier video used
    if tr_:
        led_ = (ROOT / "research/longform_themes_used.md").read_text() if (ROOT / "research/longform_themes_used.md").exists() else ""
        for ln_ in led_.splitlines():
            if ln_.startswith("Trailer styles used"):
                for part_ in ln_.split(":", 2)[-1].split(";"):
                    if "=" in part_ and slug and not part_.strip().startswith(slug) and part_.split("=")[1].split(",")[0].strip() == tr_:
                        out.append(f"the trailer style \"{tr_}\" was already used ({part_.strip()}); every video's trailer style is new (docs/rules/02_STORYTELLING.md, \"Trailer styles\")")
    else:
        out.append("no trailer style named: set look.variant.trailer to this video's trailer style (docs/rules/02_STORYTELLING.md, \"Trailer styles\")")
    if (look or {}).get("theme") and look["theme"] not in themes():
        out.append(f"look.theme \"{look['theme']}\" is not a known theme ({', '.join(themes())})")
    return out


def is_title(shot_or_kind, d=None):
    """The title moment of the opening: the late title card, or an assemble marked "is_title"."""
    if isinstance(shot_or_kind, dict):
        shot_or_kind, d = shot_or_kind.get("kind"), shot_or_kind.get("data") or {}
    return shot_or_kind == "latetitle" or (shot_or_kind in ("assemble", "reveal") and bool((d or {}).get("is_title")))


def reveal_style(kind, d):
    """The reveal style a title or closing shot uses, or None: one of REVEAL_STYLES on a `reveal` or a `latetitle`."""
    st = (d or {}).get("style") or (d or {}).get("ending")
    return st if kind in ("reveal", "latetitle") and st in REVEAL_STYLES else None


def reveal_land(style, frames):
    """The frame the title of a reveal lands on (shorter shots are scaled; never later than 62% of the shot)."""
    return int(min(REVEAL_LAND.get(style, 60), max(12, round(frames * 0.62))))


def _normalize(v):
    """Other ways to write a reveal become the one the engine plans (in place, once):
    {"latetitle": {"style": "assemble", ...}}       -> an `assemble` marked is_title (the pieces come together);
    {"assemble": {"ending": "<style>", ...}}        -> a `reveal` in that style (its `line` or `title` is the text);
    {"endcard": {...}} is untouched: the closing card is the shot before it."""
    lt = v.get("latetitle")
    if isinstance(lt, dict) and lt.get("style") == "assemble":
        d = {k: x for k, x in lt.items() if k != "style"}
        d.setdefault("title", d.pop("text", None) or d.get("title"))
        if d.get("sub") and not d.get("kicker"):
            d["kicker"] = d.pop("sub")
        if d.get("images") and not d.get("pieces"):
            d["pieces"] = d.pop("images")
        d["is_title"] = True
        del v["latetitle"]; v["assemble"] = d
    a = v.get("assemble")
    if isinstance(a, dict) and a.get("ending") in REVEAL_STYLES:
        d = {k: x for k, x in a.items() if k not in ("ending", "pieces", "form", "tiles", "line")}
        d["style"] = a["ending"]
        d.setdefault("text", a.get("text") or a.get("line") or a.get("title"))
        if a.get("kicker") and not d.get("sub"):
            d["sub"] = a["kicker"]
        if a.get("pieces") and not d.get("images"):
            d["images"] = a["pieces"]
        del v["assemble"]; v["reveal"] = d
    r = v.get("reveal")
    if isinstance(r, dict) and r.get("ending") and not r.get("style"):
        r["style"] = r["ending"]
    return v


def assemble_times(n, frames):
    """When each of n pieces locks and when the result lands, in frames (the same numbers as CollageAssemble.tsx)."""
    frames = max(30, min(int(frames), 102))  # the pieces take 3.4 s at most; the rest of the shot holds the result
    first, last = round(frames * 0.34), round(frames * 0.7)
    return [int(round(first + (k * (last - first) / (n - 1) if n > 1 else 0))) for k in range(n)], int(round(frames * 0.78))


def reveal_used(shots):
    """The reveal a plan uses: the title's style first, else the closing reveal's; "assemble" when the pieces come together."""
    for s in sorted(shots, key=lambda x: (not is_title(x), x["start"])):
        st = reveal_style(s["kind"], s["data"])
        if st:
            return st
        if s["kind"] == "assemble":
            return "assemble"
    return None


def look_with_reveal(look, shots):
    """The look with the reveal the plan really uses in look.variant.reveal (for the ledger and the repeat check)."""
    used = reveal_used(shots)
    if not used or ((look or {}).get("variant") or {}).get("reveal") == used:
        return look
    return {**(look or {}), "variant": {**((look or {}).get("variant") or {}), "reveal": used}}


def is_collage(script, cfg=None):
    return script.get("channel") == "your-channel" or script.get("style") == "collage" or (cfg or {}).get("edit_style") == "collage"


def kind_of(v):
    if "latetitle" in v or "assemble" in v or "reveal" in v:
        _normalize(v)
    for k in KINDS:
        if k in v:
            return k, (v[k] if isinstance(v[k], dict) else {"text": v[k]})
    return None, {}


def category(kind, v=None):
    if v and (v.get("ai") or (v.get(kind) or {}).get("ai")):
        return "ai"
    d = (v or {}).get(kind) if isinstance((v or {}).get(kind), dict) else {}
    if kind == "statement":
        return "real" if (d.get("image") or d.get("file") or d.get("media")) else "made"
    if kind == "assemble":
        return "real" if (d.get("pieces") or d.get("media") or d.get("image")) else "made"
    if kind == "reveal":
        return "real" if (d.get("image") or d.get("images") or d.get("media")) else "made"
    if kind == "listword":
        return "real" if d.get("pictures") else "made"
    if kind == "evidenceboard":
        items = d.get("items") or []
        photos = sum(1 for it in items if _board_type(it) in PHOTO_TYPES)
        return "real" if items and photos * 2 > len(items) else "docs"
    return "real" if kind in REAL else "docs" if kind in DOCS else "made" if kind in MADE else "other"


def _board_type(it):
    t = it.get("type")
    if t:
        return "photo" if t == "clip" else t
    return "photo" if it.get("file") else "headline" if it.get("headline") else "label"


def _pic_path(x):
    return x.get("file") if isinstance(x, dict) else x


def run_seconds(kind, d):
    """How long a picture-run kind wants when it plays without the voice."""
    n = len(d.get("pictures") or d.get("items") or [])
    if kind in ("burst", "answerburst"):
        return n * min(0.9, max(0.3, float(d.get("seconds_each", 0.6))))
    if kind == "castcard":
        return max(0, n - 1) * min(0.7, max(0.3, float(d.get("seconds_each", 0.5)))) + min(2.3, max(1.3, float(d.get("hold", 1.8))))
    if kind == "listword":
        return float(d.get("word_seconds", 1.0)) + n * min(0.8, max(0.3, float(d.get("seconds_each", 0.5))))
    if kind == "mastmontage":
        return n * float(d.get("seconds_each", 3.2))
    if kind == "flashrun":
        return sum(flash_seconds(d))
    return 0.0


def flash_seconds(d):
    """Seconds of each flash of a flash run: 0.9 to 1.6 s each (1.2 when not given)."""
    return [min(1.6, max(0.9, float((it.get("seconds") if isinstance(it, dict) else None) or d.get("seconds_each", 1.2)))) for it in (d.get("items") or d.get("media") or [])]


def _norm(w):
    return re.sub(r"[^a-z0-9]", "", str(w).lower())


def find_file(project, p):
    if not p:
        return None
    for base in (ROOT, Path(project)):
        q = base / str(p)
        if q.exists():
            return q
    q = Path(str(p))
    return q if q.is_absolute() and q.exists() else None


def credit_of(path):
    try:
        m = Path(str(path)).with_suffix(".json")
        return json.loads(m.read_text()) if m.exists() else None
    except Exception:
        return None


# ---- on-screen credits (docs/rules/04_DESIGN.md 5.4, audit item 1): "Photo: creator / licence", 60 characters at most,
# one line, no URLs, file names or upload notes, never cut inside a word. The full credit goes to the description.
CREDIT_MAX = 60
_URL = re.compile(r"\(?\b(?:https?://|www\.)\S+\)?")
_CJK = re.compile(r"[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]+")
_CREATOR_NAMES = {"總統府": "Office of the President, Taiwan", "首相官邸": "Prime Minister's Office of Japan"}
_JOINERS = ("and", "of", "the", "by", "at", "for", "to", "in", "on", "via", "from", "&", "a", "an", "as", "with", "per",
            "is", "was", "his", "her", "its", "their", "or", "that", "which")
SOURCE_TWO_LINES = 114   # a hand-written source line may take two lines on screen (60 characters each); never cut mid-phrase
_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
# outlet and institution names keep their own capitals: "CNBC Television", never "Cnbc Television"
_ACRONYMS = {"cnbc", "nbc", "bbc", "cnn", "abc", "cbs", "pbs", "msnbc", "dw", "ap", "afp", "upi", "npr", "itv", "cbc", "rte", "nhk",
             "cgtn", "ndtv", "wsj", "ft", "tv", "c-span", "cspan", "sec", "nasa", "fbi", "cia", "doj", "gao", "irs", "ftc", "fcc",
             "usa", "us", "u.s.", "uk", "eu", "un", "nato", "imf", "nvidia", "amd", "ibm", "tsmc", "hbo", "espn", "nfl", "nba", "fifa"}
_KEEP_CASE = {"nvidia": "Nvidia", "c-span": "C-SPAN", "cspan": "C-SPAN", "u.s.": "U.S."}


def nice_date(d):
    """A date from a credit file as it is printed: "20261123", "2026-11-23 10:02" or "23 November 2026" -> "23 Nov 2026".
    Anything that is not a full date ("signed 9 Dec", "Unknown date") gives ""."""
    t = str(d or "").strip()
    m = re.match(r"^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})(?!\d)", t)
    if m and 1 <= int(m.group(2)) <= 12 and 1 <= int(m.group(3)) <= 31:
        return f"{int(m.group(3))} {_MONTHS[int(m.group(2)) - 1]} {m.group(1)}"
    m = re.search(r"\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})\b", t)
    return f"{int(m.group(1))} {m.group(2)} {m.group(3)}" if m else ""


def outlet_name(name, title=False):
    """An outlet's or institution's name with its proper capitals: "cnbc television" / "CNBC TELEVISION" -> "CNBC Television";
    a SHOUTED word that is not a known short name becomes a normal word ("COMMITTEE" -> "Committee")."""
    out = []
    for w in re.sub(r"\s+", " ", str(name or "")).strip().split(" "):
        core = w.strip(",;:()")
        low = core.lower()
        if low in _KEEP_CASE:
            w = w.replace(core, _KEEP_CASE[low])
        elif low in _ACRONYMS:
            w = w.replace(core, core.upper())
        elif core.isalpha() and core.isupper() and len(core) > 3:
            w = w.replace(core, core.lower() if low in _JOINERS else core.capitalize())
        elif core.isalpha() and core.islower() and low not in _JOINERS and (title or not out):
            w = w.replace(core, core.capitalize())
        out.append(w)
    return " ".join(out)


def is_news(c):
    return str((c or {}).get("license") or "").strip().lower().startswith("news excerpt")


def _strip_date(t):
    """A name without the raw date a downloader glued to it: "CNBC Television, 20261123" -> "CNBC Television"."""
    return re.sub(r"[,;]?\s*\b(?:\d{8}|\d{4}-\d{2}-\d{2}|\d{1,2} [A-Z][a-z]{2,8} \d{4})\b\s*$", "", str(t or "")).strip(" ,;")


def clip_outlet(c):
    """The outlet or body a clip comes from, properly cased, without a date, a URL or an aside in brackets."""
    c = c or {}
    src = re.sub(r"\s*\(.*$", "", _URL.sub("", str(c.get("source") or c.get("creator") or ""))).strip()
    return outlet_name(_strip_date(src), title=True)


def clip_tag(c, limit=CREDIT_MAX):
    """THE one tag a clip carries wherever it is shown without its own footer (a run, a flash, a reel):
    "NEWS EXCERPT \u00b7 CNBC Television, 23 Nov 2026" for a TV excerpt, "U.S. Senate Banking Committee, 3 Dec 2026" otherwise."""
    if not c:
        return None
    who, when = clip_outlet(c), nice_date(c.get("date"))
    if not who:
        return None
    pre = "NEWS EXCERPT \u00b7 " if is_news(c) else ""
    full = f"{pre}{who}{', ' + when if when else ''}"
    return full if len(full) <= limit else f"{pre}{fit_words(who, limit - len(pre))}"


def fit_words(text, limit=CREDIT_MAX):
    """The text cut to `limit` characters at a word boundary (never inside a word, no trailing joiner or comma)."""
    text = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(text) <= limit:
        return text
    words, cut_name = text.split(" "), False
    while words and (len(" ".join(words)) > limit or cut_name or words[-1].lower().strip(",;:") in _JOINERS):
        gone = words.pop()   # never half of a name: "Ada" without "Lovelace" goes too
        cut_name = bool(len(words) > 2 and gone[:1].isupper() and words[-1][:1].isupper() and words[-1][-1:] not in ",;:.")
    return " ".join(words).rstrip(" ,;:/-(")


def short_license(lic):
    lic = re.sub(r"\s+", " ", str(lic or "")).strip()
    if not lic:
        return ""
    low = lic.lower()
    if low.startswith("public domain") or low.startswith("pd"):
        return "public domain"
    if low.startswith("cc0"):
        return "CC0"
    if low.startswith("news excerpt"):
        return "news excerpt"
    if low.startswith("public filing"):
        return "public filing"
    m = re.match(r"(CC[ -]BY(?:-[A-Z]{2})*(?: \d\.\d)?)", lic, re.I)
    return m.group(1) if m else fit_words(re.split(r"[;(]", lic)[0], 24)


def short_creator(c):
    """Who made the picture, as a short name: the creator, else the institution. Never the uploader's notes."""
    c = c or {}
    who = _strip_date(str(c.get("credit_line") or c.get("creator") or "").strip())   # never a raw "20261123" on screen
    who = _CREATOR_NAMES.get(who, who)
    who = _URL.sub("", who)
    who = re.sub(r"^[\w .()~-]+\.(?:jpe?g|png|tiff?|webp|svg)\s*:\s*", "", who, flags=re.I)       # "File.jpg: the real author"
    who = re.split(r"\s+derivative work\b|;|\bused courtesy of\b|\s+[-\u2013\u2014]\s*$", who)[0]
    who = re.sub(r"^(?:photographer|photo(?:graph)?s?(?: by)?|official white house photo by|youtube\s*[\u2014\u2013:-])\s*:?\s*", "", who, flags=re.I)
    who = re.sub(r"\S*~commonswiki|\bat (?:English|[A-Z][a-z]+) Wikipedia\b|\bfrom [A-Z][\w ]+, (?:USA|UK|[A-Z][a-z]+)$", "", who)
    latin = _CJK.sub(" ", who)
    who = latin if re.search(r"[A-Za-z]{3}", latin) else who   # a name in another script stays only when it is all there is
    who = re.sub(r"\s+", " ", who).strip(" ,;:-\u2013\u2014/")
    if re.search(r"\b[A-Z]{4,}\b", who):   # SHOUTED institution names read as a mistake on screen; real short names (CNBC) keep their capitals
        who = outlet_name(" ".join(w.lower() if w.isupper() and w.lower() in _JOINERS else w for w in who.split(" ")))
    words = who.split(" ")
    if len(words) > 1 and len(set(w.lower() for w in words)) < len(words):   # "Name Name": a doubled user name
        words = list(dict.fromkeys(words))
        who = " ".join(words)
    if not who or who.lower() in ("unknown", "own work", "anonymous"):
        src = str(c.get("site") or c.get("source") or "")
        src = re.sub(r"\s*\(.*$", "", _URL.sub("", src)).strip()
        who = src
    return who


def short_credit(c, limit=CREDIT_MAX, prefix="Photo"):
    """A credit file (the .json beside a picture) as the one on-screen line: `Photo: creator / licence`."""
    if not c:
        return None
    who, lic = short_creator(c), short_license(c.get("license"))
    if not who:
        return None
    tail = f" / {lic}" if lic else ""
    room = limit - len(prefix) - 2 - len(tail)
    if len(who) > room:
        who = fit_words(re.split(r",| / ", who)[0], room) or fit_words(who, room)
    return f"{prefix}: {who}{tail}"


def clip_source(c, limit=CREDIT_MAX):
    """A clip's footer line from its credit file: the outlet or body, properly cased, nothing else (the date and the
    NEWS EXCERPT label are added beside it: stage_media sets "date" and "excerpt")."""
    if not c:
        return None
    return fit_words(clip_outlet(c), limit) or None


def clean_source(text, limit=CREDIT_MAX):
    """A source or credit line written by hand in a script, made safe for the screen: no URLs, file names, upload
    notes or doubled prefixes; `Photos: A, B (CC BY 4.0)` becomes `Photos: A, B / CC BY 4.0`; 60 characters at most,
    for a photo credit; any other source may take two lines on screen (the engine wraps it), and past that it is
    shortened at a clause boundary, never in the middle of a phrase ("..., 23 Nov 2026, as")."""
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    if not t:
        return t
    t = re.sub(r"\b(20\d{2})(0[1-9]|1[0-2])([0-3]\d)\b", lambda m: nice_date(m.group(0)) or m.group(0), t)   # a raw 20261123
    t = _URL.sub("", t)
    t = re.sub(r"Wikimedia Commons\s*\((?:[^()]|\([^()]*\))*\)?,?\s*", "", t)
    t = re.sub(r"\(?\bFile:[^),]*\)?", "", t)
    t = re.sub(r"\(\s*Own work\s*\)|\bView/save archived versions on\b.*$", "", t, flags=re.I)
    t = re.sub(r"^(?:Source\s*:\s*)+", "", t, flags=re.I)
    t = re.sub(r"^(Photos?)\s*:\s*(?:Photos?\s*:\s*)+", r"\1: ", t, flags=re.I)
    latin = _CJK.sub(" ", t)
    t = latin if re.search(r"[A-Za-z]{3}", latin) else t
    t = re.sub(r"\s+", " ", t).strip(" ,;:-\u2013\u2014")
    m = re.match(r"^(Photos?: .+?)\s*\(((?:CC|PD|Public domain|public domain)[^)]*)\)$", t)
    if m:
        lic = ", ".join(dict.fromkeys(short_license(x) for x in m.group(2).split(",")))
        t = f"{m.group(1).strip(' ,')} / {lic}"
    m = re.match(r"^(Photos?): (.+?) / (.+)$", t)
    if m and len(t) > limit:
        pre, who, lic = m.groups()
        names = [x.strip() for x in re.split(r",| and others", who) if x.strip()]
        for keep in range(len(names), 0, -1):
            cand = f"{pre}: {', '.join(names[:keep])}{' and others' if keep < len(names) or 'and others' in who else ''} / {lic}"
            if len(cand) <= limit:
                return cand
        cand = f"{pre}: {names[0]} and others" if len(names) > 1 else f"{pre}: {names[0]}"
        return cand if len(cand) <= limit else fit_words(cand, limit)
    if re.match(r"^Photos?: ", t):
        return fit_words(t, limit)
    room = max(limit, SOURCE_TWO_LINES)   # two lines of 60 on screen
    if len(t) > room:
        # shorten by sense: end at the last clause boundary that fits (a quotation or aside goes first), so the line
        # never stops in the middle of a phrase; only a line with no boundary at all is cut by words
        best = -1
        for sep in (': "', ": \u201c", " (", "; ", ": ", " \u00b7 ", ", "):
            i = t.rfind(sep, 0, room + 1)
            while i >= 20 and t[:i].rstrip(" ,;:").split(" ")[-1].lower() in _JOINERS:
                i = t.rfind(sep, 0, i)
            best = max(best, i)
        if best >= 20:
            return t[:best].rstrip(" ,;:")
        return fit_words(t, room)
    return t


def run_credit(creds, fallback="", limit=CREDIT_MAX):
    """ONE credit for a whole run of pictures (a burst is too fast to read a credit per picture, rule 5.4.5)."""
    who, lic, clips = [], [], []
    for c in creds:
        if not c:
            continue
        if isinstance(c, dict) and (is_news(c) or c.get("_clip")):   # a clip is never a "Photo": it carries its own tag
            t_ = clip_tag(c, limit)
            if t_ and t_ not in clips:
                clips.append(t_)
            continue
        w = short_creator(c) if isinstance(c, dict) else ""
        if w and w not in who:
            who.append(w)
        li = short_license(c.get("license")) if isinstance(c, dict) else ""
        if li and li not in lic and li != "news excerpt":
            lic.append(li)
    if not who and clips:
        if len(clips) == 1:
            return clips[0]
        pre = "NEWS EXCERPTS \u00b7 " if all(x.startswith("NEWS EXCERPT") for x in clips) else ""
        names = list(dict.fromkeys(re.sub(r"^NEWS EXCERPT \u00b7 ", "", x).split(",")[0] for x in clips))
        for keep in range(len(names), 0, -1):
            line = pre + ", ".join(names[:keep]) + (" and others" if keep < len(names) else "")
            if len(line) <= limit:
                return line
        return clips[0]
    if not who:
        return clean_source(fallback, limit)
    if len(who) == 1:
        return short_credit({"creator": who[0], "license": lic[0] if len(lic) == 1 else ""}, limit) if len(lic) <= 1 \
            else clean_source(f"Photo: {who[0]} / {', '.join(lic)}", limit)
    # whole names only (a name is never cut), and the licence stays on the line before a second name does
    for tail in ([" / " + ", ".join(lic)] if lic else []) + ([" / various licences"] if len(lic) > 1 else []) + [""]:
        for keep in range(min(3, len(who)), 0, -1):
            names = ", ".join(who[:keep]) + (" and others" if keep < len(who) else "")
            if len(f"Photos: {names}{tail}") <= limit:
                return f"Photos: {names}{tail}"
    return fit_words(f"Photos: {who[0]} and others", limit)


# ---- upload sheets (docs/rules/08_DESCRIPTION_AND_METADATA.md): one cleaner for every credit that is printed in a
# description, a pinned comment or a reel's sheet. Nothing is cut inside a word, no "unknown", no "None".
VOICE_LINE = "Narration: the channel's narrator. Some narration is produced with voice synthesis built from the narrator's own recordings."   # rule 8.9, default wording
HOW_MADE_LINE = VOICE_LINE + " Script researched and written for this channel. Pictures, clips and documents are real and credited; nothing shown is AI-generated."
SETTINGS_SYNTHETIC = "Altered or synthetic content: No (real material, unaltered; narrator's own voice model)"
NEWS_GROUP = "News excerpts (not licensed; short, for commentary)"
PAGE_GROUP = "News pages (headline, outlet and date shown for commentary)"
PUBLIC_GROUP = "Public domain and public filings"


def _blank(v):
    return str(v if v is not None else "").strip() in ("", "None", "none", "null", "unknown", "Unknown")


def credit_name(c):
    """Who a credit names in a sheet: the maker, else the outlet or body, whole (never cut), cleaned."""
    c = c or {}
    if is_news(c):
        return clip_outlet(c)
    who = short_creator({k: v for k, v in c.items() if not _blank(v)})
    who = re.sub(r"\s*@\s.*$|\s+from [A-Z][\w ,]+$", "", who).strip(" ,;")   # "Raysonho @ Open Grid Scheduler / ...", "... from Manhattan, US"
    if _blank(who):
        who = str(c.get("site") or "")
        if _blank(who) or re.match(r"https?://", who):
            who = re.sub(r"^https?://|/.*$", "", str(c.get("host") or who))
            who = re.sub(r"^www\.", "", who)
        who = who.split(" | ")[0].strip()
    who = who.split(" | ")[0].strip()
    return "" if _blank(who) else who


def _name_key(n):
    return re.sub(r"[^a-z0-9]+", "", str(n).lower())


def credit_group(c):
    """The licence group a credit is listed under in a description (rule 8.2.9)."""
    lic = "" if _blank((c or {}).get("license")) else str(c["license"])
    low = lic.lower()
    if low.startswith("news excerpt"):
        return NEWS_GROUP
    if not lic:
        return PAGE_GROUP if (c.get("url") or c.get("final_url")) and (c.get("site") or c.get("host")) else ""
    if "public" in low or low.startswith("pd") or low.startswith("cc0"):
        return PUBLIC_GROUP
    return short_license(lic)


def credit_full_line(c):
    """One line of the full credit list (the pinned comment): title, maker, licence, where it is from, link."""
    c = c or {}
    grp = credit_group(c)
    title = "" if _blank(c.get("title")) else re.sub(r"\s+", " ", str(c["title"]).replace("File:", "")).strip()
    title = re.sub(r"\.(?:jpe?g|png|tiff?|webp|svg|pdf|mp4|webm)$", "", title, flags=re.I)
    src = "" if _blank(c.get("source")) else re.sub(r"\s+", " ", _URL.sub("", str(c["source"]))).strip(" ,;()")
    src = re.sub(r"^(Wikimedia Commons)\b.*$", r"\1", src)   # the uploader's note in brackets is not part of the source
    if src.count("(") != src.count(")"):
        src = re.sub(r"\s*\([^)]*$", "", src)
    who = credit_name(c)
    url = next((str(c[k]) for k in ("url", "final_url", "source_url", "page_url") if not _blank(c.get(k))), "")
    when = nice_date(c.get("date"))
    if grp == NEWS_GROUP:
        head = f"{who}{', ' + when if when else ''}" + (f": {fit_words(title, 90)}" if title else "")
        return f"- {head} (news excerpt, not licensed; short, used for commentary)" + (f" {url}" if url else "")
    if grp == PAGE_GROUP:
        return f"- {fit_words(title, 100) or 'Page'}, {who} (headline page, shown for commentary)" + (f" {url}" if url else "")
    lic = "" if _blank(c.get("license")) else re.sub(r"\s+", " ", str(c["license"])).strip()
    head = fit_words(title, 100) or src or who or "Picture"
    by = f" by {who}" if who and _name_key(who) not in _name_key(head) else ""
    via = f", via {fit_words(src, 80)}" if src and _name_key(src) != _name_key(head) and _name_key(src) != _name_key(who) else ""
    return f"- {head}{by}" + (f" ({lic})" if lic else "") + via + (f" {url}" if url else "")


def credits_full(credits):
    out = []
    for c in credits or []:
        if not isinstance(c, dict) or not any(not _blank(c.get(k)) for k in ("title", "creator", "source", "site", "license")):
            continue   # an empty note beside a file is not a credit
        line = credit_full_line(c)
        if line not in out:
            out.append(line)
    return out


def credits_compact(credits, per_group=14):
    """The compact credits of a description (rule 8.2.9): one line per licence group, whole names, every maker listed
    ONCE (under the licence most of that maker's items carry; the full list keeps each item's own licence)."""
    count, shown = {}, {}
    for c in credits or []:
        if not isinstance(c, dict):
            continue
        grp, who = credit_group(c), credit_name(c)
        if not grp or not who:
            continue
        for part in ([who] if grp in (NEWS_GROUP, PAGE_GROUP) else [x.strip() for x in re.split(r"\s*;\s*", who) if x.strip()]):
            k = _name_key(part)
            if not k:
                continue
            shown.setdefault(k, part)
            count.setdefault(k, {})
            count[k][grp] = count[k].get(grp, 0) + 1
    groups = {}
    for k, per in count.items():
        grp = max(per.items(), key=lambda kv: kv[1])[0]
        groups.setdefault(grp, []).append(shown[k])
    def order(g):
        return (2 if g == PUBLIC_GROUP else 3 if g == NEWS_GROUP else 4 if g == PAGE_GROUP else 1, g)
    return [f"- {g}: " + "; ".join(groups[g][:per_group]) + (" and others" if len(groups[g]) > per_group else "") for g in sorted(groups, key=order)]


def music_credit_lines(script):
    """One line per library track in the exact form of rule 6.8.7, from the track's own credit file; without library
    tracks: "Music and effects: made by this channel."."""
    lines, groups, own_ = [], {}, False
    op_ = str((script.get("music") or {}).get("opening_file") or "")
    lib_op = "music/library/" in op_   # a library track carries the opening: it is credited like the others, never as ours
    for c in ([{"file": op_, "title": (script.get("music") or {}).get("opening_title")}] if lib_op else []) + list((script.get("music") or {}).get("chapters") or []):
        if not (isinstance(c, dict) and c.get("file")):
            continue
        f = Path(c["file"]) if Path(c["file"]).is_absolute() else ROOT / c["file"]
        if c.get("own") or "/assets/music/theme_" in str(f):   # the video's own theme (tools/theme_music.py): made here, never credited to a library artist
            own_ = True
            continue
        m = credit_of(f) or {}
        title = c.get("title") or m.get("title") or f.stem
        artist = m.get("artist") or c.get("artist") or "Kevin MacLeod"
        link = m.get("source_page_url") or "https://incompetech.com"
        lic = m.get("licence") or m.get("license") or "CC BY 4.0"
        lic_url = m.get("licence_url") or m.get("license_url") or "https://creativecommons.org/licenses/by/4.0/"
        line = f'Music: "{title}" by {artist} ({link}). Licensed under {lic} ({lic_url}). Edited.'
        if line not in lines:
            lines.append(line)
            groups.setdefault((artist, lic, lic_url), []).append(title)
    if len(lines) > 3 and len(groups) == 1:   # many tracks, one maker and licence: one line keeps the description under 5,000 characters
        (artist, lic, lic_url), titles = next(iter(groups.items()))
        site = "https://incompetech.com" if "MacLeod" in artist else ""
        names = ", ".join(f'"{t}"' for t in dict.fromkeys(titles))
        lines = [f'Music: {names} by {artist}' + (f' ({site})' if site else '') + f'. Licensed under {lic} ({lic_url}). Edited.']
    if lib_op and not own_:
        return lines + ["Effects: made by this channel."]
    if own_ or (script.get("music") or {}).get("opening_file"):
        return (lines + ["Theme music and effects: made by this channel for this video."]) if lines else ["Music and effects: made by this channel."]
    return (lines + ["Opening cue and effects: made by this channel."]) if lines else ["Music and effects: made by this channel."]


_TAG_STOP = {"the", "a", "an", "of", "and", "in", "on", "to", "for", "with", "without", "how", "why", "what", "who", "was", "is", "his", "her", "its", "at", "by", "from", "after", "before", "lasted", "days", "day", "years", "story", "real", "behind"}


def sheet_tags(script, part=None, title=""):
    """The TAGS of an upload sheet (rule 8.5): 5 to 10, 300 characters in all, never in the description. From
    part["tags"] or script["tags"] / script["keywords"] when given (misspellings first, rule 8.5.2); else built from
    the names in the title, the chapter names and the hashtags, so the field is never empty."""
    part = part or {}
    given = part.get("tags") or script.get("tags") or part.get("keywords") or script.get("keywords") or []
    if isinstance(given, str):
        given = [x.strip() for x in given.split(",")]
    tags = [re.sub(r"\s+", " ", str(t)).strip().lstrip("#") for t in given if str(t).strip()]
    if len(tags) < 5:
        text = title or script.get("title") or ""
        runs, run = [], []                                   # runs of capitalised words that are not small words: "Ada Lovelace", "Acme"
        for w in re.findall(r"[\w&'.-]+", text):
            if w[:1].isupper() and w.lower() not in _TAG_STOP and not w.isdigit():
                run.append(w)
            else:
                if run:
                    runs.append(" ".join(run))
                run = []
        if run:
            runs.append(" ".join(run))
        runs.sort(key=lambda r: -len(r.split()))
        cand = (runs + [text]) if text else []
        scenes = ((script.get("long") or {}).get("scenes") or [])
        cand += [str(sc["chapter"]) for sc in scenes if isinstance(sc, dict) and sc.get("chapter")]
        cand += [str(h).lstrip("#") for h in (part.get("hashtags") or script.get("hashtags") or [])]
        for t in cand:
            t = re.sub(r"\s+", " ", re.sub(r"[^\w &'.-]", " ", t)).strip()
            if t and len(t) <= 60 and t.lower() not in [x.lower() for x in tags]:
                tags.append(t)
    out, total = [], 0
    for t in tags:
        if len(out) >= 10 or total + len(t) + (2 if out else 0) > 300:
            break
        if t.lower() not in [x.lower() for x in out]:
            out.append(t); total += len(t) + (2 if len(out) > 1 else 0)
    return out


def sheet_hashtags(given, tags=(), limit=3):
    """Up to three hashtags, the channel's own last (rules 8.6 and 9.5.7); never #Shorts (not needed, rule file 09)."""
    out = []
    for h in list(given or []) + [str(t).replace(" ", "") for t in tags]:
        h = re.sub(r"[^\w]", "", str(h).lstrip("#"))
        if h and h.lower() not in ("shorts", "short", "yourchannel") and h.lower() not in [x.lower() for x in out]:
            out.append(h)
    return ["#" + h for h in out[:limit - 1]] + ["#YourChannel"]


def phone_crop(path):
    """A 16:9 clip that is really a phone-shaped video inside a blurred copy of itself: the sharp middle part as
    [x, y, w, h] fractions, else None. Used so the real picture is shown as large as the frame allows (rule 7.1.2).
    It asks for two hard upright edges at the same distance from the middle, in every sampled frame, with almost no
    detail outside them."""
    try:
        import tempfile
        n = 640
        with tempfile.TemporaryDirectory() as td:
            E = D = None
            for k, t in enumerate((0.6, 1.6, 2.6)):
                fp = Path(td) / f"f{k}.png"
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(path), "-frames:v", "1", "-vf", f"scale={n}:360,format=gray", str(fp)], capture_output=True)
                if not fp.exists():
                    continue
                a = np.asarray(Image.open(fp).convert("L"), dtype=np.float32)
                e = (np.abs(a[:, 2:] - a[:, :-2]) > 12).mean(axis=0)   # share of rows with a hard edge at this column
                d = np.abs(np.diff(a, axis=1)).mean(axis=0)            # fine detail per column
                E = e if E is None else np.minimum(E, e); D = d if D is None else np.maximum(D, d)
            if E is None:
                return None
            lo = int(np.argmax(E[int(.2 * n):int(.45 * n)])) + int(.2 * n); hi = int(np.argmax(E[int(.55 * n):int(.8 * n)])) + int(.55 * n)
            mid = float(np.median(D[int(.42 * n):int(.58 * n)])); side = float(np.median(np.concatenate([D[:max(1, lo - 6)], D[min(n - 2, hi + 8):]])))
            w = (hi - lo) / n
            if min(E[lo], E[hi]) < 0.35 or max(E[lo], E[hi]) < 0.6 or mid < 2 or side > mid * 0.12 or abs((lo + hi) / n - 1) > 0.04 or not (0.22 <= w <= 0.5):
                return None
            return [round((lo + 2) / n, 4), 0, round((hi - lo - 1) / n, 4), 1]
    except Exception:
        return None


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", str(path)],
                       capture_output=True, text=True)
    try:
        j = json.loads(r.stdout)
        return float(j["format"]["duration"]), any(s.get("codec_type") == "audio" for s in j.get("streams", []))
    except Exception:
        return 0.0, False


def n_elements(kind, d):
    """How many elements a component builds one at a time (same counting as the React side)."""
    if kind == "headline":
        return len(d["items"]) if d.get("items") else len(d.get("highlight") or d.get("boxes") or [])
    return {"page": len(d.get("highlights") or []), "cutoutcard": 1 + len(d.get("lines") or []), "quotecard": len(d.get("highlight") or []),
            "postcard": len(d.get("highlight") or []), "map": len(d.get("regions") or d.get("highlight") or []) + len(d.get("labels") or d.get("pins") or []) + (1 if d.get("journey") else 0),
            "seatchart": len(d.get("parties") or []), "barchart": len(d.get("bars") or []), "nodes": len(d.get("nodes") or []),
            "timeline2": len(d.get("events") or []) + (1 if d.get("duration_highlight") else 0), "chapterlist": len(d.get("items") or []),
            "chorus": len(d.get("quotes") or []), "statement": len(d.get("highlight") or []) + max(0, len(d.get("parts") or []) - 1), "bignumber": 2 if d.get("compare") else 1,
            "evidenceboard": len(d.get("items") or []), "calendar": len(d.get("marks") or []), "bleed": 1 if (d.get("text") or d.get("quote")) else 0, "behindtext": 1}.get(kind, 0)


# ---------------------------------------------------------------- type behind the subject (behindtext, the depth reveal)
def behind_layout(text, side="center", y=None, lo=300, hi=520, subject=None):
    """Where the huge word or number of a `behindtext` sits on the 1920 x 1080 frame: {"size", "x", "y", "w", "h"} of its
    box (the letters' own height, about 0.8 of the type size). The React side (CollageStory.tsx) draws it in this box,
    so the legibility check below and the picture agree. The condensed display face is about half as wide as it is tall."""
    t = str(text or "").strip()
    n = max(1, len(t))
    size = hi if n <= 2 else hi - 60 if n <= 4 else hi - 120 if n <= 6 else hi - 180 if n <= 8 else lo
    size = max(lo, min(size, int(1760 / (0.5 * n))))
    w = min(1760, int(round(0.5 * n * size + 0.02 * size * n)))
    h = int(round(size * 0.8))
    x = 96 if side == "left" else 1824 - w if side == "right" else (1920 - w) // 2
    if subject and side in ("left", "right"):   # tucked behind the subject: about a quarter of the word passes behind its edge
        x = subject[0] - int(0.74 * w) if side == "left" else subject[1] - int(0.26 * w)
    cy = float(y) * 1080 if y is not None else 410
    return {"size": int(size), "x": int(max(40, min(1880 - w, x))), "y": int(round(max(60, min(840 - h, cy - h / 2)))), "w": int(w), "h": h}


def _focus_xy(focus, w, h):
    """A focus as fractions, the same default as Collage.tsx focusCss (a portrait is held at its upper quarter)."""
    if isinstance(focus, (list, tuple)) and len(focus) == 2:
        return float(focus[0]), float(focus[1])
    m = re.findall(r"([\d.]+)%", str(focus or ""))
    if len(m) == 2:
        return float(m[0]) / 100, float(m[1]) / 100
    return (0.5, 0.22) if h > w * 1.1 else (0.5, 0.30)


def _layer_in_frame(layer_png, focus=None, zoom=1.06):
    """The cut-out's alpha laid over the 1920 x 1080 frame the way the component lays the photo (cover fit around the
    focus, mid-way through the push), as an image; None when the layer cannot be read."""
    try:
        a = Image.open(layer_png).getchannel("A")
    except Exception:
        return None
    w, h = a.size
    k = max(1920 / w, 1080 / h)
    sw, sh = int(round(w * k)), int(round(h * k))
    fx, fy = _focus_xy(focus, w, h)
    frame = Image.new("L", (1920, 1080), 0)
    frame.paste(a.resize((sw, sh)), (int(round((1920 - sw) * fx)), int(round((1080 - sh) * fy))))
    if zoom and zoom != 1:   # the push: the frame scaled about its centre
        zw, zh = int(1920 / zoom), int(1080 / zoom)
        frame = frame.crop(((1920 - zw) // 2, (1080 - zh) // 2, (1920 + zw) // 2, (1080 + zh) // 2)).resize((1920, 1080))
    return frame


def subject_span(layer_png, y0, y1, focus=None):
    """The left and right edge (frame x) of the cut-out subject inside the band y0 to y1, or None."""
    frame = _layer_in_frame(layer_png, focus)
    if frame is None:
        return None
    cols = (np.asarray(frame.crop((0, max(0, int(y0)), 1920, min(1080, int(y1)))), dtype=np.float32) / 255.0).mean(axis=0) > 0.3
    xs = np.flatnonzero(cols)
    return (int(xs[0]), int(xs[-1])) if len(xs) else None


def behind_visible(layer_png, box, focus=None, zoom=1.06, detail=False):
    """The share of the text's box that the cut-out subject does NOT cover (1.0 = all of it is in the clear). With
    `detail` also the widest stretch of the box, as a share of its width, that is hidden from top to bottom: a word whose
    middle letters are all behind a face cannot be read even when half of its box shows."""
    frame = _layer_in_frame(layer_png, focus, zoom)
    if frame is None:
        return (None, None) if detail else None
    x0, y0 = max(0, box["x"]), max(0, box["y"])
    part = np.asarray(frame.crop((x0, y0, min(1920, x0 + box["w"]), min(1080, y0 + box["h"]))), dtype=np.float32) / 255.0
    if not part.size:
        return (None, None) if detail else None
    vis = round(float(1 - part.mean()), 3)
    if not detail:
        return vis
    hid, run, best = part.mean(axis=0) > 0.6, 0, 0
    for h_ in hid:
        run = run + 1 if h_ else 0
        best = max(best, run)
    return vis, round(best / max(1, len(hid)), 3)


def subject_layer(photo, cut=None, log=print):
    """The cut-out subject of a photo as a layer of the photo's own shape (tools/cutout.py layer; cached beside the photo
    as <name>_layer.png). `cut` = a cut-out the script names. None when it cannot be made."""
    try:
        import cutout as cut_tool
        cached = Path(photo).with_name(Path(photo).stem + "_layer.png")
        if cached.exists():
            return cached
        guess = cut or Path(photo).with_name(Path(photo).stem + "_cut.png")
        return cut_tool.layer(photo, cut=guess if guess and Path(guess).exists() else None)
    except Exception as e:
        log(f"long: the subject of {Path(photo).name} could not be cut out ({e}); the text will sit in front of the picture")
        return None


# ---------------------------------------------------------------- 1. files
def backdrop_of(v, d=None):
    """The backdrop of one visual as a dict (a bare string is the file), from the visual's top level or the kind's own fields."""
    b = v.get("backdrop") if isinstance(v, dict) else None
    if b is None and isinstance(d, dict):
        b = d.get("backdrop")
    if isinstance(b, str) and b:
        b = {"file": b}
    return b if isinstance(b, dict) and (b.get("file") or b.get("image") or b.get("img") or b.get("video")) else None


def month_grid(ym):
    """One calendar month for the `calendar` kind: {"ym", "name", "year", "first" (weekday of day 1, 0 = Monday), "days"}.
    Worked out with datetime; check_plan checks it against the calendar module."""
    import datetime
    y, m = (int(x) for x in str(ym).split("-")[:2])
    nxt = datetime.date(y + (m == 12), m % 12 + 1, 1)
    return {"ym": f"{y:04d}-{m:02d}", "name": MONTH_NAMES[m - 1], "year": y, "first": datetime.date(y, m, 1).weekday(), "days": (nxt - datetime.date(y, m, 1)).days}


def calendar_problems(d):
    """What is wrong with a calendar's dates (a wrong weekday must never ship)."""
    import calendar as _cal, datetime
    out = []
    if _cal.weekday(2026, 11, 1) != 6 or _cal.weekday(2026, 12, 1) != 1:
        out.append("the calendar module does not give Sunday for 2026-11-01 and Tuesday for 2026-12-01")
    months = [g.get("ym") for g in d.get("grids") or []]
    if not 1 <= len(months) <= 2:
        out.append(f"it shows {len(months)} months (give \"month\": \"YYYY-MM\" or \"months\": one or two)")
    for g in d.get("grids") or []:
        try:
            y, m = (int(x) for x in g["ym"].split("-"))
            first, days = _cal.monthrange(y, m)
            if (g.get("first"), g.get("days")) != (first, days):
                out.append(f"the grid of {g['ym']} starts on weekday {g.get('first')} with {g.get('days')} days; the calendar says {first} and {days}")
        except Exception as e:
            out.append(f"month {g.get('ym')!r} is not YYYY-MM ({e})")
    dates = [str(m_.get("date")) for m_ in d.get("marks") or [] if isinstance(m_, dict)] + [str(x) for x in (d.get("range") or [])]
    for ds in dates:
        try:
            datetime.date.fromisoformat(ds)
        except Exception:
            out.append(f"date {ds!r} is not a real YYYY-MM-DD date"); continue
        if ds[:7] not in months:
            out.append(f"date {ds} is not in the months shown ({', '.join(str(x) for x in months)})")
    rg = d.get("range")
    if rg and (len(rg) != 2 or str(rg[0]) > str(rg[1])):
        out.append("\"range\" must be [first day, last day]")
    return out


def mark_list(v, d=None):
    """The marks of one visual as a list of dicts: the visual's top-level "mark" (one object, a list, or a bare file
    path), else "mark" inside the kind's own fields. No mark: an empty list."""
    m = v.get("mark") if isinstance(v, dict) else None
    if m is None and isinstance(d, dict):
        m = d.get("mark")
    out = []
    for x in (m if isinstance(m, list) else [m] if m else []):
        if isinstance(x, str):
            x = {"file": x}
        if isinstance(x, dict):
            out.append(x)
    return out


def mark_chip(path):
    """"dark" when a logo with a transparent ground is mostly light artwork (it would vanish on the white plate of its
    chip), else "light". Measured as the mean luminance of the pixels that are not transparent."""
    try:
        im = Image.open(path)
        if im.mode not in ("RGBA", "LA") and "transparency" not in im.info:
            return "light"   # an opaque picture brings its own ground
        a = np.asarray(im.convert("RGBA"), np.float32)
        m = a[..., 3] > 40
        if m.mean() > 0.985 or not m.any():
            return "light"
        lum = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2])[m].mean() / 255.0
        return "dark" if lum > 0.72 else "light"
    except Exception:
        return "light"


def _gather_marks(project, marks, where, problems):
    """Find each mark's file (a missing one is a problem, as for a photo) and choose its chip."""
    for m in marks:
        f = find_file(project, m.get("file") or m.get("image"))
        if not f:
            problems.append(f"{where}: mark file missing: {m.get('file') or m.get('image')}")
            continue
        if f.suffix.lower() not in MARK_EXT:
            problems.append(f"{where}: mark file {f.name} must be a PNG or JPG (convert the logo, do not redraw it)")
            continue
        m["_path"] = str(f)
        if m.get("chip") not in ("dark", "light"):
            m["chip"] = mark_chip(f)


def _stage_marks(marks, stage, size_of):
    """Staged copies of the logo files for the renderer (`src`, `w`, `h`); a PNG is copied byte for byte."""
    out = []
    for m in marks or []:
        if not isinstance(m, dict):
            continue
        p = m.pop("_path", None) or m.get("file") or m.get("image")
        st = stage(p) if p else None
        if not st:
            continue
        m["src"] = st
        if size_of(st):
            m["w"], m["h"] = size_of(st)
        if m.get("chip") not in ("dark", "light"):
            m["chip"] = mark_chip(RM / "public" / st)
        out.append(m)
    return out


def gather_files(project, scenes, log=print):
    """Every file the script names must exist: nothing is searched for or generated here. Clips named by
    "footage" are fetched from licence-clean sources (tools/footage.py) and logged in sources.md.
    Returns a list of problems (empty when all is there) and fills in clip lengths."""
    problems = []
    for si, sc in enumerate(scenes):
        for v in sc.get("visuals", []):
            kind, d = kind_of(v)
            if not kind:
                problems.append(f"scene {si + 1}: unknown visual {list(v)[:2]} (collage kinds only on this channel)")
                continue
            if mark_list(v, d):     # a logo or emblem on this shot: kept on the visual as a list
                v["mark"] = mark_list(v, d)
                _gather_marks(project, v["mark"], f"scene {si + 1}: {kind}", problems)
            bd_ = backdrop_of(v, d)
            if bd_:   # a related picture or clip behind a made card: found like any picture
                v["backdrop"] = bd_
                bf = find_file(project, bd_.get("file") or bd_.get("image"))
                if not bf:
                    problems.append(f"scene {si + 1}: {kind} backdrop file missing: {bd_.get('file') or bd_.get('image')}")
                elif bf.suffix.lower() not in IMAGE_EXT + VIDEO_EXT:
                    problems.append(f"scene {si + 1}: {kind} backdrop {bf.name} is not a picture or a clip")
                else:
                    bd_["_path"] = str(bf); bd_["_has_credit"] = bool(credit_of(bf))
            if kind == "calendar":
                d["marks"] = sorted([m_ for m_ in (d.get("marks") or []) if isinstance(m_, dict) and m_.get("date")], key=lambda m_: str(m_["date"]))
            if kind == "markcard":
                d["marks"] = [({"file": x} if isinstance(x, str) else x) for x in (d.get("marks") if isinstance(d.get("marks"), list) else [d.get("marks")] if d.get("marks") else [])]
                _gather_marks(project, d["marks"], f"scene {si + 1}: markcard", problems)
                d["_has_credit"] = bool(d["marks"]) and all(credit_of(find_file(project, x.get("file") or x.get("image")) or "") for x in d["marks"])
            if kind == "clipwindow":
                if d.get("footage") and not d.get("file"):
                    try:
                        import footage
                        spec = d["footage"] if isinstance(d["footage"], dict) else {"query": d["footage"]}
                        path, cred = footage.fetch_clip(spec, Path(project) / "assets" / "clips", seconds=min(MAX_CLIP, float(v.get("seconds", d.get("seconds", 8)))), keep_audio=True)
                        if path:
                            d["file"] = str(path); footage.log_source(project, cred)
                            d.setdefault("source", cred.get("source")); d.setdefault("date", cred.get("date"))
                    except Exception as e:
                        problems.append(f"scene {si + 1}: footage could not be fetched ({e})")
                f = find_file(project, d.get("file"))
                if not f:
                    problems.append(f"scene {si + 1}: clipwindow file missing: {d.get('file') or d.get('footage')}")
                    continue
                d["_path"] = str(f)
                if f.suffix.lower() in VIDEO_EXT:
                    dur, has_audio = probe(f)
                    d["_dur"], d["_has_audio"] = dur, has_audio
                    if d.get("own_audio") and not has_audio:
                        problems.append(f"scene {si + 1}: own_audio is set but {f.name} has no sound")
            if kind == "bleed":
                f = find_file(project, d.get("file") or d.get("image"))
                if not f:
                    problems.append(f"scene {si + 1}: bleed file missing: {d.get('file') or d.get('image')}")
                    continue
                d["_path"] = str(f)
                if f.suffix.lower() in VIDEO_EXT:
                    dur, has_audio = probe(f)
                    d["_dur"], d["_has_audio"] = dur, has_audio
                    if d.get("own_audio") and not has_audio:
                        problems.append(f"scene {si + 1}: own_audio is set but {f.name} has no sound")
                elif d.get("own_audio"):
                    problems.append(f"scene {si + 1}: own_audio is set on a still picture ({f.name})")
            if kind == "behindtext" or (reveal_style(kind, d) == "depth" and (d.get("image") or d.get("images"))):
                # the subject layer (made once, cached beside the photo) and how much of the text it leaves in the clear
                img = d.get("image") or _pic_path((d.get("images") or [None])[0])
                f = find_file(project, img)
                if f and f.suffix.lower() in IMAGE_EXT:
                    d["_path"] = str(f)
                    lay = subject_layer(f, find_file(project, d.get("cut")) if d.get("cut") else None, log)
                    if lay:
                        d["_layer"] = str(lay)
                        if kind == "behindtext":
                            fo_ = d.get("focus") if d.get("focus") is not None else (credit_of(f) or {}).get("focus")
                            b0 = behind_layout(d.get("text"), d.get("side", "center"), d.get("text_y"))
                            sp_ = subject_span(lay, b0["y"], b0["y"] + b0["h"], fo_)
                            d["box"] = behind_layout(d.get("text"), d.get("side", "center"), d.get("text_y"), subject=sp_)
                            if d.get("clear") and sp_ and d.get("side") in ("left", "right"):
                                n_ = max(1, len(str(d.get("text") or "")))
                                room_ = (sp_[0] - 70) if d["side"] == "left" else (1850 - sp_[1])
                                w_ = int(room_ * 1.05); size_ = int(w_ / (0.52 * n_))
                                if size_ >= 140:
                                    h_ = int(size_ * 0.8); cy_ = b0["y"] + b0["h"] / 2
                                    d["box"] = {"size": size_, "x": 70 if d["side"] == "left" else sp_[1] - int(0.05 * w_), "y": int(cy_ - h_ / 2), "w": w_, "h": h_}
                            d["_visible"], d["_hidden_run"] = behind_visible(lay, d["box"], fo_, detail=True)
            if kind in ("bleed", "behindtext", "reveal") or reveal_style(kind, d):
                # a credit file beside every picture counts as its source (the on-screen line is built from it)
                pics_ = [x for x in [d.get("file") if kind == "bleed" else None, d.get("image")] + [_pic_path(x) for x in (d.get("images") or [])] if x]
                d["_has_credit"] = bool(pics_) and all(credit_of(find_file(project, x) or "") for x in pics_)
            if kind == "flashrun":
                for it in d.get("items") or []:
                    if isinstance(it, dict) and it.get("clip") and not it.get("file"):
                        it["file"] = it["clip"]
            names = {"behindtext": ["image", "cut"], "reveal": ["image", "images"], "bignumber": ["image"], "turncard": ["image"], "flashrun": ["items"], "assemble": ["pieces", "image"], "burst": ["pictures"], "headline": ["image"], "page": ["image", "images"], "cutoutcard": ["image"], "quotecard": ["portrait"],
                     "postcard": ["image", "avatar"], "chaptercard": ["image"], "latetitle": ["art", "image", "images"], "answerburst": ["pictures"], "castcard": ["pictures"],
                     "listword": ["pictures"], "mastmontage": ["items"], "statement": ["image"], "chorus": ["quotes"], "evidenceboard": ["items"], "endcard": ["next_image"]}.get(kind, [])
            for key in names:
                val = d.get(key)
                for item in (val if isinstance(val, list) else [val] if val else []):
                    p = (item.get("file") or item.get("portrait")) if isinstance(item, dict) else item
                    if isinstance(item, dict) and not p and kind in ("chorus", "evidenceboard"):
                        continue  # a quote without a portrait, a label or a typed note on the board
                    if not find_file(project, p):
                        problems.append(f"scene {si + 1}: {kind}.{key} file missing: {p}")
            for sub in (d.get("items") or []) if kind == "headline" else []:
                if sub.get("image") and not find_file(project, sub["image"]):
                    problems.append(f"scene {si + 1}: headline image missing: {sub['image']}")
            for nd in (d.get("nodes") or []) + (d.get("events") or []):
                if isinstance(nd, dict) and nd.get("img") and not find_file(project, nd["img"]):
                    problems.append(f"scene {si + 1}: {kind} picture missing: {nd['img']}")
    return problems


# ---------------------------------------------------------------- 2. voice
def prepare_scenes(scenes):
    """Scene copies with the silences the pictures need: a clip that speaks gets its own length, the late
    title its hold and the silence after it."""
    out = []
    for sc in scenes:
        s = dict(sc)
        gap_need, tail, minimum = 0.0, 0.0, 0.0
        for v in sc.get("visuals", []):
            kind, d = kind_of(v)
            secs = v.get("seconds", d.get("seconds"))
            if kind in CLIP_KINDS and d.get("own_audio"):
                secs = min(MAX_CLIP, float(secs or min(d.get("_dur") or 6.0, 8.0)))
                v["seconds"] = secs; v["gap"] = True
            if kind in PICTURE_RUNS and not secs and (v.get("gap") or not (sc.get("narration") or "").strip()):
                secs = round(run_seconds(kind, d), 2)
                v["seconds"] = secs
            if kind in CARD_S and not secs and not is_title(kind, d) and (v.get("gap") or not (sc.get("narration") or "").strip()):
                secs = CARD_S[kind][0]  # a card that plays without the voice brings its own length
                v["seconds"] = secs
            if v.get("gap"):
                gap_need += float(secs or 2.0)
            if is_title(kind, d):
                minimum = max(minimum, float(d.get("hold", 5)))
                tail = 1.5 if d.get("then", "silence") == "silence" else 0.6
            elif not (sc.get("narration") or "").strip() and not v.get("gap"):
                minimum += float(secs or 3.0)
        if gap_need:
            s["gap_after"] = max(float(sc.get("gap_after", 0)), gap_need)
        if minimum:
            s["min_seconds"] = max(float(sc.get("min_seconds", 0)), minimum + (gap_need if not (sc.get("narration") or "").strip() else 0))
        if tail:
            s["tail"] = tail
        out.append(s)
    return out


def _export_parts(prep, voice, wav, tl, parts, log=print):
    """One-time: cut a narration made before the parts cache into per-sentence parts, so a later change to one
    line (or a Short that reuses lines) does not speak the whole script again."""
    import tts
    flat = [(si, s) for si, sc in enumerate(prep) for para in (sc.get("narration") or "").split("\n") if para.strip() for s in tts.split_sentences(para)]
    spans = tl.get("spans") or []
    if not flat or len(flat) != len(spans) or len(tl.get("scenes", [])) != len(prep):
        return 0
    keys = [tts.part_keys(s, voice, prep[si].get("exaggeration"), prep[si].get("cfg_weight"), prep[si].get("pace", 1.0), True)[1] for si, s in flat]
    if all((parts / f"p_{k}.json").exists() for k in keys):
        return 0
    audio, sr = sf.read(str(wav), dtype="float32")
    parts.mkdir(parents=True, exist_ok=True)
    used, n = {}, 0
    for (si, sent), (t0, t1), k in zip(flat, spans, keys):
        ws = tl["scenes"][si]["words"]; i0 = used.get(si, 0); nw = len(sent.split()); used[si] = i0 + nw
        words = [{"w": w["w"], "s": round(max(0.0, w["s"] - t0), 3), "e": round(max(0.0, w["e"] - t0), 3)} for w in ws[i0:i0 + nw]]
        if len(words) != nw or (parts / f"p_{k}.json").exists():
            continue
        tts._save_atomic(parts / f"p_{k}.wav", audio[int(round(t0 * sr)):int(round(t1 * sr))])
        (parts / f"p_{k}.json").write_text(json.dumps({"text": sent, "voice": voice, "pace": prep[si].get("pace", 1.0), "exaggeration": prep[si].get("exaggeration"),
                                                       "cfg_weight": prep[si].get("cfg_weight"), "seconds": round(t1 - t0, 3), "words": words, "from": Path(wav).name}))
        n += 1
    if n:
        log(f"long: {n} sentences of the earlier narration saved as parts in {parts.name}/")
    return n


def narrate(scenes, voice, work, log=print):
    """Narration from the voice sheet, sentence by sentence through a parts cache (work/long/voice_parts/, keyed by
    text, pace, exaggeration, cfg_weight, voice and seed). A run that stops half-way continues where it stopped; a
    changed line speaks only that line; a changed gap speaks nothing. Progress: work/long/voice_progress.json."""
    import tts
    prep = prepare_scenes(scenes)
    own = tts.owner_voice()
    if own and voice == own["voice"]:   # the owner's voice copy keeps its own approved finish and speed in every scene
        for s in prep:
            s["pace"] = float(own.get("pace", 1.0)); s["fx"] = own.get("fx"); s["fx_semitones"] = own.get("fx_semitones", 0.0); s["fx_formant"] = own.get("fx_formant", 1.0)
    key = [[s.get(k) for k in ("narration", "pace", "exaggeration", "cfg_weight", "gap_before", "gap_after", "sentence_gap", "min_seconds", "tail")] for s in prep]
    h = hashlib.md5(json.dumps([key, voice]).encode()).hexdigest()[:10]
    wav, tlp = work / f"voice_{h}.wav", work / f"timeline_{h}.json"
    parts = Path(os.environ.get("LONGFORM_VOICE_PARTS") or (work / "voice_parts"))
    if wav.exists() and tlp.exists():
        tl = json.loads(tlp.read_text())
        try:
            _export_parts(prep, voice, wav, tl, parts, log)
        except Exception as e:
            log(f"long: could not save the earlier narration as parts ({e})")
        return wav, tl
    log(f"long: narrating {len(prep)} scenes from the voice sheet with {voice} (finished sentences are kept in {parts.name}/)")
    tmp = work / f"voice_{h}.part.wav"
    tl = tts.narrate_sheet(prep, tmp, voice=voice, parts_dir=parts, log=lambda m: log(f"long: {m}"), progress=work / "voice_progress.json")
    os.replace(tmp, wav)
    tlp.write_text(json.dumps(tl))
    return wav, tl


def narrate_only(project, script, cfg, log=print):
    """The voice step on its own (make_video.py --stage voice): files, narration with resume, voice numbers.
    Renders nothing. The render step afterwards finds the narration finished."""
    import tts
    project = Path(project)
    scenes = json.loads(json.dumps(script["long"]["scenes"]))
    work = project / "work" / "long"; work.mkdir(parents=True, exist_ok=True)
    problems = gather_files(project, scenes, log)
    if problems:
        raise SystemExit("Real material is missing (nothing is searched or AI-generated on this channel):\n  - " + "\n  - ".join(problems))
    wav, timeline = narrate(scenes, cfg["voice"], work, log)
    vrep = tts.voice_report(timeline, opening_end_of(scenes, timeline))
    log(f"long: narration {timeline['duration'] / 60:.2f} min ready ({wav.name}), {vrep['wpm_talking']} wpm while talking")
    for f in vrep["fails"]:
        log(f"long: CHECK FAILED: {f}")
    (work / "voice_ready.json").write_text(json.dumps({"voice": wav.name, "minutes": round(timeline["duration"] / 60, 2), "words": vrep["words"],
                                                        "wpm_talking": vrep["wpm_talking"], "fails": vrep["fails"]}, indent=1))
    return wav, timeline, vrep


# ---------------------------------------------------------------- 3. shots
def _cue_time(words, cue, after, before):
    key = [_norm(x) for x in str(cue).split()]
    for k, w in enumerate(words):
        if w["s"] < after - 0.05 or w["s"] >= before:
            continue
        seq = [_norm(x["w"]) for x in words[k:k + len(key)]]
        if seq == key or (len(key) == 1 and seq and seq[0].startswith(key[0]) and len(key[0]) >= 3):
            return w["s"]
    return None


def plan_shots(scenes, timeline, look=None):
    """One shot per visual. Shots in the voiced part start on their cue word ("at") or share the time evenly;
    "gap" shots play while the voice is silent. Elements inside a shot arrive on "cues" or every 2 to 3 s."""
    shots = []
    for si, (sc, tl) in enumerate(zip(scenes, timeline["scenes"])):
        t0, tv, t1 = tl["start"], tl.get("voice_end", tl["end"]), tl["end"]
        words = tl["words"]
        vis = [v for v in sc.get("visuals", []) if kind_of(v)[0]]
        voiced = [v for v in vis if not v.get("gap")]
        gaps = [v for v in vis if v.get("gap")]
        if not words:  # silent scene: everything in order
            voiced, gaps, tv = [], vis, t0
        v_end = tv + min(0.25, max(0.0, t1 - tv)) if gaps else t1
        st = [None] * len(voiced)
        if voiced:
            st[0] = t0
        last = t0
        for i, v in enumerate(voiced):
            if i and v.get("at"):
                st[i] = _cue_time(words, v["at"], last + 0.4, tv)
            if st[i] is not None:
                last = st[i]
        i = 0
        while i < len(voiced):  # fill the ones without a cue evenly between their neighbours
            if st[i] is None:
                j = i
                while j < len(voiced) and st[j] is None:
                    j += 1
                a, b = st[i - 1], (st[j] if j < len(voiced) else v_end)
                for k in range(i, j):
                    st[k] = a + (b - a) * (k - i + 1) / (j - i + 1)
                i = j
            else:
                i += 1
        spans = [(v, st[i], st[i + 1] if i + 1 < len(voiced) else v_end) for i, v in enumerate(voiced)]
        g0 = v_end if voiced else t0
        gtot = sum(float(v.get("seconds") or 0) for v in gaps)
        free = max(0.0, (t1 - g0) - gtot - (sc.get("_tail") or 0))
        nfree = sum(1 for v in gaps if not v.get("seconds")) or 0
        t = g0
        for gi, v in enumerate(gaps):
            L = float(v["seconds"]) if v.get("seconds") else (free / nfree if nfree else 1.0)
            end = t1 if gi == len(gaps) - 1 else min(t1, t + L)
            spans.append((v, t, end)); t = end
        for v, a, b in spans:
            if b - a < 0.2:
                continue
            kind, d = kind_of(v)
            d = json.loads(json.dumps(d))
            L = b - a
            n = n_elements(kind, d)
            cues = v.get("cues") or d.get("cues") or []
            at, prev = [], a
            for k in range(n):
                hit = _cue_time(words, cues[k], prev + (0.25 if k else 0), b) if k < len(cues) and cues[k] else None
                at.append(hit); prev = hit if hit is not None else prev
            # elements without a cue: evenly, first one early, the rest inside the first 70% of the shot
            for k in range(n):
                if at[k] is None:
                    lo = next((at[j] for j in range(k - 1, -1, -1) if at[j] is not None), None)
                    hi = next((at[j] for j in range(k + 1, n) if at[j] is not None), None)
                    if kind == "chorus" and not any(cues[:n]):
                        at[k] = a + 0.4 + k * (L - 0.4) / max(1, n)  # quotes are read: spread over the whole shot
                    elif lo is None and hi is None:
                        at[k] = a + 0.4 + k * max(0.6, (L * 0.72 - 0.4)) / max(1, n)
                    else:
                        lo_t = lo if lo is not None else a + 0.3
                        hi_t = hi if hi is not None else min(b - 0.6, lo_t + 2.6 * (n - k))
                        run = [j for j in range(k, n) if at[j] is None and (hi is None or j < at.index(hi))]
                        at[k] = lo_t + (hi_t - lo_t) * 1 / (len(run) + 1)
            shot = {"start": round(a, 3), "end": round(b, 3), "kind": kind, "data": d, "scene": si, "cat": category(kind, v),
                    "section": sc.get("section", "body"), "gap": bool(v.get("gap")),
                    "at": [max(0, int(round((x - a) * FPS))) for x in at] if n else None}
            if v.get("label"):
                shot["label"] = v["label"]
            if mark_list(v, d):   # logos on this shot go to the renderer inside the shot's data (CollageShot reads data.mark)
                d["mark"] = json.loads(json.dumps(mark_list(v, d)))
            if backdrop_of(v, d):  # the picture behind a made card, likewise (data.backdrop); the source mix counts it half real
                d["backdrop"] = json.loads(json.dumps(backdrop_of(v, d)))
                d["_backdrop_credit"] = bool(d["backdrop"].pop("_has_credit", False))
                shot["backdrop"] = True
            if kind == "calendar":
                d["marks"] = sorted([m_ for m_ in (d.get("marks") or []) if isinstance(m_, dict) and m_.get("date")], key=lambda m_: str(m_["date"]))
                try:
                    d["grids"] = [month_grid(x) for x in ((d.get("months") if isinstance(d.get("months"), list) and d.get("months") else [d.get("month")] if d.get("month") else []))[:2]]
                except Exception:
                    d["grids"] = []
                if not any((v.get("cues") or d.get("cues") or [])[:n]) and n:   # no cue words: the first ring after 1 s (the days are crossed off first), then 0.5 s apart
                    step_ = min(0.5, max(0.25, (L * 0.8 - 1.0) / max(1, n - 1))) if n > 1 else 0.5
                    shot["at"] = [int(round((min(1.0, L * 0.3) + k * step_) * FPS)) for k in range(n)]
            if kind == "endcard" and d.get("next_link") and d.get("watch_next") is True:
                # the watch-next slot as a clean target for YouTube's end-screen video element: only the "row" layout has the slot
                d["layout"] = "row"
                d["end_screen"] = json.loads(json.dumps(END_SCREEN))
            if v.get("cut") or kind in ("burst", "wordcard", "answerburst", "castcard", "listword", "mastmontage", "flashrun") or (kind == "clipwindow" and shots and shots[-1]["kind"] in ("clipwindow", "burst", "answerburst")) \
                    or (kind == "bleed" and shots and shots[-1]["kind"] in ("clipwindow", "bleed", "burst", "answerburst", "flashrun", "behindtext")) \
                    or (kind == "behindtext" and shots and shots[-1]["kind"] in ("bleed", "behindtext")):
                shot["cut"] = True   # full-frame real pictures follow each other on hard cuts, like footage
            if v.get("hold"):
                shot["hold"] = True
            if v.get("hit"):
                shot["hit"] = True
            if v.get("transition"):
                shot["tr"] = v["transition"]
            if sc.get("_engine"):
                shot["engine"] = sc["_engine"]
            pics = d.get("pictures") or d.get("items") or []
            if kind in ("burst", "answerburst") or (kind == "mastmontage" and pics):
                each = float(d.get("seconds_each", 3.2)) if kind == "mastmontage" else min(0.9, max(0.3, float(d.get("seconds_each", 0.6))))
                if pics and (L / len(pics) < each or kind == "mastmontage"):
                    each = L / len(pics)
                d["times"] = [int(round(k * each * FPS)) for k in range(len(pics))]
            elif kind == "castcard" and pics:  # quick cuts, then the last picture held while the name is wiped in
                hold = min(2.3, max(1.3, float(d.get("hold", 1.8))))
                n1 = len(pics) - 1
                hold = min(hold, L * 0.75) if n1 else L
                lead = max(0.0, L - hold)
                d["times"] = [int(round(k * lead / max(1, n1) * FPS)) for k in range(n1)] + [int(round(lead * FPS))]
                d["name_at"] = d["times"][-1] + 5
            elif kind == "flashrun" and pics:  # each flash keeps its own share of the time
                secs = flash_seconds(d); k_ = L / max(1e-6, sum(secs)); t_ = 0.0; d["times"] = []
                for x in secs:
                    d["times"].append(int(round(t_ * FPS))); t_ += x * k_
            elif kind == "listword":  # the word for about a second, then its pictures
                wsec = min(float(d.get("word_seconds", 1.0)), L * (0.55 if pics else 1.0))
                rest = max(0.0, L - wsec)
                d["word_frames"] = int(round(wsec * FPS))
                d["times"] = [int(round((wsec + k * rest / max(1, len(pics))) * FPS)) for k in range(len(pics))]
            shots.append(shot)
    if shots:
        shots[0]["start"] = 0.0
        shots[-1]["end"] = round(timeline["duration"], 3)
        shots[0]["cut"] = True
    fill_cards(shots, look)
    pick_transitions(shots, scenes)
    return shots


def _shot_picture(s):
    """A real picture (or clip) a shot shows, for a card that has none of its own: (path, start seconds)."""
    d = s["data"]
    if s["kind"] in CLIP_KINDS:
        return (d.get("_path") or d.get("file") or d.get("image")), d.get("start", 0)
    if s["kind"] == "behindtext" and d.get("image"):
        return d["image"], 0
    for key in ("pictures", "items", "pieces"):
        for x in d.get(key) or []:
            p = _pic_path(x)
            if p and s["kind"] in PICTURE_RUNS + ("assemble",):
                return p, (x.get("start", 0) if isinstance(x, dict) else 0)
    if s["kind"] in ("statement", "cutoutcard", "page", "chaptercard", "turncard") and (d.get("image") or d.get("file")):
        return (d.get("image") or d.get("file")), d.get("start", 0)
    return None, 0


def fill_cards(shots, look=None):
    """What the designed cards need from the rest of the plan:
    chaptercard: its number, the count and names of all chapters (the rail), a variant in the video's rotation, and the
                 next shot's picture when it names none;
    turncard:    the next shot's picture when it names none;
    assemble:    pieces from the video's own pictures when it names none, the frame each piece locks on, the form."""
    v = (look or {}).get("variant") or {}
    order = v.get("chapters") or ["photo", "split", "document"]
    order = order.split("-") if isinstance(order, str) else list(order)
    cards = [s for s in shots if s["kind"] == "chaptercard"]
    names = [str(s["data"].get("title") or "") for s in cards]
    for i, s in enumerate(cards):
        d = s["data"]
        d.setdefault("n", i + 1); d["m"] = max(len(cards), int(d.get("m") or 0)); d.setdefault("chapters", names)
        if not d.get("variant"):
            d["variant"] = "document" if d.get("style") == "pill" else order[i % len(order)]
    seen = []
    for i, s in enumerate(shots):
        d = s["data"]
        p0, _ = _shot_picture(s)
        if p0 and str(p0).lower().endswith(IMAGE_EXT) and p0 not in seen and s["kind"] not in ("chaptercard", "turncard", "assemble"):
            seen.append(p0)
            if s["kind"] in ("burst", "answerburst"):
                seen += [q for q in (_pic_path(x) for x in (d.get("pictures") or [])[1:3]) if q and str(q).lower().endswith(IMAGE_EXT) and q not in seen]
        if s["kind"] in ("chaptercard", "turncard") and not d.get("image"):
            for nxt in shots[i + 1:i + 8]:  # the next shot's picture; a still before a clip
                p, st = _shot_picture(nxt)
                if p and nxt["kind"] not in ("chaptercard", "turncard"):
                    d["image"] = p; d["_borrowed"] = True
                    if st:
                        d["start"] = st
                    break
        if s["kind"] in ("reveal", "latetitle"):
            if not d.get("style") and v.get("reveal") in REVEAL_STYLES and (s["kind"] == "reveal" or not (d.get("art") or d.get("thumb"))):
                d["style"] = v["reveal"]   # the video's own reveal (look.variant.reveal)
            if s["kind"] == "reveal" and d.get("style") not in REVEAL_STYLES:
                d["style"] = "press" if d.get("images") else "depth" if d.get("image") else "redact"
            st_ = reveal_style(s["kind"], d)
            if st_:
                L_ = s["end"] - s["start"]
                run_ = min(L_, float(d.get("hold", 5))) if is_title(s) else L_
                d["title_frame"] = reveal_land(st_, int(round(max(1.0, run_) * FPS)))
                if s["kind"] == "reveal":
                    s["cat"] = "real" if (d.get("image") or d.get("images")) else "made"
        if s["kind"] == "assemble":
            d.setdefault("form", v.get("assemble") or "grid")
            if not d.get("pieces") and not (d["form"] == "image" and d.get("image")):
                later = [q for q in (_shot_picture(x)[0] for x in shots[i + 1:]) if q and str(q).lower().endswith(IMAGE_EXT)]
                pool = list(dict.fromkeys(seen + ([] if len(seen) >= 6 else later)))
                step = max(1, len(pool) // 9)
                d["pieces"] = pool[::step][:9]; d["_auto"] = True
            if d["form"] == "image" and not d.get("image") and d.get("pieces"):
                d["image"] = _pic_path(d["pieces"][0])
            L = s["end"] - s["start"]
            run = min(L, float(d.get("hold", 5))) if d.get("is_title") else L
            n = (d.get("tiles") or [4, 3])[0] * (d.get("tiles") or [4, 3])[1] if d["form"] == "image" else len(d.get("pieces") or [])
            d["locks"], d["title_frame"] = assemble_times(n, int(round(max(1.0, run) * FPS)))
            s["cat"] = "real" if (d.get("pieces") or d.get("image")) else "made"
    return shots


def _is_dark(s):
    return s["kind"] in DARK or (s["kind"] == "clipwindow" and s["data"].get("style") in ("rounded", "filmgate")) \
        or (s["kind"] == "chaptercard" and s["data"].get("variant") != "document") or (s["kind"] == "assemble" and s["data"].get("form") != "grid") \
        or (s["kind"] in ("bignumber", "statement") and s["data"].get("style") == "inpicture")


def pick_transitions(shots, scenes):
    """How each layout hands over to the next, chosen per pair of shots (remotion/src/Longform.tsx):
    cut   inside clip runs and bursts (set in plan_shots);
    sig   the video's ONE signature transition (look.transition: longform, leak, flash) at the turns: a chapter or date
          card, the first shot after the title, a hero scene (evidence board);
    pan   the next item of the same thought: the camera travels across the same desk;
    push  a new thought: the camera pushes through the old layout into the new one (also whenever one side is a dark frame).
    A visual may force one with "transition": "pan" | "push" | "sig" | "cut" | "slide"."""
    for i, s in enumerate(shots):
        if i == 0 or s.get("cut"):
            continue
        prev = shots[i - 1]
        # a clip with its own sound is never faded, pushed or slid: cut in, cut out (rules 7.3.2 and 10.9)
        if (s["kind"] in CLIP_KINDS and s["data"].get("own_audio")) or (prev["kind"] in CLIP_KINDS and prev["data"].get("own_audio")):
            s["cut"] = True
            continue
        if s.get("tr"):
            if s["tr"] == "cut":
                s["cut"] = True
            continue
        sc = scenes[s["scene"]] if s.get("scene") is not None and s["scene"] < len(scenes) else {}
        turn = s["kind"] in ("chaptercard", "datecard", "evidenceboard", "endcard") or is_title(prev) or prev["kind"] == "reveal" \
            or (prev.get("scene") != s.get("scene") and (sc.get("chapter") or sc.get("section_break")))
        if turn:
            s["tr"] = "sig"
        elif _is_dark(s) or _is_dark(prev):
            s["tr"] = "push"
        elif prev.get("scene") == s.get("scene"):
            s["tr"] = "pan"
        else:
            s["tr"] = "push"
    return shots


# ---------------------------------------------------------------- 4. checks
def events_of(shots):
    """Times something new appears: a shot starts, an element arrives, a burst picture changes. Playing clips move all the time."""
    ev, moving = [], []
    for s in shots:
        ev.append(s["start"])
        ev += [s["start"] + f / FPS for f in (s.get("at") or [])]
        d = s["data"]
        if s["kind"] in PICTURE_RUNS:
            ev += [s["start"] + f / FPS for f in d.get("times", [])]
            if d.get("name_at") is not None:
                ev.append(s["start"] + d["name_at"] / FPS)
        if s["kind"] in CLIP_KINDS and (d.get("video") or str(d.get("_path", "")).lower().endswith(VIDEO_EXT)):
            moving.append((s["start"], s["end"]))
        if s["kind"] in ("latetitle",):
            moving.append((s["start"], min(s["end"], s["start"] + 1.2)))
        if reveal_style(s["kind"], d):   # a reveal animates up to its landing and a little past it
            moving.append((s["start"], min(s["end"], s["start"] + (d.get("title_frame") or 60) / FPS + 1.0)))
        if s["kind"] == "behindtext":    # the word travels behind the subject for the first seconds
            moving.append((s["start"], min(s["end"], s["start"] + 3.0)))
        if s["kind"] == "bignumber" and d.get("style") == "inpicture":
            moving.append((s["start"], min(s["end"], s["start"] + 1.6)))
        if s["kind"] == "markcard":   # the logos arrive one after another, 0.35 s apart
            ev += [s["start"] + 0.2 + 0.35 * j for j in range(1, len(d.get("marks") or []))]
        for m_ in (d.get("mark") or []) if isinstance(d.get("mark"), list) else []:   # a mark arriving is something new
            if isinstance(m_, dict) and s["start"] + float(m_.get("at", 0.3) or 0) < s["end"]:
                ev.append(s["start"] + float(m_.get("at", 0.3) or 0))
        # the designed cards animate by themselves: the chapter card for about 2.2 s, the end card and the assemble all the way
        if s["kind"] == "chaptercard":
            moving.append((s["start"], min(s["end"], s["start"] + 2.2)))
        if s["kind"] in ("endcard", "turncard"):
            moving.append((s["start"], s["end"]))
        if s["kind"] == "assemble":
            run = min(s["end"] - s["start"], float(d.get("hold", 5))) if d.get("is_title") else s["end"] - s["start"]
            moving.append((s["start"], s["start"] + run * 0.9))
    return sorted(ev), moving


def opening_report(scenes, timeline, shots):
    """The trailer numbers (TRAILER_BRIEF targets): when the title lands, cuts a minute before it, the share of the
    opening in which the narrator is silent, whether an engine built it."""
    op_end = opening_end_of(scenes, timeline)
    if not op_end:
        return None
    engines = sorted({sc["_engine"] for sc in scenes if sc.get("_engine")})
    title = next((s for s in shots if is_title(s)), None)
    until = title["start"] if title else op_end
    talk, last_e = 0.0, None
    for sc, tl in zip(scenes, timeline["scenes"]):
        if sc.get("section") != "opening":
            continue
        for w in tl.get("words") or []:
            if w["s"] >= until:
                break
            talk += (w["e"] - w["s"]) + (min(0.6, max(0.0, w["s"] - last_e)) if last_e is not None and w["s"] - last_e < 0.6 else 0.0)
            last_e = w["e"]
    op = [s for s in shots if s["start"] < until - 0.01]
    cuts = len(op) + sum(max(0, len(s["data"].get("times", [])) - 1) + (1 if s["kind"] == "listword" and s["data"].get("times") else 0) for s in op)
    hits = sum(1 for s in op if s.get("hit") or s["kind"] in ("wordcard", "listword"))
    return {"engines": engines, "opening_end_s": round(op_end, 1), "title_at_s": round(title["start"], 1) if title else None, "title_kind": title["kind"] if title else None,
            "cuts_per_min_before_title": round(cuts / max(1e-6, until / 60), 1), "narrator_silent_share": round(max(0.0, 1 - talk / max(1e-6, until)), 2),
            "hits": hits, "kinds": sorted({s["kind"] for s in op})}


def check_plan(shots, duration, opening_end=0.0, opening=None, look=None, slug=""):
    """Source mix by running time, longest stretch without real material, longest stretch with nothing new."""
    tot = {"real": 0.0, "docs": 0.0, "made": 0.0, "ai": 0.0, "other": 0.0}
    for s in shots:
        if s.get("backdrop") and s.get("cat") == "made":
            # a made card with a real photo or clip behind it: half its time is real material, half a made graphic
            tot["real"] += (s["end"] - s["start"]) / 2; tot["made"] += (s["end"] - s["start"]) / 2
            continue
        tot[s.get("cat", "other")] += s["end"] - s["start"]
    T = max(1e-6, sum(tot.values()))
    share = {k: round(100 * v / T, 1) for k, v in tot.items()}
    # longest stretch without real material (real footage, photos, documents)
    no_real, run_start, worst_at = 0.0, 0.0, 0.0
    for s in shots:
        if s.get("cat") in ("real", "docs") or s.get("backdrop"):   # a backdrop shot shows real material
            if s["start"] - run_start > no_real:
                no_real, worst_at = s["start"] - run_start, run_start
            run_start = s["end"]
    if duration - run_start > no_real:
        no_real, worst_at = duration - run_start, run_start
    # longest stretch with nothing new
    ev, moving = events_of(shots)
    holds = [(s["start"], s["end"]) for s in shots if s.get("hold")]
    pts = sorted(set(ev + [duration]))
    still, still_at, held = 0.0, 0.0, []
    for a, b in zip(pts, pts[1:]):
        L = b - a
        for m0, m1 in moving:  # time inside a playing clip is not still
            L -= max(0.0, min(b, m1) - max(a, m0))
        if any(h0 - 0.05 <= a and b <= h1 + 0.05 for h0, h1 in holds):
            held.append(round(L, 1)); continue
        if L > still:
            still, still_at = L, a
    fails, warns = [], []
    lo, hi = TARGETS["real"]
    if share["ai"] > 0:
        fails.append(f"AI-made visuals are {share['ai']}% of the time; this channel uses none")
    if share["other"] > 0.5:
        fails.append(f"{share['other']}% of the time has no known source kind")
    if share["real"] < lo:
        fails.append(f"real footage and photos are {share['real']}%, need {lo} to {hi}")
    elif share["real"] > hi:
        warns.append(f"real footage and photos are {share['real']}%, above the {lo} to {hi} target (allowed: more real material is the safe side)")
    lo, hi = TARGETS["docs"]
    if share["docs"] < lo:
        fails.append(f"real documents, headlines, pages and quotes are {share['docs']}%, need {lo} to {hi}")
    elif share["docs"] > hi:
        warns.append(f"real documents are {share['docs']}%, above the {lo} to {hi} target")
    lo, hi = TARGETS["made"]
    if share["made"] > hi:
        fails.append(f"made graphics are {share['made']}%, need {lo} to {hi}")
    elif share["made"] < lo:
        warns.append(f"made graphics are {share['made']}%, under the {lo} to {hi} target")
    if no_real > MAX_NO_REAL + 0.05:
        fails.append(f"{no_real:.1f} s without real material from {worst_at:.1f} s (limit {MAX_NO_REAL:.0f})")
    if still > MAX_NOTHING_NEW + 0.05:
        fails.append(f"nothing new on screen for {still:.1f} s from {still_at:.1f} s (limit {MAX_NOTHING_NEW:.0f}); add a cue, an element or a cut, or mark one deliberate \"hold\"")
    for s in shots:  # the designed cards: their length and what they hold
        k, d, L = s["kind"], s["data"], s["end"] - s["start"]
        if k in CARD_S and not is_title(s):
            _, lo_, hi_ = CARD_S[k]
            if not lo_ - 0.3 <= L <= hi_ + 0.8:
                warns.append(f"{k} at {s['start']:.1f} s runs {L:.1f} s; it is designed for {lo_} to {hi_} s (give it its own silent scene with \"seconds\", or move the next cue)")
        if k == "calendar":
            fails += [f"calendar at {s['start']:.1f} s: {x}" for x in calendar_problems(d)]
        if d.get("backdrop") and k not in BACKDROP_KINDS:
            warns.append(f"{k} at {s['start']:.1f} s has a backdrop; it is designed for the made cards ({', '.join(BACKDROP_KINDS)}), look at a frame")
        if d.get("backdrop") and k in ("statement", "bignumber") and (d.get("image") or d.get("media") or d.get("style") == "inpicture"):
            warns.append(f"{k} at {s['start']:.1f} s has its own picture and a backdrop; drop one of them")
        if k == "endcard" and d.get("next_link") and not d.get("end_screen"):
            warns.append("the endcard has \"next_link\" but not \"watch_next\": true; the link frame is part of the watch-next slot")
        marks_ = d.get("mark") if isinstance(d.get("mark"), list) else []
        if len(marks_) > MARK_MAX:
            fails.append(f"{k} at {s['start']:.1f} s carries {len(marks_)} marks; {MARK_MAX} at most on one shot (use a markcard for more)")
        for m_ in marks_ + (list(d.get("marks") or []) if k == "markcard" else []):
            if isinstance(m_, dict) and not str(m_.get("name") or "").strip():
                warns.append(f"{k} at {s['start']:.1f} s: the mark {Path(str(m_.get('file') or m_.get('src') or '?')).name} has no \"name\" (a logo alone does not tell every viewer who it is)")
            if isinstance(m_, dict) and k != "markcard" and m_.get("place") and m_["place"] not in MARK_PLACES:
                warns.append(f"{k} at {s['start']:.1f} s: mark place \"{m_['place']}\" is not known ({', '.join(MARK_PLACES)}); upper-right is used")
        if k == "markcard" and not 1 <= len(d.get("marks") or []) <= MARKCARD_MAX:
            fails.append(f"markcard at {s['start']:.1f} s holds {len(d.get('marks') or [])} marks; it shows 1 to {MARKCARD_MAX}")
        if k == "chaptercard" and not d.get("image"):
            warns.append(f"chaptercard \"{d.get('title')}\" at {s['start']:.1f} s has no picture and none follows it; give it \"image\" (a real photo or document of the chapter)")
        if k == "flashrun":
            n_ = len(d.get("items") or d.get("media") or [])
            if not 5 <= n_ <= 7:
                warns.append(f"flashrun at {s['start']:.1f} s has {n_} flashes; a coming-up run is 5 to 7")
            if any(not (it.get("word") if isinstance(it, dict) else None) for it in (d.get("items") or d.get("media") or [])):
                warns.append(f"flashrun at {s['start']:.1f} s: every flash needs one big \"word\"")
        if k == "assemble":
            n_ = len(d.get("pieces") or d.get("media") or [])
            if d.get("form") != "image" and not 6 <= n_ <= 12:
                warns.append(f"assemble at {s['start']:.1f} s has {n_} pieces; it is built for 6 to 12")
            if d.get("form") == "image" and not (d.get("image") or d.get("image_staged")):
                fails.append(f"assemble at {s['start']:.1f} s: form \"image\" needs the key picture (\"image\")")
        if k == "behindtext":
            vis_ = d.get("_visible")
            if not str(d.get("text") or "").strip():
                fails.append(f"behindtext at {s['start']:.1f} s has no \"text\" (one word or number)")
            elif len(str(d["text"]).strip()) > 11:
                warns.append(f"behindtext at {s['start']:.1f} s: \"{d['text']}\" is {len(str(d['text']).strip())} characters; the word behind a person is 1 to 9 characters (shorten the text)")
            if d.get("image") and not (d.get("_layer") or d.get("cut_staged")):
                warns.append(f"behindtext at {s['start']:.1f} s: no cut-out of the subject could be made from {Path(str(d['image'])).name}; the text will sit in front of the picture. Give \"cut\" (tools/cutout.py) or use a photo with one clear person")
            elif vis_ is not None and vis_ < 0.45:
                other = {"left": "right or center", "right": "left or center"}.get(d.get("side", "center"), "left or right")
                warns.append(f"behindtext at {s['start']:.1f} s: only {vis_ * 100:.0f}% of \"{d.get('text')}\" shows beside the subject (45% is the floor); move \"side\" to {other}, or shorten the text")
            elif (d.get("_hidden_run") or 0) > 0.36:
                other = {"left": "right or center", "right": "left or center"}.get(d.get("side", "center"), "left or right")
                warns.append(f"behindtext at {s['start']:.1f} s: {d['_hidden_run'] * 100:.0f}% of the width of \"{d.get('text')}\" is hidden in one stretch behind the subject, so its middle letters cannot be read; move \"side\" to {other}, or shorten the text")
        if k == "bleed":
            words_ = len(str(d.get("text") or "").split())
            if words_ > 9:
                warns.append(f"bleed at {s['start']:.1f} s: its text has {words_} words; text set into a picture is a few words (9 at most). Use a statement for a sentence")
            if d.get("quote") and not d.get("own_audio"):
                warns.append(f"bleed at {s['start']:.1f} s has a \"quote\" but not \"own_audio\": a quote caption is for a clip that speaks")
        st_ = reveal_style(k, d)
        if st_:
            if not str(d.get("text") or d.get("title") or "").strip() and k == "reveal":
                fails.append(f"reveal at {s['start']:.1f} s has no \"text\"")
            n_img = len(d.get("images") or d.get("media") or []) + (1 if d.get("image") else 0)
            if st_ == "depth" and not n_img:
                warns.append(f"{k} at {s['start']:.1f} s: the depth reveal needs \"image\" (a photo with one clear person)")
            if st_ == "depth" and n_img and not (d.get("_layer") or d.get("cut_staged")):
                warns.append(f"{k} at {s['start']:.1f} s: no cut-out could be made for the depth reveal; the title will not pass behind the subject")
            if st_ == "press" and n_img < 2:
                warns.append(f"{k} at {s['start']:.1f} s: the press reveal stacks 3 to 5 front pages or headline crops (\"images\"); it has {n_img}")
            if st_ == "split" and n_img < 2:
                warns.append(f"{k} at {s['start']:.1f} s: the split reveal needs two pictures in \"images\" (two faces or two photos); it has {n_img}")
            if st_ == "board" and d.get("number") is None:
                warns.append(f"{k} at {s['start']:.1f} s: the board reveal needs \"number\" (the seats that light up; \"total\" is 120 unless given)")
            if not is_title(s) and k == "reveal" and L > 5.8:
                pass   # the general card-length note above already says so
    ends = [s for s in shots if s["kind"] == "endcard"]
    if ends and ends[-1] is not shots[-1]:
        warns.append("the endcard is not the last shot; like / share / subscribe closes the video")
    if look is not None:
        warns += look_warnings(look, slug)
    first_real = bool(shots) and shots[0].get("cat") in ("real", "docs")
    if shots and not first_real:
        fails.append(f"the first picture is a {shots[0]['kind']}, not real material")
    cuts = len(shots) / max(1e-6, duration / 60)
    op = [s for s in shots if s["start"] < opening_end]
    op_cuts = (len(op) + sum(max(0, len(s["data"].get("times", [])) - 1) for s in op)) / max(1e-6, opening_end / 60) if opening_end else None
    if opening:
        op_cuts = opening["cuts_per_min_before_title"]
    if opening_end and op_cuts < 22:
        warns.append(f"opening has {op_cuts:.0f} cuts a minute; the brief asks for 35 or more (22 is the floor)")
    elif opening_end and op_cuts < 35:
        warns.append(f"opening has {op_cuts:.0f} cuts a minute; above the floor of 22, under the target of 35")
    if opening and opening.get("engines"):
        ta = opening.get("title_at_s")
        case_only = opening["engines"] == ["case"]
        if ta is None and not case_only:
            warns.append("the opening uses an engine but has no late title card")
        elif ta is not None and not 65 <= ta <= 110:
            warns.append(f"the title lands at {ta:.0f} s; with an opening engine it should land between 65 and 110 s (65 to 90 preferred)")
        if case_only and not 60 <= opening["opening_end_s"] <= 110:
            warns.append(f"the case opening ends at {opening['opening_end_s']:.0f} s; the question should return by about 95 s")
        if "C" not in opening["engines"] and opening.get("narrator_silent_share") is not None and opening["narrator_silent_share"] < 0.4:
            warns.append(f"the narrator is silent for {opening['narrator_silent_share'] * 100:.0f}% of the opening; the brief asks for 40% or more")
        if not 5 <= opening.get("hits", 0) <= 12 and "A" in opening["engines"]:
            warns.append(f"the opening has {opening.get('hits', 0)} hits; engine A wants 5 to 12, on meaningful words only")
    return {"seconds": round(T, 1), "share": share, "seconds_by_source": {k: round(v, 1) for k, v in tot.items()},
            "longest_without_real_s": round(no_real, 1), "longest_without_real_at": round(worst_at, 1),
            "longest_nothing_new_s": round(still, 1), "longest_nothing_new_at": round(still_at, 1), "deliberate_holds_s": held,
            "first_picture_real": first_real, "shots": len(shots), "shots_per_min": round(cuts, 1),
            "opening_cuts_per_min": round(op_cuts, 1) if op_cuts else None, "opening": opening,
            "new_items_per_min": round(len(ev) / max(1e-6, duration / 60), 1), "fails": fails, "warnings": warns, "pass": not fails}


def estimate_timeline(scenes, wpm=175):
    """A timeline from the script alone (before narration), for the plan-time source-mix check."""
    prep, t, out = prepare_scenes(json.loads(json.dumps(scenes))), 0.0, []
    for i, sc in enumerate(prep):
        words = (sc.get("narration") or "").split()
        paras = [p for p in (sc.get("narration") or "").split("\n") if p.strip()]
        sents = max(1, len(re.findall(r"[.!?]+", sc.get("narration") or ""))) if words else 0
        talk = len(words) / (wpm * float(sc.get("pace", 1.0))) * 60 + sents * float(sc.get("sentence_gap", 0.28)) + 1.5 * max(0, len(paras) - 1)
        st = t + float(sc.get("gap_before", 0))
        ws, wt = [], st
        for w in words:
            d = talk / max(1, len(words))
            ws.append({"w": w, "s": round(wt, 3), "e": round(wt + d, 3)}); wt += d
        end = st + talk + (float(sc.get("gap_after", 0.35)) if words else float(sc.get("gap_after", 0)))
        end = max(end, st + float(sc.get("min_seconds", 0))) + float(sc.get("tail", 0))
        out.append({"index": i, "start": round(st, 3), "end": round(end, 3), "voice_end": round(st + talk, 3), "words": ws}); t = end
    return prep, {"duration": round(t, 3), "scenes": out, "spans": []}


def opening_end_of(scenes, timeline):
    ends = [tl["end"] for sc, tl in zip(scenes, timeline["scenes"]) if sc.get("section") == "opening"]
    return max(ends) if ends else 0.0


# ---------------------------------------------------------------- 5. sound
SR = 48000


def _load(path, sr=SR):
    a, r = sf.read(str(path), dtype="float32", always_2d=True)
    if r != sr:
        from scipy.signal import resample_poly
        from math import gcd
        g = gcd(int(r), sr); a = resample_poly(a, sr // g, int(r) // g, axis=0).astype(np.float32)
    if a.shape[1] == 1:
        a = np.repeat(a, 2, axis=1)
    return a[:, :2]


def _rms_db(x):
    x = np.asarray(x, np.float64)
    return 20 * np.log10(max(1e-9, np.sqrt(np.mean(x ** 2)))) if len(x) else -180.0


def _smooth(env, attack=0.12, release=0.45):
    out, a, r, y = np.empty_like(env), 1 - np.exp(-1 / (attack * 100)), 1 - np.exp(-1 / (release * 100)), env[0]
    for i, v in enumerate(env):  # env is sampled 100 times a second
        y += (v - y) * (a if v > y else r); out[i] = y
    return out


THRILL = {"tense": 0.7, "drive": 1.0, "hope": 0.55, "grave": 0.35}  # how hard the thriller underscore pushes for each chapter mood


def music_stem(spec, seconds, seed, work, tag, intensity=0.7):
    """One music stem (wav path) from a spec: "thriller"; one of music.LONGFORM_TENSE_STYLES ("dread", "chase", ...);
    or {"file": "assets/music/library/x.mp3", "start": 8} for a free-licence track (credit it in the description);
    or {"style": "dread", "intensity": 0.6}. Returns (path, levels) where levels = (under_db, lift_db)."""
    import music
    if isinstance(spec, dict) and spec.get("file"):
        src = Path(spec["file"]) if Path(spec["file"]).is_absolute() else ROOT / spec["file"]
        stem = work / f"music_lib_{tag}_{src.stem}.wav"
        if not stem.exists():
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(spec.get("start", 6)), "-i", str(src), "-t", f"{min(seconds + 2, 600):.2f}", "-ac", "2", "-ar", str(SR),
                            "-af", "highpass=f=35,dynaudnorm=f=500:g=31:m=6", str(stem)], check=True)
        return stem, (float(spec.get("under_db", -15.0)), float(spec.get("lift_db", 8.0)))
    name = spec.get("style") if isinstance(spec, dict) else spec
    inten = float(spec.get("intensity", intensity)) if isinstance(spec, dict) else intensity
    stem = work / f"music_{name}_{tag}_{seed}.wav"
    if not stem.exists():
        if name in getattr(music, "LONGFORM_TENSE_STYLES", ()):
            music.longform_tense(min(seconds + 2, 300), name, intensity=inten, seed=seed, out=stem)
        else:
            music.longform_thriller(min(seconds + 2, 240), inten, seed=seed, out=stem)
    return stem, (-13.0, 10.0)


# The levels of docs/rules/06_MUSIC_AND_SOUND.md part 6.5, in dB against the narrator's level in the same scene.
# Body 15.8 under (rule 6.5.1: 12 to 16), opening 10.5 under (6.5.7: 5 to 8 louder than the body, and never less than
# 10 under the voice), reels 12 under (6.5.15). In gaps the music comes up so it sits 0 to 4 dB below the voice (6.5.5).
MIX = {"body_under": -15.8, "body_lift": 11.9, "opening_under": -10.5, "opening_lift": 12.2, "build_db": 2.4, "build_s": 12.0,
       "reel_under": -12.0, "reel_lift": 9.5, "clip_duck": -6.0, "gap_up_s": 0.25, "gap_down_s": 0.20, "gap_clear_s": 0.25,
       "min_under_voice": 10.0, "fade_out_s": 1.5}


def mix_audio(voice_wav, timeline, shots, scenes, out_m4a, work, model="collage", seed=1, log=print, style=None, extra_fx=None, plan=None,
              reel=False, fade_out_s=None, trailer_cues=None):
    """Voice with real silences + the clips' own sound + music that follows the gaps + effects on arriving elements.
    Every stem is first held at a steady level, then the whole music bus follows the voice: a fixed distance under the
    narrator while he speaks (measured and corrected scene by scene), up within 0.3 s when he stops, down again 0.25 s
    before he returns, 6 dB lower under a clip that speaks, about 1 s of quiet at section breaks.
    Opening: its own cue, 5 to 8 dB louder than the body, rising over the last seconds into the title, whose hit is the
    loudest music moment of the file; then true silence. The last `fade_out_s` seconds of the file fade out.
    The report holds the music-against-voice table for every scene (rule 6.10)."""
    import music, sfx
    dur = timeline["duration"]; N = int(dur * SR) + SR // 2
    voice = _load(voice_wav)
    voice = np.pad(voice, ((0, max(0, N - len(voice))), (0, 0)))[:N]
    spans = timeline.get("spans") or []
    talk = np.concatenate([voice[int(s * SR):int(e * SR), 0] for s, e in spans]) if spans else voice[:, 0]
    voice *= 10 ** ((-20.0 - _rms_db(talk)) / 20)  # speech at -20 dBFS RMS before the final loudness pass
    VREF = -20.0
    # voice activity, 100 values a second: 1 while a sentence is spoken (pauses under 0.6 s count as speech)
    act = np.zeros(int(dur * 100) + 60, np.float32)
    for (s, e), nxt in zip(spans, spans[1:] + [[1e9, 1e9]]):
        act[int(s * 100):int((e if nxt[0] - e >= 0.6 else nxt[0]) * 100) + 1] = 1
    # clips that play their own sound
    clipmask = np.zeros_like(act)
    clips = np.zeros((N, 2), np.float32)
    for s in shots:
        d = s["data"]
        if s["kind"] in CLIP_KINDS and d.get("own_audio") and d.get("_path") and d.get("_has_audio"):
            L = s["end"] - s["start"]
            tmp = work / f"clipaudio_{int(s['start'] * 100)}.wav"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(d.get("start", 0)), "-t", f"{L:.3f}", "-i", d["_path"], "-vn", "-ac", "2", "-ar", str(SR), str(tmp)], check=True)
            a = _load(tmp)
            a *= 10 ** ((VREF - 1.0 + float(d.get("gain_db") or 0) - _rms_db(a[:, 0])) / 20)
            a = np.clip(a, -0.95, 0.95)
            fade = int(0.08 * SR)
            if len(a) > 2 * fade:
                a[:fade] *= np.linspace(0, 1, fade)[:, None]; a[-fade:] *= np.linspace(1, 0, fade)[:, None]
            i0 = int(s["start"] * SR); a = a[:max(0, N - i0)]
            clips[i0:i0 + len(a)] += a
            clipmask[int(s["start"] * 100):int(s["end"] * 100)] = 1
    # sections
    op_end = opening_end_of(scenes, timeline)
    title = next((s for s in shots if is_title(s)), None)
    # an assemble title lands when its pieces have locked, not when the shot starts: the opening cue builds to that moment
    title_at = (title["start"] + (title["data"].get("title_frame", 0) / FPS if (title["kind"] == "assemble" or reveal_style(title["kind"], title["data"])) else 0.0)) if title else None
    if trailer_cues and title_at is not None:   # a hand-written trailer: its title lands this many seconds after the title line starts
        title_at += float((plan or {}).get("title_land_s", 0.0))
    body_start = op_end
    quiet = np.ones_like(act)  # 0 = music fully off
    breaks = [tl["start"] for sc, tl in zip(scenes, timeline["scenes"]) if sc.get("chapter") or sc.get("section_break")]
    for b in breaks:  # about 1 s of quiet at each section break
        quiet[max(0, int((b - 0.9) * 100)):int((b + 0.15) * 100)] = 0
    if title:
        hold_end = title["start"] + float(title["data"].get("hold", 5))
        quiet[int(hold_end * 100):int(max(op_end, hold_end) * 100) + 1] = 0  # true silence after the title
    qs = _smooth(quiet, attack=0.25, release=0.12)
    duck = _smooth(clipmask, attack=0.1, release=0.3)
    # 1 where nobody speaks (rule 6.5.6): up within 0.3 s of the last word, and back down 0.25 s BEFORE the next one, so
    # the first word after a gap is never masked. Pauses under 0.9 s get no lift (there is no room for it).
    n100, T100 = len(act), int(dur * 100)
    speak = np.clip(act + clipmask, 0, 1)
    gap = np.zeros(n100, np.float32)
    i = 0
    while i < T100:
        if speak[i] > 0:
            i += 1; continue
        j = i
        while j < T100 and speak[j] == 0:
            j += 1
        first, last = i == 0, j >= T100
        if (j - i) / 100 >= 0.9 or first or last:
            x = np.arange(i, j) / 100.0
            up = np.ones(j - i) if first else np.clip((x - i / 100 - 0.03) / MIX["gap_up_s"], 0, 1)
            down = np.ones(j - i) if last else np.clip((j / 100 - MIX["gap_clear_s"] - x) / MIX["gap_down_s"], 0, 1)
            gap[i:j] = np.minimum(up, down)
        i = j
    base100 = np.full(n100, np.nan, np.float32)   # the level the music is asked to keep under the voice, per moment
    lift100 = np.zeros(n100, np.float32); duck100 = np.zeros(n100, np.float32)
    HOP = SR // 100

    def curve(c):
        return np.interp(np.arange(N) / SR * 100, np.arange(len(c)), c).astype(np.float32)

    mus = np.zeros((N, 2), np.float32)
    levels = {}

    def lay(stem, t0, t1, under_db, lift_db, clip_duck_db=-6.0, fade_in=0.6, fade_out=0.8, freeze_from=None, even=True):
        i0, i1 = int(t0 * SR), min(N, int(t1 * SR))
        if i1 - i0 < SR // 4:
            return
        st = _load(stem)
        if len(st) < i1 - i0:
            st = np.tile(st, (int(np.ceil((i1 - i0) / len(st))), 1))
        st = st[:i1 - i0].copy()
        st *= 10 ** ((VREF + under_db - _rms_db(st[:, 0])) / 20)
        # a steady level: a track's own quiet and loud passages (a cue that starts at a whisper, a loud chorus) are
        # evened out over 2 s, 10 dB at most, so "under the voice" means the same in every scene. `freeze_from`: the
        # correction is held from that time on (the hit on the title keeps its full weight).
        nb = len(st) // HOP
        if nb > 300 and even:   # even=False keeps a cue's own written rise (the trailer ramp)
            pw = (st[:nb * HOP, 0].reshape(nb, HOP).astype(np.float64) ** 2).mean(axis=1) + 1e-12
            pm = np.convolve(np.pad(pw, (100, 99), mode="edge"), np.ones(200) / 200, mode="valid")
            gl = np.clip((VREF + under_db) - 10 * np.log10(pm), -10.0, 10.0)
            gl = np.convolve(np.pad(gl, (50, 49), mode="edge"), np.ones(100) / 100, mode="valid")
            if freeze_from is not None:
                kf = max(0, min(nb - 1, int((freeze_from - t0) * 100)))
                gl[kf:] = gl[kf]
            st *= (10 ** (np.interp(np.arange(len(st)) / HOP, np.arange(nb), gl) / 20)).astype(np.float32)[:, None]
        a100, b100 = int(t0 * 100), min(n100, int(t1 * 100) + 1)
        base100[a100:b100] = under_db; lift100[a100:b100] = lift_db; duck100[a100:b100] = clip_duck_db
        fi, fo = int(fade_in * SR), int(fade_out * SR)
        st[:fi] *= np.linspace(0, 1, fi)[:, None]
        if fo:
            st[-fo:] *= np.linspace(1, 0, fo)[:, None]
        mus[i0:i1] += st

    if op_end > 2:
        stem = work / f"music_opening_{seed}.wav"
        ta = (title_at + 0.15) if title_at is not None else op_end - 0.5
        if (plan or {}).get("opening_file"):  # the video's own theme (tools/theme_music.py) or a free-licence track carries the opening
            stem = Path((plan or {})["opening_file"]); stem = stem if stem.is_absolute() else ROOT / stem
            if (plan or {}).get("opening_cue") == "ramp" and title_at is not None:
                # the trailer's own cut of the theme (tools/trailer_cue.py): slow start, a faster and denser build, one impact
                # on the title, then silence. Made here because the title time is only known from the real narration.
                import trailer_cue
                flashes = [x["start"] for x in shots if 2.0 < x["start"] < title_at - 1.0 and (x["kind"] == "flashrun" or x.get("hit") or (x["kind"] in CLIP_KINDS and x["data"].get("own_audio")))]
                ramp_ = work / f"music_trailer_ramp_{int(title_at * 100)}.wav"
                levels["trailer_cue"] = trailer_cue.build(stem.parents[2], title_at, flashes, out=ramp_)
                stem = ramp_
        elif (plan or {}).get("trailer"):  # trailer cue: a hit on every flash and clip of the opening, one big hit on the title, then nothing
            flashes = [x["start"] for x in shots if 2.0 < x["start"] < ta - 1.0 and (x["kind"] == "flashrun" or (x["kind"] in CLIP_KINDS and x["data"].get("own_audio")))]
            stem = work / f"music_trailer_{seed}.wav"
            music.longform_trailer_cue(ta + 1.0, ta, flashes, seed=seed, out=stem)
        else:
            music.longform_opening(ta + 1.0, ta, seed=seed, out=stem)
        # the opening cue is 5 to 8 dB louder than the body, under the voice and in the gaps (rule 6.5.7), and never
        # less than 10 dB under the voice; its rise into the title is made below (rule 6.5.8)
        ramp_on = (plan or {}).get("opening_cue") == "ramp" and (plan or {}).get("opening_file") and title_at is not None
        # "opening_shaped": the script's own cue already carries its rise, peak and ring (a trailer cue made on the timeline): keep its shape and let it ring for "opening_tail" seconds
        shaped_ = bool((plan or {}).get("opening_shaped"))
        lay(stem, 0.0, ta + float((plan or {}).get("opening_tail", 0.9)), under_db=float((plan or {}).get("opening_under_db", MIX["opening_under"])), lift_db=MIX["opening_lift"], fade_in=0.05, fade_out=0.6 if shaped_ else 0.0, freeze_from=ta - 0.4, even=not (ramp_on or shaped_))
        levels["opening"] = {"under_voice_db": MIX["opening_under"], "lift_in_gaps_db": MIX["opening_lift"], "build_into_title_db": MIX["build_db"]}
    if model == "chaptered":
        marks = [(tl["start"], sc.get("mood", "tense")) for sc, tl in zip(scenes, timeline["scenes"]) if tl["start"] >= body_start - 0.01 and (sc.get("chapter") or sc.get("mood"))]
        if not marks or marks[0][0] > body_start + 0.5:
            marks.insert(0, (body_start, "tense"))
        for k, (t0, mood) in enumerate(marks):
            t1 = marks[k + 1][0] if k + 1 < len(marks) else dur
            chs = (plan or {}).get("chapters")
            if chs:  # a different tense style or free-licence track for each chapter
                spec_ = chs[k % len(chs)]
                stem, (ud, ld) = music_stem(spec_, t1 - t0, seed + k, work, f"ch{k}", THRILL.get(mood, 0.7))
                own_ = isinstance(spec_, dict) and ("under_db" in spec_ or "lift_db" in spec_)   # a level the script set for this track is kept
                lay(stem, t0, t1, under_db=ud if own_ else MIX["body_under"], lift_db=ld if own_ else MIX["body_lift"], fade_in=1.2, fade_out=1.5)
                continue
            if style == "thriller":
                stem = work / f"music_thriller_{k}_{mood}_{seed}.wav"
                if not stem.exists():
                    music.longform_thriller(min(t1 - t0 + 2, 240), THRILL.get(mood, 0.7), seed=seed + k, out=stem)
                lay(stem, t0, t1, under_db=MIX["body_under"], lift_db=MIX["body_lift"])
                continue
            stem = work / f"music_cue_{k}_{mood}_{seed}.wav"
            if not stem.exists():
                music.longform_cue(min(t1 - t0 + 2, 240), mood if mood in music.LONGFORM_MOODS else "tense", seed=seed + k, out=stem)
            lay(stem, t0, t1, under_db=-27.0, lift_db=15.0)
        levels["body"] = {"model": "chaptered", "under_voice_db": MIX["body_under"] if style == "thriller" else -27, "lift_in_gaps_db": MIX["body_lift"] if style == "thriller" else 15, "style": style or "cues"}
        if (plan or {}).get("chapters"):
            levels["body"].update(style="per chapter", under_voice_db=MIX["body_under"], lift_in_gaps_db=MIX["body_lift"],
                                  chapters=[(c.get("title") or c.get("file") or c.get("style")) if isinstance(c, dict) else c for c in plan["chapters"]])
    elif (plan or {}).get("bed"):
        stem, (ud, ld) = music_stem(plan["bed"], max(20, dur - body_start), seed, work, "bed", 0.8)
        ud_, ld_ = (MIX["reel_under"], MIX["reel_lift"]) if reel else (ud - 1.0, ld - 1.0)
        lay(stem, body_start, dur, under_db=ud_, lift_db=ld_, clip_duck_db=-10.0, fade_in=0.1, fade_out=0.0 if reel else 0.8)
        levels["body"] = {"model": "collage", "style": str(plan["bed"]), "under_voice_db": ud_, "lift_in_gaps_db": ld_}
    elif style == "thriller":
        stem = work / f"music_thriller_bed_{seed}.wav"
        if not stem.exists():
            music.longform_thriller(min(max(20, dur - body_start + 2), 300), 0.8, seed=seed, out=stem)
        ud_, ld_ = (MIX["reel_under"], MIX["reel_lift"]) if reel else (-14.0, 9.0)
        lay(stem, body_start, dur, under_db=ud_, lift_db=ld_, clip_duck_db=-10.0, fade_in=0.1, fade_out=0.0 if reel else 0.8)
        levels["body"] = {"model": "collage", "style": "thriller", "under_voice_db": ud_, "lift_in_gaps_db": ld_}
    else:
        stem = work / f"music_bed_{seed}.wav"
        if not stem.exists():
            music.longform_bed(min(max(20, dur - body_start + 2), 300), seed=seed, out=stem)
        lay(stem, body_start, dur, under_db=-30.0, lift_db=15.0, clip_duck_db=-13.0)  # 15 asked, about 13 measured after smoothing
        levels["body"] = {"model": "collage", "under_voice_db": -30, "lift_in_gaps_db": 15, "under_a_speaking_clip_db": -30}
    # the music follows the voice: the lift in every gap, the rise into the title (in the gaps: under the voice the
    # opening already sits at its limit), lower under a clip that speaks
    build = np.zeros(n100, np.float32)
    build_s = 0.0
    if title_at is not None and op_end > 2:
        build_s = min(MIX["build_s"], max(0.5, title_at))
        x100 = np.arange(n100) / 100.0
        build = (np.clip((x100 - (title_at - build_s)) / build_s, 0, 1) * MIX["build_db"]).astype(np.float32)
        build[x100 > title_at + 1.0] = 0
    mus *= (10 ** (curve(gap * (lift100 + build) + duck * duck100) / 20))[:, None]
    mus *= curve(qs)[:, None]
    if title:  # exactly zero inside the silence after the title
        z0, z1 = int((hold_end + 0.12) * SR), int(max(op_end, hold_end) * SR)
        mus[z0:z1] = 0

    # ---- music against voice, scene by scene (rule 6.10 item 3): measured on the stems, over the narrator's own words
    # The title hit is the loudest music moment by rule (6.5.8). Where the narrator speaks through it, that one moment
    # is left out of the under-the-voice measure and named in the table ("title_hit_over_voice").
    hit_win = (title_at - 0.2, title_at + 0.75) if title_at is not None else None

    def _slices(t0, t1):
        out_ = []
        for s_, e_ in spans:
            a_, b_ = max(float(s_), t0), min(float(e_), t1)
            parts_ = [(a_, b_)]
            if hit_win and a_ < hit_win[1] and b_ > hit_win[0]:
                parts_ = [(a_, min(b_, hit_win[0])), (max(a_, hit_win[1]), b_)]
            for a2, b2 in parts_:
                if b2 - a2 > 0.05 and clipmask[int(a2 * 100):int(b2 * 100) + 1].mean() < 0.5:
                    out_.append((int(a2 * SR), min(N, int(b2 * SR))))
        return out_

    def _level(x, sl):
        n_ = sum(b_ - a_ for a_, b_ in sl)
        if n_ < SR // 10:
            return None
        return float(10 * np.log10(sum(float(np.sum(x[a_:b_, 0].astype(np.float64) ** 2)) for a_, b_ in sl) / n_ + 1e-18))

    sc_times = [(float(t_["start"]), float(t_["end"])) for t_ in timeline["scenes"]] or [(0.0, dur)]
    for _ in range(2):   # each scene's music is set to its asked distance under that scene's voice (9 dB down, 5 dB up at most)
        corr = np.zeros(n100, np.float32)
        for t0_, t1_ in sc_times:
            sl = _slices(t0_, t1_)
            v_, m_ = _level(voice, sl), _level(mus, sl)
            want = np.nanmedian(base100[int(t0_ * 100):max(int(t0_ * 100) + 1, int(t1_ * 100))]) if np.isfinite(base100[int(t0_ * 100):max(int(t0_ * 100) + 1, int(t1_ * 100))]).any() else None
            if v_ is None or m_ is None or want is None or m_ < -90:
                continue
            corr[int(t0_ * 100):int(t1_ * 100)] = np.clip((v_ + float(want)) - m_, -9.0, 5.0)
        if not np.any(np.abs(corr) > 0.15):
            break
        corr = np.convolve(np.pad(corr, (10, 9), mode="edge"), np.ones(20) / 20, mode="valid").astype(np.float32)
        mus *= (10 ** (curve(corr * (1 - gap)) / 20))[:, None]
    # and every gap of 1.2 s or more that no clip fills comes up by what was asked (a quiet bar of the track must not
    # leave a gap flat): measured as the report measures it, corrected by 4 dB down or 6 dB up at most
    gaps = [(float(a[1]), float(b[0])) for a, b in zip(spans, spans[1:]) if b[0] - a[1] >= 1.2]

    def _gap_lift(a, b):
        pl = [(int(q_ * SR / 100), int((q_ + 1) * SR / 100)) for q_ in range(int(a * 100), min(n100, int(b * 100))) if gap[q_] >= 0.99]
        near = _slices(a - 4.0, a) + _slices(b, b + 4.0)
        lv_g, lv_u = (_level(mus, pl) if pl else None), _level(mus, near)
        return (lv_g - lv_u) if lv_g is not None and lv_u is not None and lv_u > -90 and lv_g > -90 else None

    gcorr = np.zeros(n100, np.float32)
    for a, b in gaps:
        ia, ib = int(a * 100), max(int(a * 100) + 1, int(b * 100))
        if clipmask[ia:ib].mean() > 0.3 or quiet[ia:ib].min() < 1 or not np.isfinite(base100[ia:ib]).all():
            continue
        got = _gap_lift(a, b)
        if got is not None:
            mid = (ia + ib) // 2
            gcorr[ia:ib] = np.clip(float(lift100[mid] + build[mid]) - got, -4.0, 6.0)
    if np.any(np.abs(gcorr) > 0.2):
        mus *= (10 ** (curve(gcorr * gap) / 20))[:, None]
    # effects on arriving elements (not on every cut)
    fx = np.zeros((N, 2), np.float32)
    kit = {n: _load(sfx.path(n)) for n in sfx.NAMES}
    last_fx, n_fx = -9.0, 0

    def hit(name, t, db, gap=0.3, free=False):
        """One effect at t. Effects keep 0.3 s apart (gap); `free` places one whatever is around it (a riser under other sounds)."""
        nonlocal last_fx, n_fx
        if t < 0 or (title and hold_end + 0.1 <= t < max(op_end, hold_end)) or (not free and abs(t - last_fx) < gap):
            return
        a = kit[name] * 10 ** ((VREF + db - (-3.0)) / 20)
        i0 = int(t * SR); a = a[:max(0, N - i0)]
        fx[i0:i0 + len(a)] += a; n_fx += 1
        if not free:
            last_fx = max(last_fx, t)

    def rise_into(t, db=-13):  # the riser ends exactly where the impact lands
        L = len(kit["riser"]) / SR
        hit("riser", max(0.0, t - L), db, free=True)

    if trailer_cues:   # the hand-written trailer has its own scenes: a soft sweep as each arrives, a rise and the hit on the title
        ts_ = sorted(v[0] for v in trailer_cues.values())
        for t in ts_[1:-1]:
            hit("whoosh", t - 0.3, -15)
        if title_at is not None:
            rise_into(title_at, -13)
            hit("hit", title_at, -4, gap=0.05)
    for s in shots:
        k, d, t = s["kind"], s["data"], s["start"]
        if trailer_cues and t < op_end - 0.05:
            continue
        if clipmask[min(len(clipmask) - 1, int(t * 100))] and not (k in CLIP_KINDS and d.get("own_audio")):
            continue
        if reveal_style(k, d):   # the title or closing reveal: small sounds while it builds, a rise, the impact as the title lands
            st_, land = reveal_style(k, d), t + (d.get("title_frame") or 60) / FPS
            n_b = {"press": min(5, max(1, len(d.get("media") or d.get("images") or []))), "redact": min(6, max(2, len(str(d.get("text") or d.get("title") or "").split()))), "board": 6}.get(st_, 0)
            for j in range(n_b):
                hit({"press": "paper", "redact": "marker", "board": "click"}[st_], t + 0.15 + j * (land - t - 0.35) / max(1, n_b), -14, gap=0.07)
            if st_ in ("depth", "split"):
                hit("whoosh", t + 0.1, -13)
            rise_into(land, -12)
            hit("hit" if is_title(s) else "impact", land, -4 if is_title(s) else -6, gap=0.05)
        elif k == "latetitle":
            hit("hit", t, -4)
        elif k == "assemble":  # a tick as each piece locks, a rise into the moment they have all joined, the impact
            for f in d.get("locks") or []:
                hit("lock", t + f / FPS, -12, gap=0.07)
            land = t + (d.get("title_frame") or 0) / FPS
            rise_into(land, -12)
            hit("hit" if d.get("is_title") else "impact", land, -4 if d.get("is_title") else -6, gap=0.05)
        elif k == "chaptercard":  # a rise out of the quiet before the chapter, the card lands, the marker band is drawn
            rise_into(t, -13)
            hit("impact", t, -7, gap=0.05)
            hit("marker", t + 0.32, -15)
        elif k == "turncard":
            hit("whoosh", t - 0.12, -14)
            hit("marker", t + 0.14, -14, gap=0.2)
        elif k == "flashrun":  # one hit per flash
            for f in d.get("times") or [0]:
                hit("hit", t + f / FPS, -8)
        elif k == "endcard":  # paper down, then a pop as each of the three ask tags lands (the same frames as EndCard "row")
            cues = [max(32, x) for x in (s.get("at") or [])[:3]] if len(s.get("at") or []) >= 3 else [36, 50, 64]
            hit("paper", t, -12)
            for fr_ in cues:
                hit("pop", t + fr_ / FPS, -13)
        elif s.get("hit") and k != "listword":  # a hit the script asked for, on a meaningful word
            hit("hit", t, -8)
        elif k == "wordcard":
            hit("hit", t, -9)
        elif k == "listword":  # the word slams on
            hit("hit", t, -7)
        elif k == "castcard":  # the name stroke wipes in
            hit("whoosh", t + (d.get("name_at") or 0) / FPS - 0.08, -11)
        elif k == "mastmontage":  # each dated label is stamped on
            for f in d.get("times") or []:
                hit("hit", t + f / FPS + 0.3, -11)
        elif k == "answerburst":
            hit("shutter", t, -14)
        elif k == "bignumber":
            hit("hit", t + ((s.get("at") or [8])[0] + 30) / FPS, -11)  # the number lands
        elif k == "behindtext":  # the word arrives behind the subject
            hit("whoosh", t + 0.05, -14)
            hit("hit", t + ((s.get("at") or [6])[0] + 8) / FPS, -11)
        elif k == "evidenceboard":
            hit("paper", t, -12)
        elif k == "datecard":
            hit("whoosh", t - 0.1, -12)
        elif k == "cutoutcard":
            hit("shutter", t + 0.15, -13)
        elif k in ("headline", "page", "postcard", "quotecard"):
            hit("paper", t, -12)
        elif k == "clipwindow" and not s.get("cut"):
            hit("click", t, -12)
        if k == "markcard":   # each logo is laid down
            for j in range(len(d.get("marks") or [])):
                hit("paper", t + 0.2 + 0.35 * j, -14, gap=0.2)
        for m_ in (d.get("mark") or []) if isinstance(d.get("mark"), list) else []:   # the small paper tick as a mark lands
            if isinstance(m_, dict):
                hit("paper", t + float(m_.get("at", 0.3) or 0), -17)
        for j, f in enumerate(s.get("at") or []):
            te = t + f / FPS
            if k in ("seatchart", "barchart") or (k == "nodes" and any(n.get("amount") is not None for n in d.get("nodes", []))):
                hit("ding", te + 0.5, -17)
            elif k in ("headline", "page", "quotecard", "postcard"):
                hit("click", te, -18)
            elif k in ("chorus", "evidenceboard"):
                hit("paper", te, -14)
            elif k in ("nodes", "timeline2", "map"):
                hit("click", te, -15)
            elif k == "calendar":   # the marker ring on each marked day
                hit("marker" if "marker" in kit else "click", te, -15)
            elif k == "chapterlist" or (k == "cutoutcard" and j):
                hit("typewriter", te, -16)
    for name, t, db in extra_fx or []:  # effects a caller places itself (the Shorts end card)
        hit(name, t, db, gap=0.07)

    # ---- the title hit is the loudest music moment of the file (rule 6.5.8)
    def _bus_env():
        nb_ = N // HOP
        pw_ = ((mus[:nb_ * HOP, 0] + fx[:nb_ * HOP, 0]).reshape(nb_, HOP).astype(np.float64) ** 2).mean(axis=1)
        return 10 * np.log10(np.convolve(np.pad(pw_, (5, 4), mode="edge"), np.ones(10) / 10, mode="valid") + 1e-18)

    title_rep = None
    if title_at is not None:
        env = _bus_env()
        a_, b_ = max(0, int((title_at - 0.15) * 100)), min(len(env), int((title_at + 0.7) * 100))
        if b_ > a_:
            other = env.copy(); other[max(0, a_ - 30):b_ + 30] = -180
            pk_t, pk_o = float(env[a_:b_].max()), float(other.max())
            need = pk_o + 1.5 - pk_t
            boost = float(min(8.0, max(0.0, need)))
            if boost > 0.05:   # the hit comes up
                w_ = np.zeros(n100, np.float32); w_[a_:b_] = 1
                w_ = np.convolve(np.pad(w_, (4, 3), mode="edge"), np.ones(8) / 8, mode="valid")
                g_ = (10 ** (curve(w_ * boost) / 20))[:, None]
                mus *= g_; fx *= g_
            if need - boost > 0.05:   # and what was still louder somewhere else is held just under it
                over = np.clip(other - (pk_t + boost - 1.5), 0, None)
                wide = np.array([over[max(0, q_ - 15):q_ + 16].max() for q_ in range(len(over))], np.float32) if over.max() > 0 else over
                red = np.zeros(n100, np.float32); red[:len(wide)] = -wide
                g_ = (10 ** (curve(red) / 20))[:, None]
                mus *= g_; fx *= g_
            env = _bus_env()
            other = env.copy(); other[max(0, a_ - 30):b_ + 30] = -180
            title_rep = {"at_s": round(float(title_at), 2), "level_dbfs": round(float(env[a_:b_].max()), 1), "loudest_elsewhere_dbfs": round(float(other.max()), 1),
                         "loudest_elsewhere_at_s": round(float(other.argmax()) / 100, 1), "is_loudest_music_moment": bool(env[a_:b_].max() > other.max()),
                         "build_s": round(build_s, 1), "build_db_in_gaps": MIX["build_db"], "boost_db": round(boost, 1)}
    total = voice + clips + mus + fx
    # the last seconds of the file fade out (rule 12.5.3: the final 45 frames of the long video); a reel only loses a click
    fo_s = float(fade_out_s if fade_out_s is not None else (0.12 if reel else MIX["fade_out_s"]))
    nfo = min(N, int(fo_s * SR)); end_i = min(N, int(dur * SR))
    if nfo > 0 and end_i > nfo:
        total[end_i - nfo:end_i] *= np.linspace(1, 0, nfo, dtype=np.float32)[:, None]
        total[end_i:] = 0
    raw = work / "longform_mix_raw.wav"
    sf.write(str(raw), np.clip(total, -1.0, 1.0), SR)
    # one constant gain to -14 LUFS (a dynamic normaliser would fill the silences back in), then a limiter
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(raw), "-af", "loudnorm=I=-14:TP=-1.5:LRA=20:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    try:
        meas = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1]); gain = -14.0 - float(meas["input_i"])
    except Exception:
        gain = 0.0
    gain = max(-12.0, min(14.0, gain))
    Path(out_m4a).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", f"volume={gain:.2f}dB,alimiter=limit=0.79:attack=5:release=80:level=false",
                    "-c:a", "aac", "-b:a", "256k", "-ar", "48000", str(out_m4a)], check=True)
    # numbers for the report: how far the music rises when the voice stops, and what fills each gap
    g100 = 1 - np.clip(act + clipmask, 0, 1)
    m_mono = mus[:, 0]

    def level(mask_fn, t0, t1):
        idx = [i for i in range(int(t0 * 100), min(len(act), int(t1 * 100))) if mask_fn(i)]
        if not idx:
            return None
        return _rms_db(np.concatenate([m_mono[i * SR // 100:(i + 1) * SR // 100] for i in idx[::2]]))

    def lift(t0, t1):
        a, b = level(lambda i: act[i] > 0 and clipmask[i] == 0, t0, t1), level(lambda i: g100[i] > 0 and quiet[i] > 0, t0, t1)
        return (round(b - a, 1) if a is not None and b is not None else None), a, b
    with_clip = sum(1 for a, b in gaps if clipmask[int(a * 100):int(b * 100)].mean() > 0.3)
    _, under, in_gap = lift(body_start, dur)
    op_lift = lift(0, title_at)[0] if title_at else None
    after = None
    if title:
        seg = total[int((hold_end + 0.15) * SR):int(max(op_end, hold_end) * SR)]
        before = total[int(max(0, title["start"] - 3) * SR):int(title["start"] * SR)]
        after = {"silence_s": round(max(0.0, max(op_end, hold_end) - hold_end), 2), "level_after_dbfs": round(_rms_db(seg[:, 0]), 1) if len(seg) else None,
                 "level_before_title_dbfs": round(_rms_db(before[:, 0]), 1) if len(before) else None}

    # the table: music against voice for every scene, and the lift in every gap of 1.2 s or more
    def r1(v):
        return None if v is None else round(float(v), 1)
    table = []
    for n_, (t0_, t1_) in enumerate(sc_times):
        sl = _slices(t0_, t1_)
        v_, m_ = _level(voice, sl), _level(mus, sl)
        gp = [(int(q_ * SR / 100), int((q_ + 1) * SR / 100)) for q_ in range(int(t0_ * 100), min(n100, int(t1_ * 100))) if gap[q_] >= 0.99 and quiet[q_] > 0]
        g_ = _level(mus, gp[::2]) if gp else None
        g_ = g_ if g_ is not None and g_ > -90 else None
        sect = "opening" if t0_ < op_end - 0.01 else "body"
        row = {"scene": n_, "start": round(t0_, 2), "end": round(t1_, 2), "section": sect, "voice_dbfs": r1(v_), "music_under_voice_dbfs": r1(m_),
               "music_under_voice_db": r1(v_ - m_) if v_ is not None and m_ is not None and m_ > -90 else None, "music_in_gaps_dbfs": r1(g_)}
        if v_ is not None and (m_ is None or m_ <= -90):
            row["note"] = "no music under the voice in this scene"
        if hit_win and t0_ < hit_win[1] and t1_ > hit_win[0] and any(float(s_) < hit_win[1] and float(e_) > hit_win[0] for s_, e_ in spans):
            row["title_hit_over_voice"] = True
            row["note"] = "the narrator speaks through the title hit; that moment (0.95 s) is the loudest music moment by rule 6.5.8 and is left out of this scene's number"
        table.append(row)
    diffs = [r_ for r_ in table if r_["music_under_voice_db"] is not None]
    mn = min(diffs, key=lambda r_: r_["music_under_voice_db"]) if diffs else None

    def mean(rows, key):
        vals = [r_[key] for r_ in rows if r_.get(key) is not None]
        return round(sum(vals) / len(vals), 1) if vals else None
    op_rows, body_rows = [r_ for r_ in table if r_["section"] == "opening"], [r_ for r_ in table if r_["section"] == "body"]
    op_u, bo_u = mean(op_rows, "music_under_voice_dbfs"), mean(body_rows, "music_under_voice_dbfs")
    op_g, bo_g = mean(op_rows, "music_in_gaps_dbfs"), mean(body_rows, "music_in_gaps_dbfs")
    gap_rows = []
    for a, b in gaps:
        silent = quiet[int(a * 100):max(int(a * 100) + 1, int(b * 100))].min() < 1   # a section break or the silence after the title: quiet on purpose
        gl_ = None if silent else _gap_lift(a, b)
        gap_rows.append({"start": round(float(a), 2), "end": round(float(b), 2), "seconds": round(float(b - a), 2),
                         "lift_db": r1(gl_),
                         "clip_sound": bool(clipmask[int(a * 100):int(b * 100)].mean() > 0.3), "planned_quiet": bool(silent)})
    lifts = [g_["lift_db"] for g_ in gap_rows if g_["lift_db"] is not None and not g_["clip_sound"]]
    body_lifts = [g_["lift_db"] for g_ in gap_rows if g_["lift_db"] is not None and not g_["clip_sound"] and g_["start"] >= body_start - 0.01]
    body_lift = round(float(np.median(body_lifts)), 1) if body_lifts else (round(in_gap - under, 1) if in_gap is not None and under is not None else None)
    low_gaps = [g_ for g_ in gap_rows if g_["lift_db"] is not None and not g_["clip_sound"] and g_["lift_db"] < 9.0]
    mvv = {"how": "per scene, over the narrator's own words: his level minus the music stem's level at the same moments (dB; before the final loudness gain, which moves both alike). Gaps: the music on the lifted part of a gap of 1.2 s or more, against the music under the nearest words.",
           "min_db": mn["music_under_voice_db"] if mn else None, "min_scene": mn["scene"] if mn else None, "min_at_s": mn["start"] if mn else None,
           "limit_db": MIX["min_under_voice"], "ok": bool(mn is None or mn["music_under_voice_db"] >= MIX["min_under_voice"]),
           "opening_under_voice_db": mean(op_rows, "music_under_voice_db"), "body_under_voice_db": mean(body_rows, "music_under_voice_db"),
           "opening_louder_than_body_under_voice_db": r1(op_u - bo_u) if op_u is not None and bo_u is not None else None,
           "opening_louder_than_body_in_gaps_db": r1(op_g - bo_g) if op_g is not None and bo_g is not None else None,
           "gap_lift_min_db": min(lifts) if lifts else None, "gap_lift_median_db": round(float(np.median(lifts)), 1) if lifts else None,
           "gaps_under_9_db": len(low_gaps), "scenes": table, "gaps": gap_rows}
    rep = {"levels": levels, "loudness_gain_db": round(gain, 2), "effects": n_fx, "effects_per_min": round(n_fx / (dur / 60), 1),
           "music_lift_body_db": body_lift, "music_under_voice_dbfs": round(under, 1) if under is not None else None,
           "music_in_gaps_dbfs": round(in_gap, 1) if in_gap is not None else None, "music_lift_opening_db": op_lift,
           "gaps_over_1_2s": len(gaps), "gaps_filled_by_clip_sound": with_clip, "after_title": after, "title_hit": title_rep, "fade_out_s": fo_s,
           "music_vs_voice": mvv,
           "gaps_ok": bool(not gaps or with_clip >= len(gaps) / 2 or (body_lift is not None and body_lift >= 9))}
    log(f"sound: music under the voice, lowest scene {mvv['min_db']} dB (limit {MIX['min_under_voice']}); opening {mvv['opening_louder_than_body_under_voice_db']} dB louder than the body under the voice, "
        f"{mvv['opening_louder_than_body_in_gaps_db']} dB in gaps; gap lift median {mvv['gap_lift_median_db']} dB, lowest {mvv['gap_lift_min_db']} dB; title hit loudest: {(title_rep or {}).get('is_loudest_music_moment')}")
    return rep


# ---------------------------------------------------------------- 6. build
def stage_media(project, shots, job, slug, log=print):
    """Copy every file a shot shows into the Remotion job folder, cut out portraits, and collect the credits."""
    import cutout as cut_tool
    staged, credits, sizes = {}, [], {}

    def stage(p, cut=False):
        f = find_file(project, p)
        if not f:
            return None
        c = credit_of(f)
        if c and c not in credits:
            credits.append(c)
        if cut:
            try:
                f2 = cut_tool.cutout(f)
                f = Path(f2) if f2 else f
            except Exception as e:
                log(f"long: cut-out failed for {f.name} ({e}); using the photo")
        key = str(f)
        if key not in staged:
            ext = f.suffix.lower()
            name = f"m_{len(staged):03d}{ext if ext in VIDEO_EXT + ('.png',) else '.jpg'}"
            if ext in VIDEO_EXT or ext == ".png":
                shutil.copy(f, job / name)
            else:
                im = Image.open(f).convert("RGB")
                if max(im.size) > 2600:
                    im.thumbnail((2600, 2600))
                im.save(job / name, quality=92)
            staged[key] = f"jobs/{slug}/{name}"
            if ext not in VIDEO_EXT:
                try:
                    sizes[staged[key]] = list(Image.open(job / name).size)
                except Exception:
                    pass
        return staged[key]

    def size_of(st):   # the staged picture's own pixels: Remotion never scales a photo above 130% of them (rule 5.1.5)
        return sizes.get(st)

    def focus_of(x, p):   # a picture's focus point: given in the script, else in the credit file beside the picture
        if isinstance(x, dict) and x.get("focus") is not None:
            return x["focus"]
        c = credit_of(find_file(project, p) or "")
        return (c or {}).get("focus")

    def cred_line(p):
        """The one on-screen line for a file: `Photo: creator / licence` (a clip: its outlet), 60 characters at most."""
        c = credit_of(find_file(project, p) or "")
        if not c:
            return None
        return clip_source(c) if str(p).lower().endswith(VIDEO_EXT) else short_credit(c)

    def cred_of(p):
        c = credit_of(find_file(project, p) or "")
        return {**c, "_clip": True} if c and str(p).lower().endswith(VIDEO_EXT) else c

    def item_credit(x, p, d):
        """One item of a run, credited on its own: a clip's one tag (outlet, date, NEWS EXCERPT), a picture's photo credit."""
        cr = (x.get("credit") or x.get("source")) if isinstance(x, dict) else None
        c = credit_of(find_file(project, p) or "")
        if str(p).lower().endswith(VIDEO_EXT) and c and (is_news(c) or not cr):
            return clip_tag(c) or clean_source(cr or d.get("source") or "")
        return clean_source(cr or cred_line(p) or d.get("source") or "", CREDIT_MAX)

    def run_mode(s, d, paths):
        """How a run is credited. "each": the item on screen shows its own source (a flash run, any run that holds a
        clip, a run slow enough to read); "run": one line for all its pictures (rule 5.4.5)."""
        n = max(1, len(paths))
        per = (float(s.get("end", 0)) - float(s.get("start", 0))) / n
        if s["kind"] == "flashrun" or any(str(p).lower().endswith(VIDEO_EXT) for p in paths) or (s["kind"] != "burst" and per >= 1.5):
            d["credit_mode"] = "each"
        else:
            d["credit_mode"] = "run"

    def tidy(d, *keys):   # hand-written source lines: no URLs or upload notes, 60 characters, never cut inside a word
        for key in keys:
            if isinstance(d.get(key), str) and d[key]:
                short = clean_source(d[key])
                if short != d[key]:
                    if len(d[key]) > len(short) + 3:
                        log(f"long: source line shortened for the screen: '{d[key][:120]}' -> '{short}'")
                    d[key] = short
                if len(short) > CREDIT_MAX and not re.match(r"^Photos?: ", short):
                    log(f"long: source line is {len(short)} characters and takes two lines on screen (60 fit on one); reword it in the script: '{short}'")

    for s in shots:
        k, d = s["kind"], s["data"]
        if isinstance(d.get("backdrop"), dict):   # the picture or clip behind a made card
            b_ = d["backdrop"]; bp = b_.pop("_path", None) or b_.get("file") or b_.get("image")
            st_b = stage(bp) if bp else None
            if st_b:
                b_["video" if str(bp).lower().endswith(VIDEO_EXT) else "img"] = st_b
                if str(bp).lower().endswith(VIDEO_EXT):
                    fill_clip(b_, find_file(project, bp), s, log, floor=0.42)
                if size_of(st_b):
                    b_["w"], b_["h"] = size_of(st_b)
                if b_.get("focus") is None and focus_of(None, bp) is not None:
                    b_["focus"] = focus_of(None, bp)
                if not b_.get("source"):
                    b_["source"] = cred_line(bp)
                tidy(b_, "source")
            else:
                d.pop("backdrop")
        if k == "calendar":
            tidy(d, "source")
        if d.get("mark"):     # logos on this shot
            d["mark"] = _stage_marks(d["mark"] if isinstance(d["mark"], list) else [d["mark"]], stage, size_of)
        if k == "markcard":
            d["marks"] = _stage_marks(d.get("marks"), stage, size_of)
            tidy(d, "source")
        if k == "clipwindow":
            p = d.get("_path") or d.get("file")
            st = stage(p)
            if str(p).lower().endswith(VIDEO_EXT):
                d["video"] = st
                if d.get("crop") is None and d.get("crop") is not False:   # a phone-shaped video inside a blurred frame: show the real part large
                    f_ = find_file(project, p)
                    cr_ = phone_crop(f_) if f_ else None
                    if cr_:
                        d["crop"] = cr_
            else:
                d["img"] = st
                if size_of(st):
                    d["w"], d["h"] = size_of(st)
            c_ = credit_of(find_file(project, p) or "") if str(p).lower().endswith(VIDEO_EXT) else None
            if not d.get("source"):
                d["source"] = cred_line(p)
            elif c_ and is_news(c_):
                d["source"] = outlet_name(_strip_date(d["source"]), title=True)     # "Cnbc television, 20261123" -> "CNBC Television"
            if c_:
                if not d.get("date") and nice_date(c_.get("date")):
                    d["date"] = nice_date(c_.get("date"))
                elif d.get("date") and nice_date(d["date"]):
                    d["date"] = nice_date(d["date"])
                if is_news(c_):
                    # ONE tag on a TV excerpt: "NEWS EXCERPT · <Outlet>, <23 Nov 2026>" in its footer; a label that only
                    # says "News excerpt" would say it twice
                    d["excerpt"] = True
                    if re.fullmatch(r"\s*news excerpts?\s*", str(d.get("label") or ""), re.I):
                        d.pop("label", None)
            tidy(d, "source")
        elif k == "bleed":
            p = d.get("_path") or d.get("file") or d.get("image")
            st = stage(p)
            c_ = credit_of(find_file(project, p) or "")
            if str(p).lower().endswith(VIDEO_EXT):
                d["video"] = st
                fill_clip(d, find_file(project, p), s, log)
            else:
                d["img"] = st
                if size_of(st):
                    d["w"], d["h"] = size_of(st)
                if d.get("focus") is None and focus_of(None, p) is not None:
                    d["focus"] = focus_of(None, p)
            if not d.get("source"):
                d["source"] = cred_line(p)
            elif c_ and is_news(c_) and str(p).lower().endswith(VIDEO_EXT):
                d["source"] = outlet_name(_strip_date(d["source"]), title=True)
            if c_ and str(p).lower().endswith(VIDEO_EXT):
                if not d.get("date") and nice_date(c_.get("date")):
                    d["date"] = nice_date(c_.get("date"))
                elif d.get("date") and nice_date(d["date"]):
                    d["date"] = nice_date(d["date"])
                if is_news(c_):
                    d["excerpt"] = True
            tidy(d, "source")
            d.pop("file", None); d.pop("image", None)
        elif k == "behindtext" or (reveal_style(k, d) == "depth" and (d.get("image") or d.get("images"))):
            p = d.get("image") or _pic_path((d.get("images") or [None])[0])
            f_ = find_file(project, p)
            if not d.get("source") and not d.get("credit"):
                d["credit"] = cred_line(p)
            if d.get("focus") is None and focus_of(None, p) is not None:
                d["focus"] = focus_of(None, p)
            lay = d.get("_layer") or (subject_layer(f_, find_file(project, d.get("cut")) if d.get("cut") else None, log) if f_ else None)
            st = stage(p)
            d["img"] = st
            if size_of(st):
                d["w"], d["h"] = size_of(st)
            if lay:
                d["cut_staged"] = stage(lay)
            if k == "behindtext" and not d.get("box"):
                d["box"] = behind_layout(d.get("text"), d.get("side", "center"), d.get("text_y"))
            tidy(d, "credit", "source")
            for key in ("image", "images", "cut"):
                d.pop(key, None)
        elif k == "reveal" or (k == "latetitle" and reveal_style(k, d)):
            raw = ([d["image"]] if d.get("image") else []) + list(d.get("images") or [])
            media, creds = [], []
            for x in raw:
                p = _pic_path(x)
                m = {"img": stage(p)}
                if isinstance(x, dict):
                    m.update({kk: x[kk] for kk in ("focus", "label") if x.get(kk) is not None})
                if m.get("focus") is None and focus_of(x, p) is not None:
                    m["focus"] = focus_of(x, p)
                if size_of(m["img"]):
                    m["w"], m["h"] = size_of(m["img"])
                media.append(m); creds.append(cred_line(p) or "")
            d["media"] = media
            if media and not d.get("source"):
                names_ = list(dict.fromkeys(str(c).split(",")[0].strip() for c in creds if c))
                d["credit"] = run_credit([cred_of(_pic_path(x)) for x in raw], "") or "; ".join(names_[:3])
            tidy(d, "credit", "source")
            d.pop("image", None); d.pop("images", None)
        elif k == "burst":
            raw_ = d.get("pictures", [])
            pics = [x.get("file") if isinstance(x, dict) else x for x in raw_]
            d["credits"] = [item_credit(x, p, d) for x, p in zip(raw_, pics)]
            # ONE credit for the run (rule 5.4.5): a picture that is up for half a second cannot carry its own
            d["credit_run"] = run_credit([cred_of(p) for p in pics], d.get("source") or "")
            run_mode(s, d, pics)
            fo_ = [focus_of(x, p) for x, p in zip(raw_, pics)]
            if any(v is not None for v in fo_) and not d.get("focuses"):
                d["focuses"] = fo_
            d["pictures"] = [stage(p) for p in pics]
            d["sizes"] = [size_of(st_) for st_ in d["pictures"]]
            tidy(d, "source")
        elif k in ("answerburst", "castcard", "listword", "mastmontage", "flashrun", "assemble"):
            raw = d.get("pictures") or d.get("items") or d.get("pieces") or []
            media, creds = [], []
            for x in raw:
                p = _pic_path(x)
                m = {"video" if str(p).lower().endswith(VIDEO_EXT) else "img": stage(p)}
                if isinstance(x, dict):
                    m.update({kk: x[kk] for kk in ("start", "focus", "date", "label", "word") if x.get(kk) is not None})
                if m.get("img"):
                    if m.get("focus") is None and focus_of(x, p) is not None:
                        m["focus"] = focus_of(x, p)
                    if size_of(m["img"]):
                        m["w"], m["h"] = size_of(m["img"])
                creds.append(item_credit(x, p, d))
                media.append(m)
            d["media"], d["credits"] = media, creds
            d["credit_run"] = run_credit([cred_of(_pic_path(x)) for x in raw], d.get("source") or "")
            if k != "assemble":
                run_mode(s, d, [_pic_path(x) for x in raw])
            tidy(d, "source")
            d.pop("pictures", None); d.pop("items", None); d.pop("pieces", None)
            if k == "assemble":
                if d.get("image"):
                    creds = creds + [cred_line(d["image"]) or d.get("source") or ""]
                    d["image_staged"] = stage(d["image"]); d.pop("image", None)
                # the pieces were all shown and credited earlier in the video; here their sources share one line
                names_ = list(dict.fromkeys(str(c).split(",")[0].strip() for c in creds if c))
                d["source_line"] = d.get("source") or "; ".join(names_[:4]) + (" and others" if len(names_) > 4 else "")
        elif k == "statement":
            p = d.get("image") or d.get("file")
            if p:
                d["media"] = {"video" if str(p).lower().endswith(VIDEO_EXT) else "img": stage(p), **({"start": d["start"]} if d.get("start") else {}), **({"focus": d["focus"]} if d.get("focus") else {})}
                if d["media"].get("img"):
                    if d["media"].get("focus") is None and focus_of(None, p) is not None:
                        d["media"]["focus"] = focus_of(None, p)
                    if size_of(d["media"]["img"]):
                        d["media"]["w"], d["media"]["h"] = size_of(d["media"]["img"])
                # the picture's own credit file wins over a hand-written "Photos: ..." line; a source that names
                # something else (a transcript page for a quoted line) stays as the one line on screen
                if not d.get("credit") and (not d.get("source") or re.match(r"\s*photos?\b", str(d["source"]), re.I)):
                    d["credit"] = cred_line(p) or clean_source(d.get("source") or "")
            tidy(d, "credit", "source")
            d.pop("image", None)
        elif k == "chorus":
            for q in d.get("quotes") or []:
                if q.get("portrait"):
                    q["portrait"] = stage(q["portrait"])
        elif k == "evidenceboard":
            for it in d.get("items") or []:
                it["type"] = _board_type(it)
                if it.get("file"):
                    it["video" if str(it["file"]).lower().endswith(VIDEO_EXT) else "img"] = stage(it["file"])
                    if not it.get("caption") and it["type"] == "photo":
                        it["caption"] = fit_words(short_creator(cred_of(it["file"]) or {}), 34)
            tidy(d, "source")
        elif k == "headline":
            for h in (d.get("items") or [d]):
                if h.get("image"):
                    h["image"] = stage(h["image"])
                    if size_of(h["image"]):
                        h["w"], h["h"] = size_of(h["image"])
        elif k == "page":
            p = d.get("image") or (d.get("images") or [None])[0]
            f = find_file(project, p)
            if f:
                d["w"], d["h"] = Image.open(f).size
                page_extras(d, f)
            d["image"] = stage(p)
            d.pop("images", None)
            tidy(d, "source")
        elif k == "cutoutcard":
            if d.get("image"):
                # the picture's own credit file wins; a hand-written credit is cleaned (no URL, never cut inside a word)
                d["credit"] = cred_line(d["image"]) or clean_source(d.get("credit") or d.get("source") or "")
                d["img"] = stage(d["image"], cut=d.get("cut", True) and d.get("style") != "badge")
        elif k == "quotecard":
            if d.get("portrait"):
                d["portrait"] = stage(d["portrait"], cut=True)
        elif k == "postcard":
            for key in ("image", "avatar"):
                if d.get(key):
                    d[key] = stage(d[key])
        elif k in ("chaptercard", "turncard"):
            if d.get("image"):
                if not d.get("credit") and not d.get("source"):
                    d["credit"] = cred_line(d["image"])
                tidy(d, "credit", "source")
                st_ = stage(d["image"])
                if str(d["image"]).lower().endswith(VIDEO_EXT):
                    d["video"] = st_; d.pop("image", None)
                else:
                    d["image"] = st_
        elif k == "endcard" and d.get("next_image"):
            d["next_image"] = stage(d["next_image"])
        elif k == "latetitle":
            if d.get("art"):
                d["art"] = stage(d["art"])
            # the title card is the thumbnail, assembled live: the print thumbnail's own layers (tools/thumb_studio.py
            # keeps them in remotion/public/jobs/thumb_<slug>/ and the design in output/THUMBS.json)
            th = Path(project) / "output" / "THUMBS.json"
            if d.get("animate", True) and not d.get("thumb") and th.exists():
                try:
                    tp = json.loads(th.read_text())[0]["props"]
                    if all((RM / "public" / tp[x]).exists() for x in ("subject", "subjectPlain", "photo", "proof") if tp.get(x)):
                        d["thumb"] = tp
                except Exception as e:
                    log(f"long: the thumbnail layers could not be read for the title card ({e}); using the flat artwork")
        for nd in (d.get("nodes") or []) + (d.get("events") or []):
            if isinstance(nd, dict) and nd.get("img"):
                nd["img"] = stage(nd["img"])
        if k == "bignumber" and d.get("image"):   # "style": "inpicture": the number sits over a dimmed real photo
            p = d.pop("image")
            d["media"] = {"img": stage(p), **({"focus": d["focus"]} if d.get("focus") is not None else {})}
            if d["media"].get("focus") is None and focus_of(None, p) is not None:
                d["media"]["focus"] = focus_of(None, p)
            if size_of(d["media"]["img"]):
                d["media"]["w"], d["media"]["h"] = size_of(d["media"]["img"])
            if not d.get("credit"):
                d["credit"] = cred_line(p)
            tidy(d, "credit")
        if k in ("quotecard", "bignumber", "barchart", "nodes", "timeline2", "map", "seatchart", "postcard", "wordcard", "castcard"):
            tidy(d, "source")
        if k == "quotecard" and d.get("year") and re.search(r"\b(19|20)\d\d\b", str(d.get("source") or "")):
            d.pop("year")   # the date is printed once (rule 6.3.4): the source line already carries it
    return credits


def page_extras(d, f):
    """What a page needs to be readable (rules 6.1 and 6.2), filled from the capture's own notes beside the picture:
    a web capture kept under headlines/ is shown as a headline (large, with its outlet tag); a marked passage whose
    words are known (the "matches" of tools/capture_page.py) gets them as `lifts`, so the engine can typeset the
    sentence when the page's own line would be too small to read. A script may give `"lift": "exact words"` itself."""
    f = Path(f)
    c = credit_of(f) or {}
    if d.get("as") is None and ("headlines" in f.parts or c.get("host")):
        d["as"] = "headline"
        if not d.get("outlet"):
            d["outlet"] = d.get("source") or c.get("site") or c.get("host")
    if d.get("lift") or d.get("lifts") or not d.get("highlights"):
        return
    try:
        y0, band, parent = 0.0, 1.0, c
        if c.get("crop_of"):
            parent = credit_of(f.parent.parent / c["crop_of"]) or credit_of(f.parent / c["crop_of"]) or {}
            H = float((parent.get("image") or {}).get("h") or 0)
            if not H:
                return
            y0, band = float(c.get("y0_px", 0)) / H, float(c.get("height_px", H)) / H
        lifts = []
        for m in parent.get("matches") or []:
            hit = []
            for ln in m.get("lines") or []:
                fr = ln.get("frac") or {}
                cx, cy = fr.get("x", 0) + fr.get("w", 0) / 2, (fr.get("y", 0) + fr.get("h", 0) / 2 - y0) / band
                hit += [i for i, h in enumerate(d["highlights"]) if h.get("box") and h["box"][0] - 0.01 <= cx <= h["box"][0] + h["box"][2] + 0.01 and h["box"][1] - 0.004 <= cy <= h["box"][1] + h["box"][3] + 0.004]
            if hit and m.get("text"):
                lifts.append({"text": re.sub(r"\s+", " ", m["text"]).strip(), "hl": sorted(set(hit))})
        if lifts:
            d["lifts"] = sorted(lifts, key=lambda x: x["hl"][0])
    except Exception:
        pass


def missing_sources(shots):
    out = []
    for s in shots:
        k, d = s["kind"], s["data"]
        bd_ = d.get("backdrop") if isinstance(d.get("backdrop"), dict) else None
        if bd_ and not (bd_.get("source") or d.get("_backdrop_credit")):   # a backdrop is a real picture: it needs a credit
            out.append(f"{k} at {s['start']:.1f} s: its backdrop has no credit (give \"source\" inside \"backdrop\" or a credit file beside the picture)")
        if k == "calendar" and not (d.get("source") or d.get("credit")):
            out.append(f"calendar at {s['start']:.1f} s has no source line")
        if k not in NEEDS_SOURCE:
            continue
        if k == "chorus":
            for q in d.get("quotes") or []:
                if not (q.get("speaker") and q.get("source") and (q.get("date") or q.get("year"))):
                    out.append(f"chorus at {s['start']:.1f} s: the quote by {q.get('speaker') or '?'} needs speaker, source and date")
            continue
        if k in ("statement", "listword") and not (d.get("media") or d.get("image") or d.get("pictures")):
            continue  # no picture, nothing to credit
        if k == "reveal":
            if (d.get("media") or d.get("image") or d.get("images") or d.get("img")) and not (d.get("source") or d.get("credit") or d.get("_has_credit")):
                out.append(f"reveal at {s['start']:.1f} s: its pictures have no source (give \"source\" or credit files beside the pictures)")
            continue
        if k == "assemble":
            if (d.get("media") or d.get("pieces") or d.get("image_staged") or d.get("image")) and not (d.get("source") or d.get("source_line") or all(d.get("credits") or [False])):
                out.append(f"assemble at {s['start']:.1f} s: its pieces have no source (give \"source\" or credit files beside the pictures)")
            continue
        items = d.get("items") if k == "headline" and d.get("items") else [d]
        for it in items:
            src = it.get("source") or it.get("outlet") or it.get("masthead") or it.get("credit") or (it.get("handle") if k == "postcard" else None) \
                or (it.get("_has_credit") if k in ("bleed", "behindtext", "markcard") else None) \
                or (all(d.get("credits") or [False]) if k in PICTURE_RUNS else None)
            if not src:
                out.append(f"{k} at {s['start']:.1f} s has no source line")
            if (k in ("clipwindow", "headline", "postcard") or (k == "bleed" and (it.get("video") or str(it.get("_path", "")).lower().endswith(VIDEO_EXT)) and not it.get("_has_credit"))) and src and not (it.get("date") or it.get("year")):
                out.append(f"{k} at {s['start']:.1f} s has a source but no date")
    return out


def caption_off(shots, words):
    """Time windows [start, end] in which the caption is not drawn (rule 11.1.7): the title card, and every shot whose
    own large text carries the words the narrator is saying (statement, quote, word card, chorus). The .srt file
    still holds every word."""
    out = []
    for s in shots:
        k, d = s["kind"], s["data"]
        if is_title(s) or k in ("endcard", "reveal"):
            out.append([round(s["start"], 2), round(s["end"], 2)]); continue
        if k == "statement":
            text = " ".join(d.get("parts") or []) or d.get("text")
        elif k == "quotecard":
            text = d.get("text")
        elif k == "wordcard":
            text = d.get("text")
        elif k == "chorus":
            text = " ".join(q.get("text") or "" for q in d.get("quotes") or [])
        elif k == "chapterlist":
            text = " ".join(str(x) for x in d.get("items") or [])
        elif k == "bleed" and d.get("text"):
            text = d.get("text")
        else:
            continue
        shown = [x for x in (_norm(w) for w in re.split(r"\s+", str(text or ""))) if x]
        if not shown:
            continue
        said = [x for x in (_norm(w["w"]) for w in words if s["start"] - 0.15 <= w["s"] < s["end"]) if x]
        if not said:
            continue
        on = set(shown)
        if sum(1 for w in said if w in on) / len(said) >= 0.6:
            out.append([round(s["start"], 2), round(s["end"], 2)])
    merged = []
    for a, b in sorted(out):
        if merged and a <= merged[-1][1] + 0.05:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return merged


def fmt_ts(sec):
    sec = int(sec); return f"{sec // 60}:{sec % 60:02d}"


def fit_sources(desc, sources, limit=4900):
    """The description lines with as many "Sources:" links as fit in `limit` characters (YouTube's own limit is 5,000).
    When some must go, official records (.gov, .edu, .mil, un.org) stay first (rule 8.2.7: primary sources first).
    Returns (lines, number of different sources left out)."""
    links = [f"- {x}" for x in dict.fromkeys(str(x) for x in sources)]
    at = desc.index("Sources:") + 1
    head, tail = desc[:at], desc[at + len(sources):]
    if len("\n".join(head + links + tail)) <= limit:
        return head + links + tail, 0
    head[-1] = "Main sources:"
    primary = re.compile(r"https?://(?:[\w-]+\.)*(?:gov|edu|mil|gov\.uk|un\.org)(?:[/:]|$)")
    keep, room = [], limit - len("\n".join(head + tail))
    for x in sorted(links, key=lambda x: not primary.search(x)):
        if len(x) + 1 <= room:
            keep.append(x); room -= len(x) + 1
    return head + keep + tail, len(links) - len(keep)


def tidy_srt(path):
    """Letters the voice reads one by one stand together in the subtitles: "a C" / "I A plan." becomes "a" / "CIA plan."."""
    cues = [c.split("\n") for c in Path(path).read_text(encoding="utf-8").strip().split("\n\n")]
    for a, b in zip(cues, cues[1:]):
        if len(a) < 3 or len(b) < 3 or not re.match(r"[A-Z](['’]s)?[.,?!:;]*(\s|$)", b[2]):
            continue
        while (m := re.search(r"^(.+) ([A-Z])$", a[-1])):
            a[-1], b[2] = m.group(1), f"{m.group(2)} {b[2]}"
    out = "\n\n".join("\n".join(c[:2] + [re.sub(r"\b[A-Z](?: [A-Z]\b)+", lambda m: m.group(0).replace(" ", ""), x) for x in c[2:]]) for c in cues)
    Path(path).write_text(out + "\n", encoding="utf-8")


def fill_clip(d, path, shot, log, floor=0.5):
    """A clip shorter than its shot would stand still on its last frame (review of 31 December 2026: 45 places in one film).
    Scenery is slowed to fill the shot, never below `floor`; a clip with its own sound, or one marked "real_speed" (a person
    speaking), keeps its speed. What is still too short is named in the log: cut a longer clip or add a picture."""
    if d.get("rate"):
        return
    if not path or not Path(path).exists():
        return
    have = probe(path)[0] - float(d.get("start") or 0) - 0.05
    need = shot["end"] - shot["start"] + 0.27     # the next shot arrives over this one
    if have >= need or have <= 0:
        return
    rate = 1.0 if d.get("own_audio") or d.get("real_speed") else max(floor, have / need)
    if rate < 1:
        d["rate"] = round(rate, 3)
    short = need - have / rate
    if short > 0.2:
        log(f"long: CLIP RUNS OUT at {shot['start']:.1f} s: {Path(path).name} stands still for {short:.1f} s")


def build_long(project, script, cfg, preview=False, log=print):
    global VOICE_LINE, HOW_MADE_LINE, SETTINGS_SYNTHETIC
    import tts as _t
    _own = _t.owner_voice()
    if _own and cfg.get("voice") == _own["voice"]:   # an AI version of the owner's own voice: said plainly, no name (rule 8.9)
        VOICE_LINE = _own.get("line") or "The narrator is an AI version of the channel owner's own voice, made with their permission."
        HOW_MADE_LINE = VOICE_LINE + " Script researched and written for this channel. Pictures, clips and documents are real and credited; nothing shown is AI-generated."
        SETTINGS_SYNTHETIC = "Altered or synthetic content: No (real material, unaltered; the narrator is an AI version of the channel owner's own voice, made with their permission; no other real person is made to say anything)"
    elif script.get("voice_for_this_video"):   # a made-up synthetic narrator for this video: the sheets must say so (rule 8.9)
        VOICE_LINE = "Narration: a synthetic narrator voice (text-to-speech). It is a made-up voice, not the voice of any real person."
        HOW_MADE_LINE = VOICE_LINE + " Script researched and written for this channel. Pictures, clips and documents are real and credited; nothing shown is AI-generated."
        SETTINGS_SYNTHETIC = "Altered or synthetic content: No (real material, unaltered; the narrator is a made-up synthetic voice, no real person is made to say anything)"
    import render, tts
    project = Path(project); slug = project.name
    part = script["long"]; scenes = json.loads(json.dumps(part["scenes"]))
    import longform_opening
    scenes = longform_opening.expand(scenes)  # an opening engine spec becomes ordinary opening scenes
    if preview:
        keep, words = [], 0
        for sc in scenes:
            keep.append(sc); words += len((sc.get("narration") or "").split())
            if words > 150:
                break
        scenes = keep
    work = project / "work" / "long"; work.mkdir(parents=True, exist_ok=True)
    out = project / "output"; out.mkdir(exist_ok=True)
    sfx_ = "_preview" if preview or "--frames" in sys.argv else ""
    voice = cfg["voice"]
    problems = gather_files(project, scenes, log)
    if problems:
        raise SystemExit("Real material is missing (nothing is searched or AI-generated on this channel):\n  - " + "\n  - ".join(problems))
    wav, timeline = narrate(scenes, voice, work, log)
    if voice.startswith("cb:") and timeline.get("engine") not in ("chatterbox", None) and "--frames" not in sys.argv:
        raise SystemExit("[voice lock] Chatterbox failed, so the voice would differ from the channel's other videos. Fix Chatterbox (./setup.sh) and run again.")
    dur = timeline["duration"]
    op_end = opening_end_of(scenes, timeline)
    vrep = tts.voice_report(timeline, op_end)
    log(f"long: narration {dur / 60:.2f} min, {vrep['wpm_talking']} wpm while talking, {vrep['voice_free_s_per_min_body']} s voice-free a minute, longest run {vrep['longest_run_without_1_5s_gap']} s")
    look = script.get("look") or part.get("look") or {}
    shots = plan_shots(scenes, timeline, look)
    look = look_with_reveal(look, shots)
    plan = check_plan(shots, dur, op_end, opening_report(scenes, timeline, shots), look=look, slug=slug)
    src_problems = missing_sources(shots)
    strict = os.environ.get("LONGFORM_STRICT", "1") == "1" and not preview
    for f in vrep["fails"] + plan["fails"] + src_problems:
        log(f"long: CHECK FAILED: {f}")
    for w in vrep["warnings"] + plan["warnings"]:
        log(f"long: note: {w}")
    report = {"voice": vrep, "plan": plan, "missing_sources": src_problems}
    (out / f"LONGFORM_CHECKS{sfx_}.json").write_text(json.dumps(report, indent=1))
    if strict and (vrep["fails"] or plan["fails"] or src_problems):
        raise SystemExit("Your Channel checks failed before the render (see output/LONGFORM_CHECKS.json). Narration is cached; fix script.json and run again.")
    # ---- media, sound, props
    job = RM / "public" / "jobs" / slug
    if job.exists():
        shutil.rmtree(job)
    job.mkdir(parents=True)
    credits = stage_media(project, shots, job, slug, log)
    import footage
    for c in credits:  # every real item shown is listed in the project's source file (AVOID_BRIEF check 12)
        footage.log_source(project, c, 'clip' if str(c.get('media_url') or '').lower().endswith(VIDEO_EXT) else 'picture or page')
    model = (script.get("music") or {}).get("model") or ("chaptered" if any(sc.get("chapter") for sc in scenes) and dur > 900 else "collage")
    t_cues = {sc["id"]: [tl["start"], tl["voice_end"]] for sc, tl in zip(scenes, timeline["scenes"]) if sc.get("section") == "opening"} if part.get("trailer_component") and op_end > 2 else None
    arep = mix_audio(wav, timeline, shots, scenes, job / "audio.m4a", work, trailer_cues=t_cues, model=model, seed=int(hashlib.md5(slug.encode()).hexdigest()[:6], 16) % 9973, log=log, style=(script.get("music") or {}).get("style"), plan=script.get("music"))
    report["sound"] = arep
    log(f"long: sound: music lift {arep['music_lift_body_db']} dB in the body, {arep['gaps_filled_by_clip_sound']} of {arep['gaps_over_1_2s']} gaps carry clip sound, {arep['effects']} effects")
    (out / f"LONGFORM_CHECKS{sfx_}.json").write_text(json.dumps(report, indent=1))
    words = [w for sc in timeline["scenes"] for w in sc["words"]]
    chunks = render.caption_chunks(words, "long")
    if script.get("screen_captions") is False:      # a trailer shows one main text at a time (owner, 25 Dec 2026); the .srt is still written
        chunks = []
    video = out / f"LONG_{slug}{sfx_}.mp4"
    render.Captions({"duration": dur, "scenes": [{"index": 0, "start": 0, "end": dur, "words": words}]}, "long", 1920, 1080).srt(video.with_suffix(".srt"))
    tidy_srt(video.with_suffix(".srt"))
    # a video that closes on its end card (channel mark, like / share / subscribe) needs no second logo after it
    ends_on_card = bool(shots) and shots[-1]["kind"] == "endcard"
    end_logo = round(dur, 2) if part.get("end_logo", not ends_on_card) else None
    total = dur + (END_LOGO_S if end_logo is not None else 0)
    clean = [{k: v for k, v in s.items() if k in ("start", "end", "kind", "at", "label", "cut", "section", "tr")} | {"data": {k: v for k, v in s["data"].items() if not k.startswith("_")}} for s in shots]
    props = {"fps": FPS, "width": 1920, "height": 1080, "duration": round(total, 3), "audio": f"jobs/{slug}/audio.m4a",
             "title": part.get("title") or script["title"], "theme": look, "brandTheme": cfg.get("theme", "news"),
             "shots": clean, "captions": chunks, "bugFrom": round(op_end, 2), "endLogoAt": end_logo}
    if part.get("trailer_component") and op_end > 2:   # a hand-written trailer (docs/TRAILER.md) covers the opening, timed by the real narration
        props["trailer"] = {"component": part["trailer_component"], "total": round(op_end, 3),
                            "cues": t_cues}
        props["captions"] = [c for c in chunks if c.get("start", c.get("s", 0)) >= op_end - 0.05]
    off = caption_off(shots, words)
    if off:
        props["noCaptions"] = off
    # the SOUND fades over the last 1.5 s (mix_audio); the picture stays (YouTube's end-screen elements lie on it).
    # LongformVideo takes "fadeOut" (seconds) if a picture fade is ever wanted.
    if ends_on_card:
        props["bugTo"] = round(shots[-1]["start"], 2)  # the corner mark leaves as the big mark of the end card arrives
    if not sfx_ and not script.get("test_only") and not os.environ.get("PROPS_ONLY"):
        log_look(slug, look)  # the look this video was made with (research/longform_themes_used.md)
    (work / "remotion_props.json").write_text(json.dumps(props))
    (work / "longform_plan.json").write_text(json.dumps({"duration": dur, "opening_end": op_end, "shots": [{k: v for k, v in s.items() if k != "data"} | {"own_audio": bool(s["data"].get("own_audio"))} for s in shots], "checks": report}, indent=1))
    log(f"long: Remotion render LongformVideo ({len(shots)} shots, {plan['new_items_per_min']} new items a minute)")
    if os.environ.get("PROPS_ONLY"):
        log("long: PROPS_ONLY set, skipping the render")
    else:
        cmd = ["npx", "remotion", "render", "src/index.ts", "LongformVideo", str(video.resolve()), f"--props={work / 'remotion_props.json'}", "--log=error",
               f"--timeout={os.environ.get('RENDER_TIMEOUT', '120000')}", f"--concurrency={os.environ.get('REMOTION_CONCURRENCY', '4')}"]
        seg_s = float(os.environ.get("LONGFORM_SEGMENT_S", "180"))
        if "--frames" in sys.argv:
            cmd.append("--frames=" + sys.argv[sys.argv.index("--frames") + 1])
        if "--frames" not in sys.argv and seg_s > 0 and total > seg_s * 1.5:  # long video: segments with resume (tools/longform_render.py)
            import longform_render
            longform_render.render_segments("LongformVideo", video, work / "remotion_props.json", int(np.ceil(props["duration"] * FPS)), FPS, job / "audio.m4a",
                                          work / "segments", seconds=seg_s, log=lambda m: log(f"long: {m}"))
        elif subprocess.run(cmd, cwd=RM).returncode != 0:
            raise RuntimeError("Remotion render failed")
        if not os.environ.get("KEEP_JOB"):
            shutil.rmtree(job, ignore_errors=True)
    # ---- metadata
    title = part.get("title") or script["title"]
    desc = [part.get("description") or script.get("description", ""), ""]
    chap = [(tl["start"], sc["chapter"]) for sc, tl in zip(scenes, timeline["scenes"]) if sc.get("chapter")]
    if chap and chap[0][0] > 10:
        chap.insert(0, (0, "Opening"))
    if len(chap) >= 3:
        desc += ["Chapters:"] + [f"{fmt_ts(t)} {c}" for t, c in chap] + [""]
    if script.get("sources"):
        desc += ["Sources:"] + [f"- {s}" for s in script["sources"]] + [""]
    full = credits_full(credits)
    if full:
        # One line per licence with the makers' names keeps the description under YouTube's 5,000 characters.
        # The full list with titles and links is output/CREDITS_LONG_<slug>.txt (for the pinned comment).
        desc += ["Pictures, clips and documents are real and credited on screen (photos via Wikimedia Commons; pictures are cropped and graded):"] + \
                credits_compact(credits) + ["Full credits with titles and links are posted in the comments.", ""]
    (out / f"CREDITS_LONG_{slug}{sfx_}.txt").write_text("\n".join(full) + "\n")
    desc += music_credit_lines(script) + [HOW_MADE_LINE, ""]
    tags = sheet_tags(script, part, title)
    if not (part.get("tags") or script.get("tags") or script.get("keywords")):
        log(f"long: no \"tags\" in the script; TAGS built from the title and chapters: {tags}. Rule 8.5 wants the misspelled names first: add \"tags\" to script.json.")
    hts = sheet_hashtags(part.get("hashtags") or script.get("hashtags") or [], tags)   # the person or company, the topic, the channel (rule 8.6)
    desc.append(" ".join(hts))
    if script.get("sources"):
        desc, cut = fit_sources(desc, script["sources"])
        if cut:
            full_src = out / f"SOURCES_LONG_{slug}{sfx_}.txt"
            full_src.write_text("\n".join(dict.fromkeys(str(x) for x in script["sources"])) + "\n")
            log(f"long: note: {cut} source links left out of the description to stay under 5,000 characters; the full list is output/{full_src.name}")
    thumb = out / "thumbnail_long.png"
    meta = {"title": title, "description": "\n".join(desc).strip(), "tags": tags, "category": cfg.get("category", "Education"), "made_for_kids": False,
            "altered_or_synthetic_content": bool(part.get("synthetic_disclosure", False)), "ai_images_used": 0, "video_file": video.name,
            "thumbnail": thumb.name if thumb.exists() else "", "captions": video.with_suffix(".srt").name, "duration_sec": total,
            "pinned_comment": part.get("pinned_comment") or ((script.get("pinned_question") or "What did we miss? Tell us below.") + "\n\nFull picture and clip credits, with titles and links, are in the replies to this comment."), "channel": cfg.get("channel_key"), "playlist": (cfg.get("playlists") or {}).get(script.get("playlist_key", "")),
            "hashtags": [h.lstrip("#") for h in hts], "publish_at": part.get("publish_at", ""), "publish_at_note": part.get("publish_at_note", "")}
    es_ = next((s for s in reversed(shots) if s["kind"] == "endcard" and s["data"].get("end_screen")), None)
    if es_:   # where the uploader places YouTube's end-screen elements (fractions of the frame; the only clickable "link")
        meta["end_screen"] = {**es_["data"]["end_screen"], "from_s": round(es_["start"], 2), "to_s": round(total, 2), "next_title": es_["data"].get("next_title", ""),
                              "note": "YouTube end screen: a video element over video_element and a subscribe element over subscribe_element, from from_s to to_s (5 to 20 s, inside the last 20 s)."}
    (out / f"UPLOAD_LONG_{slug}{sfx_}.json").write_text(json.dumps(meta, indent=2))
    (out / f"UPLOAD_LONG_{slug}{sfx_}.txt").write_text(f"TITLE:\n{title}\n\nDESCRIPTION:\n{meta['description']}\n\nTAGS:\n{', '.join(tags)}\n\nPINNED COMMENT:\n{meta['pinned_comment']}\n\n"
                                                       f"SETTINGS: Category {meta['category']} | Language English | Not made for kids | {SETTINGS_SYNTHETIC} | Licence standard | Captions: upload {meta['captions']}\n")
    return video, meta


def _cli(argv):
    """python tools/longform.py themes                 list the themes with their colours and check their contrast
    python tools/longform.py look projects/<slug>      pick the look for a new video (differs from the last ones); prints script.look
    python tools/longform.py used                      the log of looks used"""
    if not argv or argv[0] not in ("themes", "look", "used"):
        sys.exit(_cli.__doc__)
    if argv[0] == "themes":
        for n, t in themes().items():
            print(f"{n:14s} paper {t['paper']:5s} {t['bg']}  ink {t['ink']}  accent1 {t['accent1']}  highlight {t['accent2']}  highlight text {t['hiText']}  charts {' '.join(t['chart'])}")
        bad = theme_contrast()
        print("contrast: all themes pass" if not bad else "contrast FAILS:\n  " + "\n  ".join(bad))
        return 1 if bad else 0
    if argv[0] == "used":
        for r in looks_used():
            print(r)
        return 0
    slug = Path(argv[1]).name if len(argv) > 1 else ""
    lk = pick_look(slug)
    print(json.dumps({"look": lk}, indent=1))
    print(f"Put this in script.json as \"look\" (window and any explicit colour may be added beside it). Last looks: {[r['theme'] for r in looks_used()][-2:]}")
    return 0


if __name__ == "__main__":
    sys.exit(_cli(sys.argv[1:]))
