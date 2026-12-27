#!/usr/bin/env python3
"""Your Channel brand options: three paper-and-print directions for the owner to pick from.

  .venv/bin/python tools/longform_brand.py                 render everything and build the overview sheet
  .venv/bin/python tools/longform_brand.py --only marker   one direction (the sheet is rebuilt from what exists)
  .venv/bin/python tools/longform_brand.py --no-video      stills only (skips the three 3 s end logos)
  .venv/bin/python tools/longform_brand.py --sheet         only rebuild OPTIONS.png and CREDITS.md
  --entry src/longformBrandEntry.ts   the Remotion entry (default); use src/index.ts once Root.tsx registers the fragment

Writes channel_art/options/<direction>/ : avatar.png (800x800), banner.png (2560x1440), watermark.png (150x150,
transparent), end_logo.mp4 (3 s), end_logo_frame.png, sample_thumbnail.jpg (1280x720), sample_title_card.jpg (1920x1080),
plus channel_art/options/OPTIONS.png (the three side by side) and CREDITS.md (the real photos used in the samples).
Nothing here touches the live channel art or remotion/src/brandPick.ts: the owner picks first.
The designs are in remotion/src/LongformBrand.tsx and PrintThumb.tsx; the sample thumbnails use the "print" method of
tools/thumb_studio.py on public-domain pictures from Wikimedia Commons (no AI pictures).
"""
import argparse, datetime, io, json, re, subprocess, sys, time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
OUT = ROOT / "channel_art" / "options"
SRC = OUT / "_sources"
REMOTION = ROOT / "remotion"
JOB = REMOTION / "public" / "jobs" / "_longform_brand"

# One sample per direction: a different public-domain subject, layout and accent each. The words are honest placeholders.
DIRECTIONS = {
    "folded": {
        "title": "1. Folded", "line": "Serif wordmark on cream paper, one red folded corner",
        "thumb": {"subject_wiki": "Edward Smith (sea captain)", "proof": ("File:Titanic-NYT.jpg", "proof_titanic"), "proof_crop": [0, 0, 0.78, 0.335],
                  "words": "The *Titanic* captain", "layout": "right", "accent": "#c4281c", "paper": "cream", "tag": "The full story"},
    },
    "casefile": {
        "title": "2. Case file", "line": "Dossier tab and a rubber-stamp mark on manila",
        "thumb": {"subject_wiki": "Nikola Tesla", "proof": ("File:US390721.png", "proof_tesla"), "proof_crop": [0, 0, 1, 0.42],
                  "words": "War of the *currents*", "layout": "panels", "accent": "#2340c7", "paper": "cream", "tag": "Patent no. 390,721"},
    },
    "marker": {
        "title": "3. Marker", "line": "Black condensed wordmark, one yellow highlighter stroke",
        "thumb": {"subject_wiki": "Neil Armstrong",
                  "proof": ("File:Apollo 11 Flight Plan Photocopies of Materials - NARA - 117677443 (page 11).jpg", "proof_apollo"), "proof_crop": [0, 0, 1, 0.88],
                  "words": "The *first* step", "layout": "left", "accent": "#ffd400", "paper": "grey", "tag": "Apollo 11"},
    },
}
FREE = re.compile(r"public domain|^pd|cc0|cc[ -]by", re.I)


def commons_file(title, name, width=1280):
    """One named Wikimedia Commons file with its credit JSON. Free licences only. On 429 or 'too busy': wait, retry once, give up."""
    import media, requests
    out, meta = SRC / f"{name}.jpg", SRC / f"{name}.json"
    if out.exists() and meta.exists():
        return out
    SRC.mkdir(parents=True, exist_ok=True)
    r = media._get("https://commons.wikimedia.org/w/api.php", params={"action": "query", "format": "json", "titles": title, "prop": "imageinfo",
                                                                    "iiprop": "extmetadata|url", "iiurlwidth": width}, timeout=25)
    if r is None or r.status_code != 200:
        print(f"[brand] {title}: Wikimedia did not answer; pick another file"); return None
    ii = next(iter(r.json()["query"]["pages"].values())).get("imageinfo", [{}])[0]
    em = ii.get("extmetadata", {}); lic = em.get("LicenseShortName", {}).get("value", "")
    if not FREE.search(lic):
        print(f"[brand] {title}: licence '{lic}' is not one we may use"); return None
    url = ii.get("thumburl") or ii.get("url")
    for attempt in range(2):
        media._throttle(url)
        resp = requests.get(url, headers=media.UA, timeout=40)
        if resp.status_code == 200:
            break
        if attempt == 0:
            print(f"[brand] {title}: HTTP {resp.status_code}; waiting 60 s and trying once more"); time.sleep(60)
    else:
        print(f"[brand] {title}: still refused; pick another file (never work around a rate limit)"); return None
    Image.open(io.BytesIO(resp.content)).convert("RGB").save(out, quality=93)
    artist = re.sub(r"<[^>]+>", "", em.get("Artist", {}).get("value", "")).strip()[:80]
    meta.write_text(json.dumps({"source": "Wikimedia Commons", "title": title, "creator": artist, "license": lic,
                                "url": "https://commons.wikimedia.org/wiki/" + title.replace(" ", "_"), "date_fetched": datetime.date.today().isoformat()}, indent=1))
    return out


def portrait(wiki):
    import media
    SRC.mkdir(parents=True, exist_ok=True)
    p, cred = media.portrait(wiki, SRC, wiki_title=wiki)
    if p:
        meta = Path(p).with_suffix(".json"); c = json.loads(meta.read_text())
        if "date_fetched" not in c:
            c["date_fetched"] = datetime.date.today().isoformat(); meta.write_text(json.dumps(c, indent=1))
    return p


def remotion(kind, comp, out, props, entry, extra=()):
    cmd = ["npx", "remotion", kind, entry, comp, str(out), f"--props={json.dumps(props)}", "--log=error", *extra]
    r = subprocess.run(cmd, cwd=REMOTION, capture_output=True, text=True)
    if r.returncode:
        print(f"[brand] {comp} failed:\n{(r.stderr or r.stdout)[-700:]}")
    return r.returncode == 0


def render_direction(d, entry, video=True):
    import thumb_studio
    spec = DIRECTIONS[d]; out = OUT / d; out.mkdir(parents=True, exist_ok=True)
    p = {"direction": d}
    remotion("still", "UBAvatar", out / "avatar.png", p, entry)
    remotion("still", "UBBanner", out / "banner.png", p, entry)
    remotion("still", "UBWatermark", out / "watermark.png", p, entry)
    remotion("still", "UBEndLogo", out / "end_logo_frame.png", p, entry, ["--frame=89"])
    if video:  # 3 seconds, 90 frames: a light job
        remotion("render", "UBEndLogo", out / "end_logo.mp4", p, entry)
    # the sample thumbnail, made with the print method on a real public-domain picture
    t = spec["thumb"]
    subject = portrait(t["subject_wiki"])
    proof = commons_file(*t["proof"])
    assets, _ = thumb_studio.print_assets(JOB, d, subject_file=str(subject) if subject else None, proof_file=str(proof) if proof else None, proof_crop=t.get("proof_crop"))
    props = {"direction": d, "words": t["words"], "layout": t["layout"], "accent": t["accent"], "paper": t["paper"], "tag": t.get("tag"), **assets}
    for name, scale in (("sample_thumbnail", 1), ("sample_title_card", 1.5)):
        png = out / f"{name}.png"
        if thumb_studio.render_print(props, png, composition="UBThumb", scale=scale, entry=entry):
            Image.open(png).convert("RGB").save(out / f"{name}.jpg", quality=93); png.unlink()


def _font(size, bold=False, italic=False):
    for f in (("Georgia Bold.ttf" if bold else "Georgia Italic.ttf" if italic else "Georgia.ttf"), "Arial.ttf"):
        try:
            return ImageFont.truetype("/System/Library/Fonts/Supplemental/" + f, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _circle(im, size):
    sm = im.convert("RGB").resize((size, size), Image.LANCZOS)
    m = Image.new("L", (size * 4, size * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    return sm, m.resize((size, size), Image.LANCZOS)


def sheet():
    """OPTIONS.png: the three directions side by side, so the owner can pick at a glance."""
    CW, PAD, GAP = 1120, 50, 40
    W = PAD * 2 + CW * 3 + GAP * 2; H = 3200; bottom = 0
    bg, ink, soft = (236, 234, 229), (24, 22, 20), (104, 100, 94)
    S = Image.new("RGB", (W, H), bg); dr = ImageDraw.Draw(S)
    dr.text((PAD, 44), "Your Channel: three brand directions", font=_font(54, bold=True), fill=ink)
    dr.text((PAD, 116), "Pick one. Each has an avatar, a banner, a watermark, a 3-second end logo and a thumbnail look. Nothing live has changed.", font=_font(27), fill=soft)
    small = _font(21); cap = _font(22, italic=True)

    def label(x, y, t):
        dr.text((x, y), t.upper(), font=small, fill=soft)

    for i, (d, spec) in enumerate(DIRECTIONS.items()):
        x = PAD + i * (CW + GAP); y = 190; o = OUT / d
        dr.rectangle((x, y, x + CW, y + 5), fill=ink)
        dr.text((x, y + 22), spec["title"], font=_font(46, bold=True), fill=ink)
        dr.text((x, y + 82), spec["line"], font=cap, fill=soft)
        y += 150
        if (o / "avatar.png").exists():
            av = Image.open(o / "avatar.png")
            label(x, y, "Avatar"); S.paste(av.convert("RGB").resize((430, 430), Image.LANCZOS), (x, y + 34))
            # as YouTube shows it: a circle at 98 px (channel page) and 36 px (next to a video), on white and on dark
            bx = x + 470
            label(bx, y, "In a circle: 98 and 36 px")
            for j, tone in enumerate(((255, 255, 255), (15, 15, 15))):
                top = y + 34 + j * 222
                dr.rectangle((bx, top, bx + 300, top + 208), fill=tone)
                for size, cx in ((98, bx + 86), (36, bx + 222)):
                    sm, m = _circle(av, size); S.paste(sm, (cx - size // 2, top + 104 - size // 2), m)
            if (o / "watermark.png").exists():
                wx = x + 810; label(wx, y, "Watermark")
                wm = Image.open(o / "watermark.png").convert("RGBA")
                for j, tone in enumerate(((225, 225, 222), (22, 22, 22))):
                    top = y + 34 + j * 222
                    dr.rectangle((wx, top, wx + 310, top + 208), fill=tone); S.paste(wm, (wx + 80, top + 29), wm)
        y += 34 + 430 + 44
        if (o / "banner.png").exists():
            b = Image.open(o / "banner.png").convert("RGB")
            label(x, y, "Banner: the part every device shows (1546 x 423)")
            safe = b.crop((507, 508, 2053, 932)); sh = round(CW * safe.height / safe.width)
            S.paste(safe.resize((CW, sh), Image.LANCZOS), (x, y + 34)); y += 34 + sh + 36
            label(x, y, "Banner on a TV (computer strip between lines)")
            fh = round(CW * 9 / 16 * 0.62); fw = round(fh * 16 / 9)
            full = b.resize((fw, fh), Image.LANCZOS); S.paste(full, (x, y + 34))
            k = fh / 1440
            for yy in (508, 932):
                dr.line((x, y + 34 + yy * k, x + fw, y + 34 + yy * k), fill=(255, 255, 255), width=2)
            if (o / "end_logo_frame.png").exists():
                e = Image.open(o / "end_logo_frame.png").convert("RGB"); ew = CW - fw - 24; eh = round(ew * 9 / 16)
                label(x + fw + 24, y, "End logo, last frame"); S.paste(e.resize((ew, eh), Image.LANCZOS), (x + fw + 24, y + 34))
            y += 34 + fh + 44
        if (o / "sample_thumbnail.jpg").exists():
            t = Image.open(o / "sample_thumbnail.jpg").convert("RGB")
            label(x, y, "Thumbnail in this look (sample subject, placeholder words)")
            th = round(CW * 9 / 16); S.paste(t.resize((CW, th), Image.LANCZOS), (x, y + 34))
            y += 34 + th + 20
            label(x, y + 4, "At phone size:")
            S.paste(t.resize((320, 180), Image.LANCZOS), (x + 190, y)); S.paste(t.resize((168, 94), Image.LANCZOS), (x + 190 + 340, y))
            y += 180
        bottom = max(bottom, y)
    S = S.crop((0, 0, W, bottom + PAD))
    S.save(OUT / "OPTIONS.png")
    print(OUT / "OPTIONS.png")


def credits():
    lines = ["# Photo credits for the brand option samples", "",
             "Real pictures only (no AI pictures), all from Wikimedia Commons under licences we may use. They appear only in the",
             "sample thumbnails in this folder, turned black and white and cut out by `tools/thumb_studio.py` (print method).", "",
             "| Used in | File | Creator | Licence | Link | Fetched |", "|---|---|---|---|---|---|"]
    used = {}
    for d, spec in DIRECTIONS.items():
        t = spec["thumb"]
        used["portrait_" + re.sub(r"[^a-z0-9]+", "_", t["subject_wiki"].lower()).strip("_")] = d
        used[t["proof"][1]] = d
    for name, d in used.items():
        meta = SRC / f"{name}.json"
        if not meta.exists():
            continue
        c = json.loads(meta.read_text()); creator = " ".join((c.get("creator") or "unknown").split()) or "unknown"
        lines.append(f"| {d}/sample_thumbnail.jpg | {c['title']} | {creator} | {c.get('license')} | {c.get('url')} | {c.get('date_fetched', '')} |")
    lines += ["", "The credit JSON of each picture is in `_sources/`. The words on the samples are placeholders, not titles of planned videos."]
    (OUT / "CREDITS.md").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--entry", default="src/longformBrandEntry.ts")
    ap.add_argument("--only", choices=list(DIRECTIONS))
    ap.add_argument("--no-video", action="store_true")
    ap.add_argument("--sheet", action="store_true")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    if not a.sheet:
        for d in ([a.only] if a.only else DIRECTIONS):
            print(f"[brand] {d}"); render_direction(d, a.entry, video=not a.no_video)
    sheet(); credits()
