#!/usr/bin/env python3
"""Community posts for a long video: make the images, check the draft, write the sheet the owner posts from.

  .venv/bin/python tools/community_post.py images projects/<slug> --kind teaser [--at 12.5,48,131] [--use output/thumb_a.jpg] [--label "FRIDAY"] [--focus 0.5,0.4]
  .venv/bin/python tools/community_post.py check  projects/<slug> --kind teaser|launch|poll
  .venv/bin/python tools/community_post.py posted projects/<slug> --kind teaser        the owner posted it: write it in the log
  .venv/bin/python tools/community_post.py week                                         posts logged in the last 7 days

The words are written by the /community-post skill into projects/<slug>/post/<kind>.json:
  {"text": "...", "images": ["post/teaser_1.jpg"], "poll": ["option", "option"], "link_video": false, "post_when": "2 days before the video"}

A teaser is an IMAGE post: 3 to 5 finished square pictures made by tools/post_images.py (post/teaser_images/01.jpg ...),
with at most one short line of caption in "text". There is no text-only teaser: if the images are missing, check fails.

images  Plain squares (1080 x 1080) cut from the project's OWN finished video (--at seconds) or its own thumbnails (--use),
        for source pictures. --label prints one small word (a day, "NEW") in the corner.
check   Rule 10.10 as pass or fail: the story passed its fact check; the week's post count; caption or text length and
        hashtags; no question about a person's guilt; for a teaser every check of tools/post_images.py; poll options.
        Writes post/POST_<kind>.md, the sheet with the pictures to attach in order, the caption and the steps in YouTube Studio.
Nothing here posts anything. Posts are made by the owner (rule 10.10.7).
"""
import argparse, datetime as dt, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG = ROOT / "research/posts/log.json"
LIMITS = {"images_max": 5, "image_mb_max": 16, "poll_text_chars": 65, "poll_options": (2, 4), "words_max": 60, "caption_words_max": 20, "hashtags_max": 2, "per_video": {"teaser": 1, "launch": 1}, "per_week": 3}
GUILT = re.compile(r"\b(guilty|innocent|deserve[sd]?|should (he|she|they) (be|go|resign|pay)|is (he|she) (lying|a criminal|corrupt)|who is to blame)\b", re.I)
FONTS = ["/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]


def log():
    return json.loads(LOG.read_text()) if LOG.exists() else []


def this_week():
    cut = (dt.datetime.now() - dt.timedelta(days=7)).isoformat()
    return [r for r in log() if r["at"] >= cut]


def own_file(project, f):
    """A picture may come only from this project's output/ or post/ folder."""
    p = (project / f).resolve()
    return p.exists() and any(str(p).startswith(str((project / d).resolve())) for d in ("output", "post"))


def cmd_images(a):
    from PIL import Image, ImageDraw, ImageFont
    project = Path(a.project).resolve(); post = project / "post"; post.mkdir(exist_ok=True)
    fx, fy = map(float, a.focus.split(",")); srcs = []
    if a.at:
        vids = sorted((project / "output").glob("LONG_*.mp4"), key=lambda p: p.stat().st_mtime)
        if not vids:
            sys.exit("no finished video in output/ (LONG_*.mp4): use --use with the project's own thumbnails instead")
        for k, t in enumerate(a.at.split(",")):
            f = post / f"_frame_{k}.png"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", t.strip(), "-i", str(vids[-1]), "-frames:v", "1", str(f)], check=True); srcs.append(f)
    for u in a.use or []:
        if not own_file(project, u):
            sys.exit(f"{u} is not inside this project's output/ or post/ folder. Only the video's own stills and thumbnails go in a post (rule 10.10.6).")
        srcs.append(project / u)
    if not srcs:
        sys.exit("give --at seconds and/or --use files")
    if len(srcs) > LIMITS["images_max"]:
        sys.exit(f"at most {LIMITS['images_max']} pictures in one post")
    font_path = next((f for f in FONTS if Path(f).exists()), None)
    out = []
    for k, s in enumerate(srcs, 1):
        im = Image.open(s).convert("RGB"); side = min(im.size)
        x0 = min(max(0, round(im.width * fx - side / 2)), im.width - side); y0 = min(max(0, round(im.height * fy - side / 2)), im.height - side)
        im = im.crop((x0, y0, x0 + side, y0 + side)).resize((1080, 1080), Image.LANCZOS)
        if a.label and k == 1:
            d = ImageDraw.Draw(im); font = ImageFont.truetype(font_path, 54) if font_path else ImageFont.load_default()
            w = d.textlength(a.label, font=font); d.rectangle((48, 48, 48 + w + 44, 48 + 86), fill=(18, 18, 18)); d.text((70, 60), a.label, font=font, fill=(246, 241, 230))
        f = post / f"{a.kind}_{k}.jpg"; im.save(f, quality=92); out.append(str(f.relative_to(project)))
        if s.name.startswith("_frame_"):
            s.unlink()
    print("wrote", ", ".join(out), "\nput these names in post/%s.json under \"images\"" % a.kind)


def cmd_check(a):
    project = Path(a.project).resolve(); post = project / "post"; f = post / f"{a.kind}.json"
    if not f.exists():
        sys.exit(f"{f} is missing: the /community-post skill writes it")
    p = json.loads(f.read_text()); text = p.get("text", "").strip(); rows = []
    add = lambda ok, what, why="": rows.append(("PASS" if ok else "FAIL", what, why))
    fc = project / "FACT_CHECK.md"
    passed = fc.exists() and "PASS" in fc.read_text().upper()
    add(passed, "the story passed its fact check (10.10.4)", "" if passed else "FACT_CHECK.md must say PASS before any post about the story")
    done = [r for r in log() if r["project"] == project.name and r["kind"] == a.kind]
    add(a.kind == "poll" or not done, f"one {a.kind} post per video", f"already logged on {done[0]['at'][:10]}" if done else "")
    add(len(this_week()) < LIMITS["per_week"], f"under {LIMITS['per_week']} posts in 7 days (10.10.1)", f"{len(this_week())} logged")
    words = len(text.split()); image_post = a.kind == "teaser"
    if image_post:
        add(words <= LIMITS["caption_words_max"] and "\n" not in text, f"the caption is one line of {LIMITS['caption_words_max']} words or fewer, or empty (the images tell the story)", f"{words} words")
    else:
        add(0 < words <= LIMITS["words_max"], f"1 to {LIMITS['words_max']} words", f"{words} words")
    add(len(re.findall(r"#\w+", text)) <= LIMITS["hashtags_max"], f"at most {LIMITS['hashtags_max']} hashtags")
    add(not GUILT.search(text + " " + " ".join(p.get("poll", []))), "no question on a person's guilt, character or fate (10.10.2)")
    add(not re.search(r"https?://(?!(www\.)?youtu)", text), "no link except to the video itself")
    imgs = p.get("images", [])
    add(len(imgs) <= LIMITS["images_max"], f"at most {LIMITS['images_max']} pictures", f"{len(imgs)}")
    for i in imgs:
        ok = own_file(project, i); add(ok, f"{i} is this video's own still or thumbnail (10.10.6)")
        if ok:
            add((project / i).stat().st_size <= LIMITS["image_mb_max"] * 1024 * 1024, f"{i} is under {LIMITS['image_mb_max']} MB")
    if image_post:
        sys.path.insert(0, str(ROOT / "tools")); import post_images
        try:
            rows += post_images.check(project, a.kind)
        except SystemExit as e:
            add(False, "the image set is specified (post/teaser_cards.json) and built (tools/post_images.py build)", str(e))
        built = sorted(str(x.relative_to(project)) for x in (post / f"{a.kind}_images").glob("[0-9][0-9].jpg"))
        add(bool(built) and imgs == built, "the post's pictures are the finished image set, in order", f"{len(imgs)} listed, {len(built)} built")
    if a.kind == "poll":
        opts = p.get("poll", []); lo, hi = LIMITS["poll_options"]
        add(lo <= len(opts) <= hi, f"{lo} to {hi} poll options (10.10.2)", f"{len(opts)}")
        add(all(len(o) <= LIMITS["poll_text_chars"] for o in opts), f"each option {LIMITS['poll_text_chars']} characters or fewer")
    if a.kind == "teaser":
        add(not p.get("link_video"), "a teaser carries no video link (the video is not public yet)")
    for r in rows:
        print(f"  {r[0]:<5} {r[1]}" + (f"  ({r[2]})" if r[2] else ""))
    bad = [r for r in rows if r[0] == "FAIL"]
    sheet = [f"# Community post: {a.kind}  ({'READY' if not bad else 'NOT READY: ' + str(len(bad)) + ' check(s) failed'})", "",
             f"**When to post:** {p.get('post_when', 'see skills/community-post/SKILL.md')}", ""]
    if image_post:
        sheet += [f"**This is an image post: {len(imgs)} pictures, attached by you in the order below.** The pictures tell the story; the caption is one line or nothing.",
                  f"Look first: `{post / (a.kind + '_images') / 'contact_sheet.jpg'}`", ""]
    sheet += ["## Caption to paste (may be empty)" if image_post else "## Text to paste", "", "```", text, "```", ""]
    if imgs:
        sheet += ["## Pictures to attach, in this order", ""] + [f"{k}. `{project / i}`" for k, i in enumerate(imgs, 1)] + [""]
    if p.get("poll"):
        sheet += ["## Poll options", ""] + [f"- {o}" for o in p["poll"]] + [""]
    sheet += ["## How to post it (the owner does this)", "",
              "1. Open YouTube Studio, press Create, then Create post.", "2. Choose Image and attach the pictures in the order above (up to 10; the first one is what the feed shows). Paste the caption if there is one." if image_post else "2. Paste the text. Attach the pictures in order, or choose Poll and type the options.",
              "3. For a launch post, pick Video and choose the new video instead of pictures." if a.kind == "launch" else "3. Do not add a link: the video is not public yet." if a.kind == "teaser" else "3. Leave the poll open; do not reply to votes.",
              "4. To post later, press the arrow beside Post and choose Schedule post.",
              f"5. Afterwards run: `.venv/bin/python tools/community_post.py posted projects/{project.name} --kind {a.kind}`", "",
              "## Checks", ""] + [f"- {r[0]}: {r[1]}" + (f" ({r[2]})" if r[2] else "") for r in rows]
    (post / f"POST_{a.kind}.md").write_text("\n".join(sheet) + "\n")
    print(f"\n{'READY' if not bad else 'NOT READY'}: sheet written to {post / f'POST_{a.kind}.md'}")
    sys.exit(1 if bad else 0)


def cmd_posted(a):
    LOG.parent.mkdir(parents=True, exist_ok=True); rows = log()
    rows.append({"project": Path(a.project).resolve().name, "kind": a.kind, "at": dt.datetime.now().isoformat(timespec="seconds")})
    LOG.write_text(json.dumps(rows, indent=1)); print("logged;", len(this_week()), "post(s) in the last 7 days")


def cmd_week(a):
    for r in this_week():
        print(r["at"][:16], r["kind"], r["project"])
    print(len(this_week()), "post(s) in the last 7 days; the limit is", LIMITS["per_week"])


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0]); sub = ap.add_subparsers(dest="cmd", required=True)
    i = sub.add_parser("images"); i.add_argument("project"); i.add_argument("--kind", default="teaser", choices=["teaser", "launch", "poll"]); i.add_argument("--at"); i.add_argument("--use", action="append")
    i.add_argument("--label"); i.add_argument("--focus", default="0.5,0.5"); i.set_defaults(fn=cmd_images)
    for name, fn in (("check", cmd_check), ("posted", cmd_posted)):
        s = sub.add_parser(name); s.add_argument("project"); s.add_argument("--kind", required=True, choices=["teaser", "launch", "poll"]); s.set_defaults(fn=fn)
    sub.add_parser("week").set_defaults(fn=cmd_week)
    a = ap.parse_args(); a.fn(a)
