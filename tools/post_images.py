#!/usr/bin/env python3
"""Image posts: a post is a short swipe story of finished square pictures, not a block of text.

  .venv/bin/python tools/post_images.py build projects/<slug> --kind teaser [--out <folder>]
  .venv/bin/python tools/post_images.py check projects/<slug> --kind teaser [--out <folder>]

The /community-post skill writes projects/<slug>/post/<kind>_cards.json:
  {"caption": "one short line, or empty",
   "when": "FRIDAY 6 PM ET",                      a teaser's last image must carry these words
   "variation": "what differs from the last post: crop, print position, which image is on paper",
   "first_headline": {"ideas": ["A STUDIO WRITES|*TO A CHILD*", "... at least five in all ..."],   lines split with |
                      "pick": "SHE SAID NO|*TO A FILM STUDIO*",        must be image 1's headline, and one of the ideas
                      "stranger": "what a fresh reviewer said: why someone who knows nothing would stop and swipe"},
   "cards": [
     {"type": "photo", "photo": "post/src/desk.jpg", "focus": [0.5, 0.4], "zoom": 1.0, "tag": "DECEMBER 2000",
      "headline": ["A STUDIO WRITES", "TO A GIRL", "*AGED FIFTEEN*"], "line": "One sentence under the headline.",
      "credit": "Photo: Jane Doe, CC BY 2.0, via Wikimedia Commons",
      "print": {"photo": "post/src/letter.jpg", "side": "right", "tilt": -5}},          optional second photo, never over a face
     {"type": "paper", "headline": ["SHE SAID", "*NO*"], "line": "...", "strip": "post/src/desk.jpg", "swipe": true},
     {"type": "paper", "last": true, "headline": ["THE FULL STORY", "*FRIDAY 6 PM ET*"], "line": "..."}],
   "facts":  [{"card": 1, "says": "the studio wrote in December 2000", "source": "S2, FACT_CHECK row 14"}],
   "photos": [{"file": "post/src/desk.jpg", "title": "...", "author": "Jane Doe", "licence": "CC BY 2.0", "url": "https://..."}]}
In a headline, *stars* put the highlighter behind one phrase (one per image). "type": "photo" = the photo fills the frame
with a dark fade and the words bottom left. "type": "paper" = words on paper, with an optional torn photo strip along the bottom.

build  draws each card as a web page (the look comes from config/post_theme.json, overridden by config/post_theme.local.json)
       and photographs it with the headless Chrome that Remotion or Playwright already installed. It writes, into
       projects/<slug>/post/<kind>_images/ (or --out): 01.jpg ... (square), caption.txt, SOURCES.md, contact_sheet.jpg and
       phone_360.jpg / phone_240.jpg (the images at the size a phone shows them: LOOK at these before finishing).
check  pass or fail: 3 to 5 images; few words; one highlighter phrase; image 1's headline was picked from at least five written
       ideas and passed a stranger's "would I stop and swipe?" review; every fact has a source; every photo is a file inside
       the project with an author, a free licence and its address; the caption is one short line; a teaser's last image
       says when the video arrives; the finished files exist, are square, large enough and under YouTube's size limit.
Nothing here posts. If the images cannot be made the command fails: it never falls back to a text post.
Fonts: `npm install` in remotion/ brings the open-licence faces named in the theme (@fontsource packages).
"""
import argparse, html, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FREE = re.compile(r"^(public domain|pd\b|pd-|cc0|cc by \d|cc-by-\d|own work|own graphic|us government work)", re.I)


def theme():
    t = json.loads((ROOT / "config/post_theme.json").read_text())
    local = ROOT / "config/post_theme.local.json"
    if local.exists():
        for k, v in json.loads(local.read_text()).items():
            t[k] = {**t[k], **v} if isinstance(v, dict) and isinstance(t.get(k), dict) else v
    return t


def browsers():
    """Every headless Chrome on this machine, best first. Remotion's own build cannot take a picture from the command
    line, so Playwright's is tried before it; build uses the first one that returns an image."""
    out = []; c = os.environ.get("POST_CHROME")
    if c and Path(c).exists():
        out.append(c)
    spots = [Path.home() / ".cache/ms-playwright", Path("/opt/pw-browsers"), ROOT / "remotion/node_modules/.remotion", ROOT.parent / "youtube-shorts-automation/remotion/node_modules/.remotion"]
    for s in spots:
        if s.is_dir():
            out += [str(p) for p in sorted(s.rglob("chrome-headless-shell"), reverse=True) if p.is_file() and os.access(p, os.X_OK)]
    out += [shutil.which(n) for n in ("chromium", "chromium-browser", "google-chrome") if shutil.which(n)]
    return out


def chrome():
    b = browsers()
    if not b:
        sys.exit("no headless Chrome found: install Playwright's (`.venv/bin/python -m playwright install chromium-headless-shell`) or set POST_CHROME to a Chrome binary")
    return b[0]


def shoot(exes, page, shot, side):
    """Photograph one page. Returns the browser that worked, so that the next page starts with it."""
    err = ""
    for exe in exes:
        try:
            r = subprocess.run([exe, "--headless", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                                f"--force-device-scale-factor={side / 1080:.5f}", "--window-size=1080,1080", "--virtual-time-budget=4000",
                                f"--screenshot={shot}", page.as_uri()], capture_output=True, text=True, timeout=45)
            err = (r.stderr or r.stdout)[-300:]
        except subprocess.TimeoutExpired:
            err = f"{exe} gave no picture in 45 seconds"
        if shot.exists() and shot.stat().st_size > 0:
            return exe
    sys.exit(f"{page.name} could not be drawn: {err}")


def font_css(t):
    css = []
    for f in t["fonts"].values():
        p = ROOT / "remotion/node_modules/@fontsource" / f["package"] / "files" / f["file"]
        if not p.exists():
            sys.exit(f"font file missing: {p}\nrun `npm install` in remotion/ (the theme's fonts are @fontsource packages)")
        css.append(f"@font-face{{font-family:'{f['family']}';font-style:{f['style']};font-weight:400;src:url('{p.as_uri()}') format('woff2')}}")
    return "\n".join(css)


def words(lines):
    return len(re.sub(r"[*]", "", " ".join(lines)).split())


def marked(line):
    """*phrase* becomes the highlighter span; everything else is escaped."""
    return re.sub(r"\*(.+?)\*", lambda m: f'<span class="m">{m.group(1)}</span>', html.escape(line))


def inside(project, f):
    p = (project / f).resolve()
    return p.is_file() and str(p).startswith(str(project.resolve()) + os.sep)


def card_html(card, n, total, project, t, fonts):
    c, s, lay = t["colors"], t["sizes"], t["layout"]
    grain = f"""<svg class="grain" xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="{n * 7}"/><feColorMatrix type="saturate" values="0"/></filter><rect width="1080" height="1080" filter="url(#g)"/></svg>"""
    head = "".join(f"<div>{marked(l)}</div>" for l in card.get("headline", []))
    line = f'<p class="line">{html.escape(card["line"])}</p>' if card.get("line") else ""
    tag = f'<span class="tag">{html.escape(card["tag"])}</span>' if card.get("tag") else ""
    credit = f'<p class="credit">{html.escape(card["credit"])}</p>' if card.get("credit") else ""
    uri = lambda f: (project / f).resolve().as_uri()
    if card["type"] == "photo":
        fx, fy = card.get("focus", [0.5, 0.4])
        pr = card.get("print"); pr_html = ""
        if pr:
            side = "right:64px" if pr.get("side", "right") == "right" else "left:64px"
            pr_html = f'<div class="print" style="{side};top:{pr.get("top", 96)}px;transform:rotate({pr.get("tilt", -5)}deg)"><i class="tape"></i><img src="{uri(pr["photo"])}"></div>'
        body = f"""<img class="bg" src="{uri(card['photo'])}" style="object-position:{fx * 100:.0f}% {fy * 100:.0f}%;transform:scale({card.get('zoom', 1)});transform-origin:{fx * 100:.0f}% {fy * 100:.0f}%"><div class="fade"></div>{pr_html}
<div class="block">{tag}<h1 style="font-size:{card.get('size', s['photo_headline'])}px">{head}</h1>{line}{credit}</div>"""
        cls = "s photo"
    else:
        lo, hi = s["paper_headline"]; longest = max((len(re.sub(r"[*]", "", l)) for l in card.get("headline", [""])), default=1)
        size = card.get("size") or max(lo, min(hi, int(1900 / max(longest, 1) * 1.0)))
        strip = f'<div class="strip"><img src="{uri(card["strip"])}" style="object-position:{card.get("focus", [0.5, 0.4])[0] * 100:.0f}% {card.get("focus", [0.5, 0.4])[1] * 100:.0f}%"></div>' if card.get("strip") else ""
        swipe = f'<span class="swipe">{html.escape(t["swipe"])} &rarr;</span>' if card.get("swipe") else ""
        last = ""
        if card.get("last"):
            wm = t["wordmark"]; last = f'<div class="foot"><span class="wm">{html.escape(" ".join(wm[:-1]))} <span class="m">{html.escape(wm[-1])}</span></span><span class="sub">{html.escape(t["subscribe"])}</span></div>'
        body = f"""<div class="pblock{' has-strip' if strip else ''}">{tag}<h1 style="font-size:{size}px">{head}</h1>{line}</div>{swipe}{strip}{last}{credit}"""
        cls = "s paper"
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
{fonts}
*{{margin:0;padding:0;box-sizing:border-box}} html,body{{width:1080px;height:1080px;overflow:hidden;background:{c['ink']}}}
.s{{position:relative;width:1080px;height:1080px;overflow:hidden;color:{c['white']}}}
.bg{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
.fade{{position:absolute;inset:0;background:linear-gradient(0deg,rgba(10,10,10,.97) 0%,rgba(10,10,10,.93) 30%,rgba(10,10,10,.74) {lay['fade_to'] * 80:.0f}%,rgba(10,10,10,.34) {lay['fade_to'] * 112:.0f}%,rgba(10,10,10,0) {min(96, lay['fade_to'] * 145):.0f}%)}}
.photo h1{{text-shadow:0 2px 22px rgba(0,0,0,.6)}} .photo .m{{text-shadow:none}}
.block{{position:absolute;left:{lay['left']}px;right:{lay['right']}px;bottom:{lay['bottom']}px}}
h1{{font-family:'{t['fonts']['headline']['family']}',sans-serif;font-weight:400;text-transform:uppercase;line-height:{s['headline_line_height']};letter-spacing:.005em}}
.line{{font-family:'{t['fonts']['line']['family']}',serif;font-style:italic;font-size:{s['line']}px;line-height:1.28;margin-top:22px;max-width:940px}}
.tag{{display:inline-block;font-family:'{t['fonts']['tag']['family']}',monospace;font-size:{s['tag']}px;background:{c['ink']};color:{c['white']};padding:9px 16px 5px;margin-bottom:20px;letter-spacing:.04em;text-transform:uppercase}}
.credit{{font-family:'{t['fonts']['tag']['family']}',monospace;font-size:{s['credit']}px;opacity:.75;margin-top:20px}}
.m{{position:relative;display:inline-block;z-index:1;color:{c['ink']};padding:0 .1em}}
.m:before{{content:"";position:absolute;z-index:-1;left:-.06em;right:-.08em;top:-.02em;bottom:-.01em;background:{c['mark']};clip-path:polygon(2.5% 5%,100% 0,98.5% 95%,0 100%)}}
.print{{position:absolute;width:330px;padding:14px 14px 46px;background:#fbfaf6;box-shadow:0 18px 40px rgba(0,0,0,.55)}} .print img{{display:block;width:100%;height:300px;object-fit:cover}}
.tape{{position:absolute;left:50%;top:-22px;width:130px;height:44px;margin-left:-65px;background:{c['mark']};opacity:.92;transform:rotate(-3deg)}}
.paper{{color:{c['ink']};background:radial-gradient(circle at 38% 30%,#f4f2ed 0%,{c['paper']} 55%,#cfccc4 100%)}}
.pblock{{position:absolute;left:{lay['left']}px;right:{lay['right']}px;top:50%;transform:translateY(-50%)}} .pblock.has-strip{{top:40%}}
.paper .tag{{background:{c['ink']};color:{c['white']}}} .paper .credit{{position:absolute;left:{lay['left']}px;bottom:24px;z-index:3;color:{c['white']};background:rgba(17,17,17,.82);padding:7px 12px 4px;opacity:1;margin:0}}
.swipe{{position:absolute;right:{lay['right']}px;top:56px;font-family:'{t['fonts']['tag']['family']}',monospace;font-size:{s['tag']}px;background:{c['ink']};color:{c['white']};padding:9px 16px 5px}}
.strip{{position:absolute;left:0;right:0;bottom:0;height:300px;clip-path:polygon(0 9%,4% 3%,9% 8%,15% 2%,21% 7%,27% 1%,34% 6%,40% 2%,47% 8%,53% 3%,60% 7%,66% 1%,73% 6%,79% 2%,86% 8%,92% 3%,97% 7%,100% 2%,100% 100%,0 100%)}}
.strip img{{width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.08)}}
.foot{{position:absolute;left:{lay['left']}px;right:{lay['right']}px;bottom:{lay['bottom']}px;display:flex;justify-content:space-between;align-items:center}}
.wm{{font-family:'{t['fonts']['headline']['family']}',sans-serif;font-size:58px;text-transform:uppercase}}
.sub{{font-family:'{t['fonts']['tag']['family']}',monospace;font-size:30px;background:{c['ink']};color:{c['white']};padding:14px 24px 9px}}
.grain{{position:absolute;inset:0;mix-blend-mode:multiply;opacity:{t['grain']};pointer-events:none;z-index:5}}
</style></head><body><section class="{cls}">{body}{grain}</section></body></html>"""


def spec_of(project, kind):
    f = project / "post" / f"{kind}_cards.json"
    if not f.exists():
        sys.exit(f"{f} is missing: the /community-post skill writes it")
    return json.loads(f.read_text())


def out_dir(project, kind, out):
    return Path(out).resolve() if out else project / "post" / f"{kind}_images"


def cmd_build(a):
    from PIL import Image
    project = Path(a.project).resolve(); spec = spec_of(project, a.kind); t = theme(); fonts = font_css(t); exe = chrome(); exes = browsers()
    out = out_dir(project, a.kind, a.out); out.mkdir(parents=True, exist_ok=True)
    for old in list(out.glob("[0-9][0-9].jpg")) + [out / n for n in ("contact_sheet.jpg", "phone_360.jpg", "phone_240.jpg")]:
        old.unlink(missing_ok=True)
    cards = spec["cards"]; side = t["output"]["side"]; made = []
    for c in cards:
        for key in ("photo", "strip"):
            if c.get(key) and not inside(project, c[key]):
                sys.exit(f"{c[key]}: not a file inside this project")
        if c.get("print") and not inside(project, c["print"]["photo"]):
            sys.exit(f"{c['print']['photo']}: not a file inside this project")
    with tempfile.TemporaryDirectory() as tmp:
        for n, c in enumerate(cards, 1):
            page = Path(tmp) / f"{n:02d}.html"; shot = Path(tmp) / f"{n:02d}.png"
            page.write_text(card_html(c, n, len(cards), project, t, fonts))
            exe = shoot([exe] + [b for b in exes if b != exe], page, shot, side)
            im = Image.open(shot).convert("RGB")
            if im.size != (side, side):
                im = im.resize((side, side), Image.LANCZOS)
            f = out / f"{n:02d}.jpg"; im.save(f, quality=t["output"]["quality"]); made.append(f)
    for px in (0, 360, 240):                                  # the contact sheet, then the two phone sizes
        w = px or 480; gap = 16; sheet = Image.new("RGB", (len(made) * (w + gap) + gap, w + 2 * gap), (40, 40, 40))
        for k, f in enumerate(made):
            sheet.paste(Image.open(f).resize((w, w), Image.LANCZOS), (gap + k * (w + gap), gap))
        sheet.save(out / ("contact_sheet.jpg" if not px else f"phone_{px}.jpg"), quality=90)
    (out / "caption.txt").write_text((spec.get("caption") or "").strip() + "\n")
    src = ["# Sources for this image post", "", "## Facts", "", "| Image | What it says | Source |", "|---|---|---|"]
    src += [f"| {x.get('card', '')} | {x.get('says', '')} | {x.get('source', '')} |" for x in spec.get("facts", [])]
    src += ["", "## Photos", "", "| File | Title | Author | Licence | Address |", "|---|---|---|---|---|"]
    src += [f"| {p.get('file', '')} | {p.get('title', '')} | {p.get('author', '')} | {p.get('licence', '')} | {p.get('url', '')} |" for p in spec.get("photos", [])]
    (out / "SOURCES.md").write_text("\n".join(src) + "\n")
    print(f"wrote {len(made)} images to {out}\nNow look at {out / 'phone_360.jpg'} and {out / 'phone_240.jpg'}: every word must read at that size.")


def check(project, kind, out=None):
    """[(PASS or FAIL, what, why)]"""
    spec = spec_of(project, kind); t = theme(); lim = t["limits"]; rows = []; out = out_dir(project, kind, out)
    add = lambda ok, what, why="": rows.append(("PASS" if ok else "FAIL", what, why))
    cards = spec.get("cards", []); lo, hi = lim["images"]
    add(lo <= len(cards) <= hi, f"{lo} to {hi} images", f"{len(cards)}")
    for n, c in enumerate(cards, 1):
        w = words(c.get("headline", [])); add(0 < w <= lim["headline_words"], f"image {n}: headline of 1 to {lim['headline_words']} words", f"{w} words")
        marks = len(re.findall(r"\*.+?\*", " ".join(c.get("headline", [])))); add(marks <= 1, f"image {n}: at most one highlighter phrase", f"{marks}")
        add(len((c.get("line") or "").split()) <= 22, f"image {n}: the line under the headline is one sentence of 22 words or fewer")
        used = [c.get("photo"), c.get("strip"), (c.get("print") or {}).get("photo")]
        if c["type"] == "photo":
            add(bool(c.get("photo")), f"image {n}: a photo image has its photo")
        for f in [u for u in used if u]:
            ok = inside(project, f); add(ok, f"image {n}: {f} is a file inside this project")
            row = next((p for p in spec.get("photos", []) if p.get("file") == f), None)
            add(bool(row and row.get("author") and row.get("url") and FREE.search(row.get("licence", ""))), f"image {n}: {f} has its author, a free licence and its address",
                "" if row else "no row under \"photos\"")
        if any(used) and c["type"] == "photo":
            add(bool(c.get("credit")), f"image {n}: the photo credit is printed on the image")
        add(any(str(x.get("card")) == str(n) and x.get("source") for x in spec.get("facts", [])) or not (c.get("line") or c.get("headline")) or bool(c.get("no_fact")),
            f"image {n}: what it says has a source under \"facts\" (or \"no_fact\": true for a question or a date only)")
    fh = spec.get("first_headline") or {}; flat = lambda x: re.sub(r"\s+", " ", re.sub(r"[*|]", " ", " ".join(x) if isinstance(x, list) else str(x))).strip().upper()
    ideas = {flat(i) for i in fh.get("ideas", []) if flat(i)}; first = flat(cards[0].get("headline", [])) if cards else ""
    need = lim.get("first_headline_ideas", 5)
    add(len(ideas) >= need, f"image 1: at least {need} different headline ideas were written (\"first_headline\": \"ideas\")", f"{len(ideas)}")
    add(bool(first) and flat(fh.get("pick", "")) == first and first in ideas, "image 1: its headline is the picked idea", fh.get("pick") or "no pick")
    add(len((fh.get("stranger") or "").split()) >= 8, "image 1: a fresh reviewer said why a stranger would stop and swipe (\"stranger\")")
    cap = (spec.get("caption") or "").strip()
    add("\n" not in cap and len(cap.split()) <= lim["caption_words"], f"the caption is one line of {lim['caption_words']} words or fewer, or empty", f"{len(cap.split())} words")
    if cards:
        last = " ".join(cards[-1].get("headline", []) + [cards[-1].get("line") or ""]).replace("*", "")
        if kind == "teaser":
            when = (spec.get("when") or "").strip()
            add(bool(when) and when.lower() in last.lower(), "the last image says when the video arrives (the words under \"when\")", when or "\"when\" is empty")
        else:
            add("?" in last or bool(spec.get("when")), "the last image asks a question or gives a day and time")
    files = sorted(out.glob("[0-9][0-9].jpg"))
    add(len(files) == len(cards) and len(cards) > 0, "every image was built", f"{len(files)} files in {out}")
    if files:
        from PIL import Image
        for f in files:
            w, h = Image.open(f).size
            add(w == h and w >= 1080, f"{f.name} is square and 1080 or larger", f"{w} x {h}")
            add(f.stat().st_size <= lim["image_mb"] * 1024 * 1024, f"{f.name} is under {lim['image_mb']} MB")
        add(all((out / n).exists() for n in ("contact_sheet.jpg", "phone_360.jpg", "phone_240.jpg", "caption.txt", "SOURCES.md")), "contact sheet, phone-size sheets, caption.txt and SOURCES.md are there")
    return rows


def cmd_check(a):
    rows = check(Path(a.project).resolve(), a.kind, a.out)
    for r in rows:
        print(f"  {r[0]:<5} {r[1]}" + (f"  ({r[2]})" if r[2] else ""))
    bad = [r for r in rows if r[0] == "FAIL"]
    print("\nREADY" if not bad else f"\nNOT READY: {len(bad)} check(s) failed"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0]); sub = ap.add_subparsers(dest="cmd", required=True)
    for name, fn in (("build", cmd_build), ("check", cmd_check)):
        s = sub.add_parser(name); s.add_argument("project"); s.add_argument("--kind", default="teaser", choices=["teaser", "launch", "poll", "story"]); s.add_argument("--out"); s.set_defaults(fn=fn)
    a = ap.parse_args(); a.fn(a)
