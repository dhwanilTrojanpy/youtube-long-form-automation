#!/usr/bin/env python3
"""Make placeholder material for the trailer demo, so it renders with nothing downloaded.

  .venv/bin/python examples/trailer-demo/make_placeholders.py

Writes remotion/public/jobs/demo/: a paper surface, grain frames, numbered "film print" stills and one typed page.
Everything is drawn here. Swap the files for your own public-domain or licensed material and keep the names,
or edit props.json. Real trailers use real footage: a placeholder never goes into a published video.
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "remotion/public/jobs/demo"


def font(size, mono=False):
    for f in (["/System/Library/Fonts/Courier.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"] if mono else
              ["/System/Library/Fonts/Helvetica.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]):
        try:
            return ImageFont.truetype(f, size)
        except Exception:
            pass
    return ImageFont.load_default()


def noise(w, h, base, spread, seed, blur=0.6):
    r = random.Random(seed)
    im = Image.new("L", (w // 4, h // 4))
    im.putdata([max(0, min(255, int(r.gauss(base, spread)))) for _ in range((w // 4) * (h // 4))])
    return im.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))


def surface():
    n = noise(2600, 1500, 120, 26, 1, 2.0)
    Image.merge("RGB", (n.point(lambda v: v * 0.16), n.point(lambda v: v * 0.22), n.point(lambda v: v * 0.34))).save(OUT / "surface.jpg", quality=85)


def grain():
    for i in range(6):
        noise(960, 540, 128, 40, 100 + i, 0.4).convert("RGB").save(OUT / f"grain{i}.png")


def prints(n=8):
    for i in range(1, n + 1):
        r = random.Random(i)
        im = Image.new("RGB", (1280, 960), (r.randint(40, 70),) * 3)
        d = ImageDraw.Draw(im)
        for _ in range(7):   # soft shapes so each print reads as a different picture
            x, y, s = r.randint(0, 1280), r.randint(0, 960), r.randint(120, 520)
            g = r.randint(70, 190)
            d.ellipse([x - s, y - s, x + s, y + s], fill=(g, g, g))
        im = im.filter(ImageFilter.GaussianBlur(38))
        d = ImageDraw.Draw(im)
        d.text((60, 50), f"PLACEHOLDER {i}", font=font(86), fill=(245, 245, 245))
        d.text((60, 160), "your real clip or photo goes here", font=font(44), fill=(225, 225, 225))
        im.save(OUT / f"print{i}.jpg", quality=88)


def page():
    im = Image.new("RGB", (1400, 1800), (236, 229, 210))
    d = ImageDraw.Draw(im)
    d.text((120, 110), "MINUTES OF THE MEETING", font=font(64, True), fill=(30, 30, 34))
    d.line([120, 200, 1280, 200], fill=(30, 30, 34), width=4)
    lines = ["Placeholder page for the demo.", "", "1. Put the scan of a real document here.",
             "2. The pencil marks the exact words", "   the narrator is saying.", "3. The page itself is never rewritten.",
             "", "The board resolved as follows:", "   the motion was carried, six to five;", "   the minutes were sealed.", "",
             "Source and date go in the caption."]
    for i, l in enumerate(lines):
        d.text((120, 270 + i * 92), l, font=font(50, True), fill=(34, 34, 40))
    im.save(OUT / "page.jpg", quality=88)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    surface(); grain(); prints(); page()
    print("placeholders written to", OUT.relative_to(ROOT))
