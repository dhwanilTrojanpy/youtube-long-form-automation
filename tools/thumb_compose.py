#!/usr/bin/env python3
"""Hand-composed thumbnails for Your Channel (rules: docs/rules/03_TITLE_AND_THUMBNAIL.md).

    .venv/bin/python tools/thumb_compose.py projects/<slug>            # all designs in thumb_compose.json
    .venv/bin/python tools/thumb_compose.py projects/<slug> A          # one design
    .venv/bin/python tools/thumb_compose.py projects/<slug> --check    # phone-size sheet + measured checks only

Reads projects/<slug>/thumb_compose.json, writes output/thumbnail_<ID>.png (1280x720), a phone-size check sheet
(output/previews_and_tests/thumb_phone_check.png: every design at 168x94 and 336x188) and output/THUMB_COMPOSE.json
(words, face share of the frame, contrast). The pick is copied to output/thumbnail_long.png and, at 1920x1080,
to output/title_card_art.png.

Only real material: a real photo (cut out offline with rembg), real page captures, type. Nothing is generated.
Six layouts, all full bleed (no sticker outline, no box around the face):
  split  one face, torn down the middle, two states (two words)
  stare  one colour field, the face large on one side, a short phrase, one real strip of paper as proof
  sheet  light paper, a real page large and readable, the person in front of it, one marker stroke
  count  one colour field, a number set very large, the person (optional) overlapping it, one real scrap as proof
  duel   two real faces, one each side (the better-known one leads), each on its own colour field with a torn or
         diagonal divide, or both on one field; an optional real photo printed in one ink as the back wall, large type
         between or partly behind the heads, one optional real scrap as proof, one marker stroke
  scene  layers drawn back to front, so the background is a story device built from the story's own material (the
         chamber as a seat chart, a real page blown up, a real room) behind one sharp hero; real logos on paper cards
Everything is drawn at 2x and scaled down, so edges stay clean. A design with "also_1920": true is also saved at 1920x1080.
"""
import json, math, random, shutil, sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
W, H, SS = 1280, 720, 2
FONTS = {  # macOS system faces; the first that exists is used
    "cond": [("/System/Library/Fonts/HelveticaNeue.ttc", 9), ("/System/Library/Fonts/Supplemental/Impact.ttf", 0)],
    "futura": [("/System/Library/Fonts/Supplemental/Futura.ttc", 4), ("/System/Library/Fonts/HelveticaNeue.ttc", 9)],
    "din": [("/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf", 0), ("/System/Library/Fonts/HelveticaNeue.ttc", 9)],
    "serif": [("/System/Library/Fonts/Supplemental/Bodoni 72.ttc", 2), ("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 0)],
    "type": [("/System/Library/Fonts/Supplemental/AmericanTypewriter.ttc", 2), ("/System/Library/Fonts/Supplemental/Courier New Bold.ttf", 0)],
}


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(kind, size):
    for path, idx in FONTS.get(kind, FONTS["cond"]):
        if Path(path).exists():
            return ImageFont.truetype(path, int(size), index=idx)
    return ImageFont.load_default()


def s(v):
    return int(round(v * SS))


# ---------- material ----------
def paper(size, colour, seed=3, grain=5.0, mottle=2.0):
    """A sheet of paper: flat colour, fine grain, slow uneven tone. Never a gradient."""
    rng = np.random.default_rng(seed)
    w, h = size
    base = np.ones((h, w, 3), np.float32) * np.array(colour, np.float32)
    g = rng.normal(0, grain, (h, w, 1)).astype(np.float32)
    lo = rng.normal(0, 1, (h // 300 + 2, w // 300 + 2)).astype(np.float32)
    lo = np.asarray(Image.fromarray(lo).resize((w, h), Image.BICUBIC))[..., None] * mottle
    return Image.fromarray(np.clip(base + g + lo, 0, 255).astype(np.uint8), "RGB")


def cut_subject(photo, cache):
    """Cut the person out of a real photo (offline). Cached. Full frame kept so focus numbers stay valid."""
    cache.mkdir(parents=True, exist_ok=True)
    dst = cache / (Path(photo).stem + "_cut.png")
    if not dst.exists():
        from rembg import new_session, remove
        im = Image.open(photo).convert("RGB")
        remove(im, session=new_session("isnet-general-use"), post_process_mask=True).save(dst)
    im = Image.open(dst).convert("RGBA")
    r = max(im.size) / 420   # round off the small notches a mask leaves in hair against a light wall, then firm the edge
    a = im.getchannel("A").filter(ImageFilter.GaussianBlur(r)).point(lambda v: 0 if v < 96 else min(255, int((v - 96) * 4)))
    a = a.filter(ImageFilter.GaussianBlur(1.4))
    im.putalpha(a)
    return im


def print_bw(im, gain=1.28, lift=6, grain=6.0, seed=5):
    """Black and white print look: strong mid contrast, a little grain. Alpha kept."""
    a = im.getchannel("A")
    g = np.asarray(ImageOps.grayscale(im.convert("RGB")), np.float32)
    g = (g - 118) * gain + 118 + lift
    g += np.random.default_rng(seed).normal(0, grain, g.shape)
    out = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), "L").convert("RGBA")
    out.putalpha(a)
    return out


def print_colour(im, sat=0.82, contrast=1.12):
    a = im.getchannel("A")
    c = ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(sat)).enhance(contrast).convert("RGBA")
    c.putalpha(a)
    return c


def place_subject(sub, spec, face_px, eyes_xy):
    """Scale the cut-out so the face (hair top to chin) is face_px tall on the 1280x720 frame and the eyes sit at
    eyes_xy. Returns (layer scaled for the 2x canvas, top-left position on the 2x canvas)."""
    sw, sh = sub.size
    k = face_px * SS / (spec["face_h"] * sh)
    im = sub.resize((int(sw * k), int(sh * k)), Image.LANCZOS)
    x = s(eyes_xy[0]) - int(spec["eyes"][0] * im.size[0])
    y = s(eyes_xy[1]) - int(spec["eyes"][1] * im.size[1])
    return im, (x, y)


def shadow_of(layer, blur, opacity, grow=0):
    a = layer.getchannel("A")
    if grow:
        a = a.filter(ImageFilter.MaxFilter(grow * 2 + 1))
    a = a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * opacity))
    sh = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    sh.putalpha(a)
    return sh


def paste(canvas, layer, pos, shadow=None):
    """Alpha paste with an optional soft drop shadow: (dx, dy, blur, opacity) in frame pixels."""
    if shadow:
        dx, dy, blur, op = shadow
        canvas.alpha_composite_safe(shadow_of(layer, s(blur), op), (pos[0] + s(dx), pos[1] + s(dy)))
    canvas.alpha_composite_safe(layer, pos)


class Canvas:
    def __init__(self, img):
        self.im = img.convert("RGBA")

    def alpha_composite_safe(self, layer, pos):
        x, y = pos
        cw, ch = self.im.size
        lw, lh = layer.size
        x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + lw, cw), min(y + lh, ch)
        if x1 <= x0 or y1 <= y0:
            return
        self.im.alpha_composite(layer.crop((x0 - x, y0 - y, x1 - x, y1 - y)), (x0, y0))


def tear_line(x, h, seed=11, rough=9, drift=26):
    """A torn edge running top to bottom near x: slow drift plus small jags. Points on the 2x canvas."""
    rng = random.Random(seed)
    pts, dx, y = [], 0.0, -20
    while y < h + 40:
        dx += rng.uniform(-1, 1) * 5
        dx = max(-drift, min(drift, dx))
        pts.append((x + dx * SS / 2 + rng.uniform(-rough, rough), y))
        y += rng.uniform(8, 22)
    return pts


def torn_rect(size, seed=2, rough=5, edges="tblr"):
    """Mask of a paper scrap with torn (rough) edges on the named sides, straight cut on the others."""
    w, h = size
    rng = random.Random(seed)

    def run(n, on):
        out, v = [], 0.0
        for _ in range(n):
            v = max(-rough, min(rough, v + rng.uniform(-1, 1) * rough * 0.6)) if on else 0
            out.append(v)
        return out
    m = rough + 2
    step = 9
    top = [(m + i * step, m + d) for i, d in enumerate(run((w - 2 * m) // step + 1, "t" in edges))]
    right = [(w - m + d, m + i * step) for i, d in enumerate(run((h - 2 * m) // step + 1, "r" in edges))]
    bot = [(w - m - i * step, h - m + d) for i, d in enumerate(run((w - 2 * m) // step + 1, "b" in edges))]
    left = [(m + d, h - m - i * step) for i, d in enumerate(run((h - 2 * m) // step + 1, "l" in edges))]
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon(top + right + bot + left, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(0.7))


def marker(canvas, p0, p1, width, colour, seed=4, passes=3, opacity=0.9, wobble=0.10, multiply=False):
    """One hand-drawn marker stroke from p0 to p1 (frame pixels): uneven width, a slight bow, dry edges, overlapped
    passes so it is denser in the middle. This is the channel's signature mark, in the video's own accent colour."""
    rng = random.Random(seed)
    x0, y0, x1, y1 = s(p0[0]), s(p0[1]), s(p1[0]), s(p1[1])
    wd = s(width)
    pad = wd * 2
    bx0, by0 = min(x0, x1) - pad, min(y0, y1) - pad
    layer = Image.new("L", (abs(x1 - x0) + 2 * pad, abs(y1 - y0) + 2 * pad), 0)
    d = ImageDraw.Draw(layer)
    n = 40
    ang = math.atan2(y1 - y0, x1 - x0)
    nx, ny = -math.sin(ang), math.cos(ang)            # across the stroke
    for p in range(passes):
        bow = rng.uniform(-1, 1) * wd * wobble
        off = rng.uniform(-1, 1) * wd * 0.07
        a0, a1 = -rng.uniform(0, 0.012), 1 + rng.uniform(0, 0.012)
        half = wd * (0.5 - 0.035 * p)
        top, bot, e1, e2 = [], [], 0.0, 0.0
        for i in range(n + 1):
            t = a0 + (a1 - a0) * i / n
            cx = x0 + (x1 - x0) * t - bx0 + nx * (math.sin(t * math.pi) * bow + off)
            cy = y0 + (y1 - y0) * t - by0 + ny * (math.sin(t * math.pi) * bow + off)
            e1 = max(-1, min(1, e1 + rng.uniform(-1, 1) * 0.5))    # slow uneven edge, not a comb
            e2 = max(-1, min(1, e2 + rng.uniform(-1, 1) * 0.5))
            top.append((cx - nx * (half + e1 * wd * 0.035), cy - ny * (half + e1 * wd * 0.035)))
            bot.append((cx + nx * (half + e2 * wd * 0.035), cy + ny * (half + e2 * wd * 0.035)))
        d.polygon(top + bot[::-1], fill=255)
    arr = np.asarray(layer, np.float32) / 255
    rng2 = np.random.default_rng(seed)
    streak = rng2.normal(0, 1, (layer.size[1], 1)).astype(np.float32)          # dry streaks along the stroke
    streak = np.repeat(streak, layer.size[0], axis=1)
    tex = np.clip(1 - np.clip(streak - 1.7, 0, 1) * 0.35 + rng2.normal(0, 0.05, arr.shape), 0, 1)
    a = Image.fromarray((np.clip(arr * tex * opacity, 0, 1) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.8))
    if multiply:   # a highlighter: the print underneath stays readable
        cw, ch = canvas.im.size
        box = (max(bx0, 0), max(by0, 0), min(bx0 + layer.size[0], cw), min(by0 + layer.size[1], ch))
        under = canvas.im.crop(box).convert("RGB")
        tint = ImageChops.multiply(under, Image.new("RGB", under.size, tuple(colour))).convert("RGBA")
        tint.putalpha(a.crop((box[0] - bx0, box[1] - by0, box[2] - bx0, box[3] - by0)))
        canvas.im.alpha_composite(tint, box[:2])
        return
    ink = Image.new("RGBA", layer.size, tuple(colour) + (0,))
    ink.putalpha(a)
    canvas.alpha_composite_safe(ink, (bx0, by0))


def words(canvas, text, box, kind, colour, align="left", track=0, rotate=0.0, shadow=None, press=0.0, seed=1):
    """Set one line of capitals to fill the box width (frame pixels; box = x, y, max width, max height).
    press > 0 wears the ink a little, like print on rough paper. Returns the drawn box."""
    x, y, mw, mh = box
    size = s(mh) * 1.5
    while True:
        f = font(kind, size)
        l, t, r, b = f.getbbox(text)
        tw = (r - l) + s(track) * (len(text) - 1)
        if (tw <= s(mw) and (b - t) <= s(mh)) or size < 12:
            break
        size *= 0.97
    layer = Image.new("L", (tw + s(20), (b - t) + s(20)), 0)
    d = ImageDraw.Draw(layer)
    cx = s(10) - l
    for ch in text:
        d.text((cx, s(10) - t), ch, font=f, fill=255)
        cx += f.getlength(ch) + s(track)
    if press:
        n = np.random.default_rng(seed).normal(0, 1, (layer.size[1] // 3 + 1, layer.size[0] // 3 + 1)).astype(np.float32)
        n = np.asarray(Image.fromarray(n).resize(layer.size, Image.BICUBIC))
        layer = Image.fromarray((np.asarray(layer, np.float32) * np.clip(1 - np.clip(n - 1.7, 0, 1) * press, 0, 1)).astype(np.uint8), "L")
    ink = Image.new("RGBA", layer.size, tuple(colour) + (0,))
    ink.putalpha(layer)
    if rotate:
        ink = ink.rotate(rotate, resample=Image.BICUBIC, expand=True)
    px = s(x) - s(10) if align == "left" else (s(x) + s(mw) - ink.size[0] + s(10) if align == "right" else s(x) + (s(mw) - ink.size[0]) // 2)
    py = s(y) - s(10)
    paste(canvas, ink, (px, py), shadow)
    return (px / SS, py / SS, ink.size[0] / SS, ink.size[1] / SS)


def doc_scrap(page, crop, width, tint=(247, 243, 233), rotate=0.0, edges="tblr", seed=2, pad=18, highlight=None, hl_colour=(200, 16, 46)):
    """A real page capture, cropped (x0, y0, x1, y1 as shares of the page), printed on a torn scrap of paper."""
    im = Image.open(page).convert("RGB")
    pw, ph = im.size
    im = im.crop((int(crop[0] * pw), int(crop[1] * ph), int(crop[2] * pw), int(crop[3] * ph)))
    k = (s(width) - 2 * s(pad)) / im.size[0]
    im = im.resize((int(im.size[0] * k), int(im.size[1] * k)), Image.LANCZOS)
    im = ImageEnhance.Contrast(ImageOps.grayscale(im)).enhance(1.25).convert("RGB")
    sheet = paper((im.size[0] + 2 * s(pad), im.size[1] + 2 * s(pad)), tint, seed=seed, grain=4, mottle=3)
    inner = ImageChops.multiply(sheet.crop((s(pad), s(pad), s(pad) + im.size[0], s(pad) + im.size[1])), im)
    sheet.paste(inner, (s(pad), s(pad)))
    if highlight:   # marker over one phrase: (x0, y, x1, width) as shares of the crop
        c = Canvas(sheet)
        iw, ih = im.size[0] / SS, im.size[1] / SS
        marker(c, (pad + highlight[0] * iw, pad + highlight[1] * ih), (pad + highlight[2] * iw, pad + (highlight[1] - 0.01) * ih),
               highlight[3] * ih, hl_colour, seed=seed + 3, opacity=0.95, multiply=True)
        sheet = c.im.convert("RGB")
    out = sheet.convert("RGBA")
    out.putalpha(torn_rect(out.size, seed=seed, rough=s(3), edges=edges))
    if rotate:
        out = out.rotate(rotate, resample=Image.BICUBIC, expand=True)
    return out


def finish(canvas, vignette=0.0):
    im = canvas.im.convert("RGB")
    if vignette:
        w, h = im.size
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
        m = np.clip(1 - np.clip(d - 0.75, 0, 1) * vignette, 0, 1)[..., None]
        im = Image.fromarray((np.asarray(im, np.float32) * m).astype(np.uint8))
    finish.big = im                      # the 2x drawing, kept so a design can also be saved at 1920x1080 ("also_1920")
    im = im.resize((W, H), Image.LANCZOS)
    n = np.random.default_rng(9).normal(0, 2.2, (H, W, 1))
    return Image.fromarray(np.clip(np.asarray(im, np.float32) + n, 0, 255).astype(np.uint8))


# ---------- layouts ----------
def layout_split(d, pal, proj, cache):
    """One face, torn down the middle. Left: dark, the first state. Right: accent, the second state. Two words."""
    ink, acc, pap = rgb(pal["ink"]), rgb(pal["accent"]), rgb(pal["paper"])
    sub = d["subject"]
    cut = print_bw(cut_subject(proj / sub["photo"], cache), gain=sub.get("gain", 1.3))
    face = d.get("face_px", 560)
    ex, ey = d.get("eyes_at", [640, 318])
    layer, pos = place_subject(cut, sub, face, (ex, ey))
    split_x = s(d.get("split_x", ex + 8))
    line = tear_line(split_x, H * SS, seed=d.get("seed", 11))

    def half(side, bg, dy, dx):
        c = Canvas(paper((W * SS, H * SS), bg, seed=3 if side == "l" else 8, grain=6, mottle=5))
        rim = shadow_of(layer, s(26), 0.55)
        c.alpha_composite_safe(rim, (pos[0] + s(dx) - s(10 if side == "r" else -10), pos[1] + s(dy) + s(8)))
        c.alpha_composite_safe(layer, (pos[0] + s(dx), pos[1] + s(dy)))
        m = Image.new("L", (W * SS, H * SS), 0)
        poly = ([(0, -40)] + line + [(0, H * SS + 40)]) if side == "l" else ([(W * SS, -40)] + line + [(W * SS, H * SS + 40)])
        ImageDraw.Draw(m).polygon(poly, fill=255)
        return c.im, m
    left, ml = half("l", rgb(d.get("field_left", pal["ink"])), 0, 0)
    right, mr = half("r", acc, d.get("shift_y", 20), d.get("shift_x", 14))
    cv = Canvas(left)
    # the right piece lies on top: a white torn paper edge, then its shadow on the left piece
    edge = mr.filter(ImageFilter.MaxFilter(s(5) * 2 + 1))
    white = Image.new("RGBA", (W * SS, H * SS), tuple(pap) + (0,))
    white.putalpha(edge)
    sh = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    sh.putalpha(edge.filter(ImageFilter.GaussianBlur(s(9))).point(lambda v: int(v * 0.6)))
    cv.alpha_composite_safe(sh, (-s(9), s(4)))
    cv.alpha_composite_safe(white, (0, 0))
    r = right.copy()
    r.putalpha(mr)
    cv.alpha_composite_safe(r, (0, 0))
    wl, wr = d["words"]
    words(cv, wl, d.get("left_box", [44, 498, 330, 180]), d.get("font", "cond"), pap, "left", shadow=(0, 5, 10, 0.55), press=0.35)
    words(cv, wr, d.get("right_box", [880, 498, 360, 180]), d.get("font", "cond"), pap, "right", shadow=(0, 5, 10, 0.5), press=0.35, seed=4)
    for t in d.get("tags", []):
        tag(cv, t, pal)
    return finish(cv, d.get("vignette", 0.35))


def tag(cv, t, pal):
    """A small typed paper label (a date, a source). Counts as words: keep it to one."""
    f_h = t.get("h", 22)
    probe = font("type", s(f_h))
    tw = probe.getlength(t["text"]) / SS
    lab = paper((s(tw + 26), s(f_h + 18)), rgb(t.get("paper", pal["paper"])), seed=6, grain=4, mottle=2).convert("RGBA")
    lab.putalpha(torn_rect(lab.size, seed=t.get("seed", 5), rough=s(1.5), edges=t.get("edges", "lr")))
    ImageDraw.Draw(lab).text((s(13), s(8)), t["text"], font=probe, fill=tuple(rgb(t.get("ink", pal["ink"]))) + (255,))
    if t.get("rotate"):
        lab = lab.rotate(t["rotate"], resample=Image.BICUBIC, expand=True)
    paste(cv, lab, (s(t["x"]), s(t["y"])), (2, 4, 6, 0.45))


def layout_stare(d, pal, proj, cache):
    """One colour field. The face large on one side, looking across at a short phrase. One real strip as proof."""
    ink, acc, pap = rgb(pal["ink"]), rgb(pal["accent"]), rgb(pal["paper"])
    field = rgb(d.get("field", pal["accent"]))
    cv = Canvas(paper((W * SS, H * SS), field, seed=4, grain=7, mottle=7))
    sub = d["subject"]
    cut = cut_subject(proj / sub["photo"], cache)
    cut = print_bw(cut, gain=sub.get("gain", 1.3)) if sub.get("mode", "bw") == "bw" else print_colour(cut)
    layer, pos = place_subject(cut, sub, d.get("face_px", 600), d.get("eyes_at", [900, 330]))
    if d.get("proof"):
        p = d["proof"]
        scrap = doc_scrap(proj / p["page"], p["crop"], p["width"], rotate=p.get("rotate", -3), edges=p.get("edges", "tblr"), seed=p.get("seed", 2), pad=p.get("pad", 14))
        paste(cv, scrap, (s(p["x"]), s(p["y"])), (5, 10, 14, 0.5))
    cv.alpha_composite_safe(shadow_of(layer, s(30), 0.6), (pos[0] - s(22), pos[1] + s(14)))
    cv.alpha_composite_safe(layer, pos)
    tc = rgb(d.get("text_colour", pal["paper"]))
    for i, ln in enumerate(d["lines"]):
        if ln.get("marker"):
            m = ln["marker"]
            marker(cv, m["from"], m["to"], m["width"], rgb(m.get("colour", pal["ink"])), seed=m.get("seed", 4), opacity=m.get("opacity", 0.97), passes=m.get("passes", 4))
        words(cv, ln["text"], ln["box"], ln.get("font", d.get("font", "cond")), rgb(ln["colour"]) if ln.get("colour") else tc,
              ln.get("align", "left"), track=ln.get("track", 0), shadow=tuple(ln["shadow"]) if ln.get("shadow") else None, press=ln.get("press", 0.3), seed=i + 2)
    for t in d.get("tags", []):
        tag(cv, t, pal)
    return finish(cv, d.get("vignette", 0.4))


def layout_sheet(d, pal, proj, cache):
    """Light paper. A real page, large enough to read, the person in front of it, one marker stroke, few words."""
    ink, acc, pap = rgb(pal["ink"]), rgb(pal["accent"]), rgb(pal["paper"])
    cv = Canvas(paper((W * SS, H * SS), rgb(d.get("field", pal["paper"])), seed=5, grain=6, mottle=6))
    for p in d.get("pages", []):
        scrap = doc_scrap(proj / p["page"], p["crop"], p["width"], tint=rgb(p.get("tint", "#fbf9f3")), rotate=p.get("rotate", 0), edges=p.get("edges", ""), seed=p.get("seed", 2), pad=p.get("pad", 26), highlight=p.get("highlight"), hl_colour=acc)
        paste(cv, scrap, (s(p["x"]), s(p["y"])), tuple(p.get("shadow", (8, 14, 18, 0.42))))
    for m in d.get("markers", []):
        marker(cv, m["from"], m["to"], m["width"], rgb(m.get("colour", pal["accent"])), seed=m.get("seed", 4), opacity=m.get("opacity", 0.8), passes=m.get("passes", 3))
    sub = d["subject"]
    cut = cut_subject(proj / sub["photo"], cache)
    cut = print_bw(cut, gain=sub.get("gain", 1.3)) if sub.get("mode", "bw") == "bw" else print_colour(cut)
    layer, pos = place_subject(cut, sub, d.get("face_px", 520), d.get("eyes_at", [940, 300]))
    cv.alpha_composite_safe(shadow_of(layer, s(26), 0.5), (pos[0] - s(26), pos[1] + s(16)))
    cv.alpha_composite_safe(layer, pos)
    for i, ln in enumerate(d.get("lines", [])):
        if ln.get("marker"):
            m = ln["marker"]
            marker(cv, m["from"], m["to"], m["width"], rgb(m.get("colour", pal["accent"])), seed=m.get("seed", 4), opacity=m.get("opacity", 0.92))
        words(cv, ln["text"], ln["box"], ln.get("font", d.get("font", "serif")), rgb(ln.get("colour", pal["ink"])), ln.get("align", "left"),
              track=ln.get("track", 0), rotate=ln.get("rotate", 0), shadow=tuple(ln["shadow"]) if ln.get("shadow") else None, press=ln.get("press", 0.25), seed=i + 3)
    for t in d.get("tags", []):
        tag(cv, t, pal)
    return finish(cv, d.get("vignette", 0.25))


def layout_count(d, pal, proj, cache):
    """A number as the picture. One colour field, the count set very large, the person (optional) standing in front
    of it so the head overlaps the figures, one real scrap as proof. Lines marked "behind" are drawn under the
    subject; the others on top. For a count out of a total."""
    ink, acc, pap = rgb(pal["ink"]), rgb(pal["accent"]), rgb(pal["paper"])
    cv = Canvas(paper((W * SS, H * SS), rgb(d.get("field", pal["accent"])), seed=d.get("seed", 6), grain=7, mottle=7))
    tc = rgb(d.get("text_colour", pal["paper"]))

    def line(i, ln):
        if ln.get("marker"):
            m = ln["marker"]
            marker(cv, m["from"], m["to"], m["width"], rgb(m.get("colour", pal["ink"])), seed=m.get("seed", 4), opacity=m.get("opacity", 0.97), passes=m.get("passes", 3))
        words(cv, ln["text"], ln["box"], ln.get("font", d.get("font", "cond")), rgb(ln["colour"]) if ln.get("colour") else tc, ln.get("align", "left"),
              track=ln.get("track", 0), rotate=ln.get("rotate", 0), shadow=tuple(ln["shadow"]) if ln.get("shadow") else None, press=ln.get("press", 0.3), seed=i + 2)

    def scrap(p):
        sc = doc_scrap(proj / p["page"], p["crop"], p["width"], tint=rgb(p.get("tint", "#fbf9f3")), rotate=p.get("rotate", -3), edges=p.get("edges", "tblr"),
                       seed=p.get("seed", 2), pad=p.get("pad", 14), highlight=p.get("highlight"), hl_colour=rgb(p.get("hl_colour", pal["accent"])))
        paste(cv, sc, (s(p["x"]), s(p["y"])), tuple(p.get("shadow", (6, 12, 16, 0.5))))
    for i, ln in enumerate(d["lines"]):
        if ln.get("behind"):
            line(i, ln)
    for p in d.get("pages", []):
        if not p.get("front"):
            scrap(p)
    if d.get("subject"):
        sub = d["subject"]
        cut = cut_subject(proj / sub["photo"], cache)
        cut = print_bw(cut, gain=sub.get("gain", 1.3)) if sub.get("mode", "bw") == "bw" else print_colour(cut, sub.get("sat", 0.82), sub.get("contrast", 1.12))
        layer, pos = place_subject(cut, sub, d.get("face_px", 600), d.get("eyes_at", [900, 330]))
        cv.alpha_composite_safe(shadow_of(layer, s(30), 0.6), (pos[0] - s(d.get("shadow_dx", 24)), pos[1] + s(14)))
        cv.alpha_composite_safe(layer, pos)
    for p in d.get("pages", []):
        if p.get("front"):
            scrap(p)
    for i, ln in enumerate(d["lines"]):
        if not ln.get("behind"):
            line(i, ln)
    return finish(cv, d.get("vignette", 0.4))


def backdrop(photo, size, tint, lo=0.16, hi=0.92, blur=2.5, focus=(0.5, 0.5), zoom=1.0):
    """A real photo as the back wall: cover-fit, grey, a little soft, printed in one ink (tint), so it sits behind
    the faces and never competes with them. zoom > 1 crops in around focus first."""
    im = ImageOps.grayscale(Image.open(photo).convert("RGB"))
    if zoom > 1:
        w, h = im.size
        cw, ch = w / zoom, h / zoom
        x0, y0 = (w - cw) * focus[0], (h - ch) * focus[1]
        im = im.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch)))
    im = ImageOps.autocontrast(ImageOps.fit(im, size, Image.LANCZOS, centering=tuple(focus)), cutoff=1)
    g = np.asarray(im.filter(ImageFilter.GaussianBlur(s(blur))), np.float32)[..., None] / 255
    return Image.fromarray(np.clip(np.array(tint, np.float32) * (lo + (hi - lo) * g), 0, 255).astype(np.uint8), "RGB")


def layout_duel(d, pal, proj, cache):
    """Two real faces, one each side: "left" and "right" (photo, eyes, face_h, mode, face_px, eyes_at, field). Put the
    better-known person at equal or larger size. "divide": kind tear / diagonal / none, x, lean (top minus bottom, in
    frame pixels), and "top" names the piece that lies over the other. With kind none both stand on one field ("field")
    and "front" names who overlaps whom. "background" (for the design, or inside one side) prints a real photo in one
    ink as the back wall. A subject with "over": true is drawn after the join, so the head crosses the divide. Lines
    and pages marked "behind" go under the heads; the rest on top. """
    ink, acc, pap = rgb(pal["ink"]), rgb(pal["accent"]), rgb(pal["paper"])
    size = (W * SS, H * SS)
    tc = rgb(d.get("text_colour", pal["paper"]))
    grade = d.get("grade", {})
    dv = d.get("divide", {})
    kind = dv.get("kind", "tear")

    def wall(side, seed):
        sp = d[side] if side else d
        c = Canvas(paper(size, rgb(sp.get("field", d.get("field", pal["ink"]))), seed=seed, grain=7, mottle=7))
        bg = sp.get("background") or d.get("background")
        if bg:
            b = backdrop(proj / bg["photo"], size, rgb(bg.get("tint", sp.get("field", d.get("field", pal["ink"])))), bg.get("lo", 0.16),
                         bg.get("hi", 0.92), bg.get("blur", 2.5), bg.get("focus", (0.5, 0.5)), bg.get("zoom", 1.0))
            c.im = Image.blend(c.im.convert("RGB"), b, bg.get("strength", 0.85)).convert("RGBA")
        return c

    def line(cv, i, ln):
        if ln.get("marker"):
            m = ln["marker"]
            marker(cv, m["from"], m["to"], m["width"], rgb(m.get("colour", pal["ink"])), seed=m.get("seed", 4), opacity=m.get("opacity", 0.97), passes=m.get("passes", 3))
        words(cv, ln["text"], ln["box"], ln.get("font", d.get("font", "cond")), rgb(ln["colour"]) if ln.get("colour") else tc, ln.get("align", "left"),
              track=ln.get("track", 0), rotate=ln.get("rotate", 0), shadow=tuple(ln["shadow"]) if ln.get("shadow") else None, press=ln.get("press", 0.3), seed=i + 2)

    def scrap(cv, p):
        sc = doc_scrap(proj / p["page"], p["crop"], p["width"], tint=rgb(p.get("tint", "#fbf9f3")), rotate=p.get("rotate", -3), edges=p.get("edges", "tblr"),
                       seed=p.get("seed", 2), pad=p.get("pad", 14), highlight=p.get("highlight"), hl_colour=rgb(p.get("hl_colour", pal["accent"])))
        paste(cv, sc, (s(p["x"]), s(p["y"])), tuple(p.get("shadow", (6, 12, 16, 0.5))))

    def under(cv):
        for i, ln in enumerate(d.get("lines", [])):
            if ln.get("behind"):
                line(cv, i, ln)
        for p in d.get("pages", []):
            if p.get("behind"):
                scrap(cv, p)

    def person(cv, side):
        sp = d[side]
        cut = cut_subject(proj / sp["photo"], cache)
        cut = print_bw(cut, gain=sp.get("gain", grade.get("gain", 1.3))) if sp.get("mode", "colour") == "bw" else print_colour(cut, sp.get("sat", grade.get("sat", 0.82)), sp.get("contrast", grade.get("contrast", 1.12)))
        layer, pos = place_subject(cut, sp, sp.get("face_px", 520), sp["eyes_at"])
        dx = sp.get("shadow_dx", 22 if side == "right" else -22)       # each shadow falls away from the middle
        cv.alpha_composite_safe(shadow_of(layer, s(30), sp.get("shadow", 0.6)), (pos[0] + s(dx), pos[1] + s(14)))
        cv.alpha_composite_safe(layer, pos)

    if kind == "none":
        cv = wall(None, d.get("seed", 6))
        under(cv)
        front = d.get("front", "left")
        for side in (("right", "left") if front == "left" else ("left", "right")):
            person(cv, side)
    else:
        x, lean = dv.get("x", W / 2), dv.get("lean", 0)
        xt, xb = s(x + lean / 2), s(x - lean / 2)
        if kind == "tear":
            pts = [(px + xt + (xb - xt) * max(0, min(1, py / (H * SS))), py) for px, py in tear_line(0, H * SS, seed=dv.get("seed", 11), rough=dv.get("rough", 9), drift=dv.get("drift", 26))]
        else:
            pts = [(xt + (xb - xt) * (-40 / (H * SS)), -40), (xb + (xb - xt) * (40 / (H * SS)), H * SS + 40)]
        halves = {}
        for side, seed in (("left", 3), ("right", 8)):
            c = wall(side, seed)
            under(c)
            if not d[side].get("over"):
                person(c, side)
            halves[side] = c.im
        top = dv.get("top", "right")
        bottom = "left" if top == "right" else "right"
        m = Image.new("L", size, 0)
        ImageDraw.Draw(m).polygon(([(W * SS, -40)] if top == "right" else [(0, -40)]) + pts + ([(W * SS, H * SS + 40)] if top == "right" else [(0, H * SS + 40)]), fill=255)
        cv = Canvas(halves[bottom])
        e = dv.get("edge", 5 if kind == "tear" else 0)                  # width of the white torn paper edge
        grown = m.filter(ImageFilter.MaxFilter(s(e) * 2 + 1)) if e else m
        sh = Image.new("RGBA", size, (0, 0, 0, 0))
        sh.putalpha(grown.filter(ImageFilter.GaussianBlur(s(dv.get("shadow_blur", 10)))).point(lambda v: int(v * dv.get("shadow", 0.6))))
        cv.alpha_composite_safe(sh, (s(-9 if top == "right" else 9), s(4)))
        if e:
            white = Image.new("RGBA", size, tuple(rgb(dv.get("edge_colour", pal["paper"]))) + (0,))
            white.putalpha(grown)
            cv.alpha_composite_safe(white, (0, 0))
        piece = halves[top].copy()
        piece.putalpha(m)
        cv.alpha_composite_safe(piece, (0, 0))
        for side in (bottom, top):
            if d[side].get("over"):
                person(cv, side)
    for p in d.get("pages", []):
        if not p.get("behind"):
            scrap(cv, p)
    for mk in d.get("markers", []):
        marker(cv, mk["from"], mk["to"], mk["width"], rgb(mk.get("colour", pal["accent"])), seed=mk.get("seed", 4), opacity=mk.get("opacity", 0.9), passes=mk.get("passes", 3))
    for i, ln in enumerate(d.get("lines", [])):
        if not ln.get("behind"):
            line(cv, i, ln)
    for t in d.get("tags", []):
        tag(cv, t, pal)
    return finish(cv, d.get("vignette", 0.4))


def seat_grid(size, g, pal):
    """The chamber as a chart: one chair per seat, coloured by how the seat voted. "counts" is a list of
    [number, style] in drawing order (styles: lit, pale, empty, absent); seats fill column by column from "start"
    (right or left). A chart of confirmed numbers, drawn by us; it is not a picture of the real seating plan."""
    w, h = size
    cols, rows = g.get("cols", 15), g.get("rows", 8)
    x0, y0, x1, y1 = [s(v) for v in g.get("box", (0, 0, W, H))]
    cw, ch = (x1 - x0) / cols, (y1 - y0) / rows
    acc, pap = rgb(g.get("lit", pal["accent"])), rgb(pal["paper"])
    styles = []
    for n, st in g["counts"]:
        styles += [st] * n
    assert len(styles) == cols * rows, "seat grid: counts must add up to cols x rows"
    im = Image.new("RGBA", size, (0, 0, 0, 0))
    glow = Image.new("RGBA", size, (0, 0, 0, 0))
    dr, dg = ImageDraw.Draw(im), ImageDraw.Draw(glow)
    k = g.get("fill", 0.74)
    for i, st in enumerate(styles):
        c, r = divmod(i, rows)
        if g.get("start", "right") == "right":
            c = cols - 1 - c
        cx, cy = x0 + (c + 0.5) * cw, y0 + (r + 0.5) * ch
        bw, bh = cw * k, ch * k
        l, t = cx - bw / 2, cy - bh / 2
        back = [l + bw * 0.10, t, l + bw * 0.90, t + bh * 0.66]            # the chair back
        seat = [l, t + bh * 0.52, l + bw, t + bh * 0.84]                    # the seat with its arms
        stem = [cx - bw * 0.07, t + bh * 0.84, cx + bw * 0.07, t + bh * 0.95]
        foot = [cx - bw * 0.30, t + bh * 0.94, cx + bw * 0.30, t + bh]
        rad = int(bw * 0.2)
        if st in ("lit", "pale"):
            col = acc + (255,) if st == "lit" else pap + (int(255 * g.get("pale", 0.3)),)
            for box in (back, seat):
                dr.rounded_rectangle(box, rad, fill=col)
            dr.rectangle(stem, fill=col)
            dr.rounded_rectangle(foot, int(bh * 0.03), fill=col)
            if st == "lit":
                hi = tuple(min(255, int(v * 1.35 + 30)) for v in acc) + (255,)
                dr.rounded_rectangle([back[0] + bw * 0.09, back[1] + bh * 0.07, back[2] - bw * 0.09, back[1] + bh * 0.40], int(rad * 0.7), fill=hi)
                dg.rounded_rectangle([l - bw * 0.1, t - bh * 0.1, l + bw * 1.1, t + bh * 1.1], rad, fill=acc + (150,))
        else:
            col = pap + (int(255 * g.get("empty", 0.5 if st == "empty" else 0.22)),)
            lw = max(2, int(bw * 0.05))
            dr.rounded_rectangle(back, rad, outline=col, width=lw)
            dr.rounded_rectangle(seat, rad, outline=col, width=lw)
            dr.rectangle(stem, fill=col)
            dr.rounded_rectangle(foot, int(bh * 0.03), fill=col)
    out = glow.filter(ImageFilter.GaussianBlur(s(g.get("glow", 14))))
    out.alpha_composite(im)
    return out


def big_page(page, p, size):
    """A real page capture blown up as the wall: cropped (shares of the page), scaled to "width" frame pixels, kept
    in its own colours or printed grey, highlighter strokes over whole rows, then turned by "rotate" degrees. Nothing
    on the page is redrawn."""
    im = Image.open(page).convert("RGB")
    pw, ph = im.size
    c = p["crop"]
    im = im.crop((int(c[0] * pw), int(c[1] * ph), int(c[2] * pw), int(c[3] * ph)))
    k = s(p["width"]) / im.size[0]
    im = im.resize((int(im.size[0] * k), int(im.size[1] * k)), Image.LANCZOS)
    if p.get("grey", False):
        im = ImageEnhance.Contrast(ImageOps.grayscale(im)).enhance(p.get("contrast", 1.2)).convert("RGB")
    if p.get("tint"):
        im = ImageChops.multiply(im, Image.new("RGB", im.size, rgb(p["tint"])))
    cv = Canvas(im)
    iw, ih = im.size[0] / SS, im.size[1] / SS
    for j, hl in enumerate(p.get("highlights", [])):            # (x0, y, x1, height) as shares of the crop
        marker(cv, (hl[0] * iw, hl[1] * ih), (hl[2] * iw, (hl[1] - 0.004) * ih), hl[3] * ih, rgb(p.get("hl_colour", "#7fe0b0")),
               seed=p.get("seed", 2) + j, opacity=p.get("hl_opacity", 0.9), multiply=True, passes=2)
    for j, st in enumerate(p.get("strokes", [])):               # underline in solid marker: (x0, y, x1, height)
        marker(cv, (st[0] * iw, st[1] * ih), (st[2] * iw, (st[1] - 0.004) * ih), st[3] * ih, rgb(p.get("stroke_colour", "#1f7a5a")),
               seed=p.get("seed", 2) + 9 + j, opacity=0.96, passes=3)
    out = cv.im
    if p.get("rotate"):
        out = out.rotate(p["rotate"], resample=Image.BICUBIC, expand=True)
    return out


def shade(size, sh):
    """A soft dark (or light) pool so type or a face separates from a busy wall: box in frame pixels, feathered."""
    x0, y0, x1, y1 = [s(v) for v in sh["box"]]
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rectangle([x0, y0, x1, y1], fill=int(255 * sh.get("opacity", 0.6)))
    m = m.filter(ImageFilter.GaussianBlur(s(sh.get("feather", 60))))
    out = Image.new("RGBA", size, rgb(sh.get("colour", "#000000")) + (0,))
    out.putalpha(m)
    return out


def logo_tag(proj, t, pal):
    """A real party logo, unaltered, on a paper card, with an optional number set beside or under it."""
    lg = Image.open(proj / t["logo"]).convert("RGBA")
    lw = s(t["logo_w"])
    lg = lg.resize((lw, int(lg.size[1] * lw / lg.size[0])), Image.LANCZOS)
    pad = s(t.get("pad", 12))
    num = t.get("text")
    nh = s(t.get("num_h", 0)) if num else 0
    side = t.get("num_side", "right")
    if num:
        f = font(t.get("font", "cond"), 10)
        size_f = 10
        while f.getbbox(num)[3] - f.getbbox(num)[1] < nh:
            size_f += 2
            f = font(t.get("font", "cond"), size_f)
        l, tp, r, b = f.getbbox(num)
        nw = r - l
    else:
        nw = 0
    if side == "right":
        cw, chh = lw + (nw + pad if num else 0) + 2 * pad, max(lg.size[1], nh) + 2 * pad
    else:
        cw, chh = max(lw, nw) + 2 * pad, lg.size[1] + (nh + pad if num else 0) + 2 * pad
    card = paper((cw, chh), rgb(t.get("card", pal["paper"])), seed=t.get("seed", 5), grain=4, mottle=3).convert("RGBA")
    if side == "right":
        card.alpha_composite(lg, (pad, (chh - lg.size[1]) // 2))
        if num:
            ImageDraw.Draw(card).text((pad * 2 + lw - l, (chh - nh) // 2 - tp), num, font=f, fill=rgb(t.get("num_colour", pal["ink"])))
    else:
        card.alpha_composite(lg, ((cw - lw) // 2, pad))
        if num:
            ImageDraw.Draw(card).text(((cw - nw) // 2 - l, pad * 2 + lg.size[1] - tp), num, font=f, fill=rgb(t.get("num_colour", pal["ink"])))
    card.putalpha(torn_rect(card.size, seed=t.get("seed", 5), rough=s(2), edges=t.get("edges", "tblr")))
    if t.get("rotate"):
        card = card.rotate(t["rotate"], resample=Image.BICUBIC, expand=True)
    return card


def film_print(im, spec):
    """Colour-correct a film plate evenly over the whole picture (gains per channel, saturation, contrast, warmth). No local changes."""
    a = im.getchannel("A") if im.mode == "RGBA" else None
    x = np.asarray(im.convert("RGB"), np.float32) * np.array(spec.get("gains", (1, 1, 1)), np.float32)
    x = (x - 118) * spec.get("contrast", 1.0) + 118 + spec.get("lift", 0)
    out = ImageEnhance.Color(Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))).enhance(spec.get("sat", 1.0))
    if a is not None:
        out = out.convert("RGBA")
        out.putalpha(a)
    return out


def halftone(im, cell=7, strength=0.5, angle=20):
    """Newsprint dots over a grey print (alpha kept): makes a small archive frame read as print, not as a blurred photo."""
    a = im.getchannel("A")
    g = np.asarray(ImageOps.grayscale(im.convert("RGB")), np.float32) / 255
    yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]].astype(np.float32)
    t = math.radians(angle)
    u, v = (xx * math.cos(t) + yy * math.sin(t)) * math.pi / cell, (yy * math.cos(t) - xx * math.sin(t)) * math.pi / cell
    dots = np.clip((g - (0.5 - 0.5 * np.cos(u) * np.cos(v)) * 0.9) * 3.2 + 0.5, 0, 1)
    out = Image.fromarray(np.clip((g * (1 - strength) + dots * strength) * 255, 0, 255).astype(np.uint8), "L").convert("RGBA")
    out.putalpha(a)
    return out


def photo_card(photo, L):
    """A real film frame or photo as a print with a plain paper border (no text, no fake wear), turned by "rotate"."""
    im = Image.open(photo).convert("RGB")
    c = L.get("crop", (0, 0, 1, 1))
    im = im.crop((int(c[0] * im.size[0]), int(c[1] * im.size[1]), int(c[2] * im.size[0]), int(c[3] * im.size[1])))
    b, w = s(L.get("border", 24)), s(L["width"])
    im = film_print(im.resize((w - 2 * b, int(im.size[1] * (w - 2 * b) / im.size[0])), Image.LANCZOS), L)
    card = paper((w, im.size[1] + 2 * b), rgb(L.get("card", "#f3ead4")), seed=4, grain=4, mottle=3).convert("RGBA")
    card.paste(im, (b, b))
    return card.rotate(L.get("rotate", 0), resample=Image.BICUBIC, expand=True)


def rubber_stamp(L, pal):
    """Our own stamp mark: a solid ink block with the words left open in paper white, uneven ink, slightly turned."""
    w, h = s(L["w"]), s(L["h"])
    col, pap = rgb(L.get("colour", pal["accent"])), rgb(pal["paper"])
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = s(10)
    d.rounded_rectangle([0, 0, w - 1, h - 1], r, fill=col + (255,))
    g = s(9)
    d.rounded_rectangle([g, g, w - 1 - g, h - 1 - g], r - s(3), outline=pap + (255,), width=s(4))
    cv = Canvas(im)
    for i, (txt, box) in enumerate(L["lines"]):
        words(cv, txt, box, L.get("font", "cond"), pap, "center", press=0, seed=i)
    rng = np.random.default_rng(L.get("seed", 3))
    n = np.asarray(Image.fromarray(rng.normal(0, 1, (h // 5 + 1, w // 5 + 1)).astype(np.float32)).resize((w, h), Image.BICUBIC))
    slow = np.asarray(Image.fromarray(rng.normal(0, 1, (h // 90 + 2, w // 90 + 2)).astype(np.float32)).resize((w, h), Image.BICUBIC))
    a = np.asarray(cv.im.getchannel("A"), np.float32) * np.clip(1 - np.clip(n + slow * 0.6 - 1.75, 0, 1) * L.get("wear", 0.7), 0, 1)
    out = cv.im.copy()
    out.putalpha(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)))
    return out.rotate(L.get("rotate", 0), resample=Image.BICUBIC, expand=True)


def typed_list(L, pal):
    """Our own typed prop on manila paper: a heading, numbered lines; "strike" crosses one out, "cover" hides one under a strip of
    carbon paper. Never presented as the real page."""
    w, h = s(L["w"]), s(L["h"])
    cv = Canvas(paper((w, h), rgb(L.get("sheet", "#d9bd84")), seed=8, grain=6, mottle=6))
    ink = rgb(L.get("ink", pal["ink"]))
    dark = rgb(L.get("strip", "#1b2740"))
    W0, m = L["w"], L.get("margin", 34)
    for i, (txt, y, hh) in enumerate(L["heading"]):
        words(cv, txt, (m, y, W0 - 2 * m, hh), L.get("font", "type"), ink, "left", press=0.25, seed=i)
    if L.get("rule"):
        ImageDraw.Draw(cv.im).rectangle([s(m), s(L["rule"]), w - s(m), s(L["rule"] + 4)], fill=ink + (255,))
    for i, r in enumerate(L["rows"]):
        y, hh = r["y"], r["h"]
        if r.get("num"):
            words(cv, r["num"], (m, y, r.get("num_w", 70), hh), L.get("font", "type"), ink, "left", press=0.25, seed=i + 5)
        x = m + r.get("num_w", 70) + 14 if r.get("num") else m
        if r.get("cover"):
            st = paper((s(W0 - x - m - r.get("short", 0)), s(hh)), dark, seed=20 + i, grain=5, mottle=5).convert("RGBA")
            paste(cv, st.rotate(r.get("tilt", 0.6), resample=Image.BICUBIC, expand=True), (s(x), s(y)), (2, 4, 5, 0.4))
        else:
            words(cv, r["text"], (x, y, W0 - x - m, hh), L.get("font", "type"), ink, "left", press=0.25, seed=i + 9)
        if r.get("strike"):
            for j, k in enumerate(r["strike"]):
                marker(cv, k[0:2], k[2:4], k[4], rgb(pal["accent"]), seed=5 + j, opacity=0.95)
    return cv.im.rotate(L.get("rotate", 0), resample=Image.BICUBIC, expand=True)


def layout_scene(d, pal, proj, cache):
    """A built scene: "layers" are drawn in order, back to front, so the background can be a story device made of the
    story's own material (the chamber as a seat chart, a real page blown up, a real room) behind one sharp hero.
    Layer kinds (card = real photo as a bordered print, cutout = ready-cut object, stamp = our own
    ink stamp, typed = our own typed list): wall (real photo in one ink), seats (seat chart), page (real page, large), blur (soften everything
    drawn so far: depth), shade (soft dark pool), person (cut-out; keys as in duel), logo (real logo on a paper card
    with a number), marker, line (one line of capitals), tag. Top-level "words" lists the words for the count and
    "face_px" the lead face. """
    size = (W * SS, H * SS)
    cv = Canvas(paper(size, rgb(d.get("field", pal["ink"])), seed=d.get("seed", 6), grain=d.get("grain", 7), mottle=7))
    tc = rgb(d.get("text_colour", pal["paper"]))
    for i, L in enumerate(d["layers"]):
        k = L["kind"]
        if k == "wall":
            b = backdrop(proj / L["photo"], size, rgb(L.get("tint", pal["ink"])), L.get("lo", 0.16), L.get("hi", 0.92), L.get("blur", 2.5),
                         L.get("focus", (0.5, 0.5)), L.get("zoom", 1.0))
            cv.im = Image.blend(cv.im.convert("RGB"), b, L.get("strength", 0.85)).convert("RGBA")
        elif k == "seats":
            cv.alpha_composite_safe(seat_grid(size, L, pal), (0, 0))
        elif k == "page":
            pg = big_page(proj / L["page"], L, size)
            paste(cv, pg, (s(L["x"]), s(L["y"])), tuple(L["shadow"]) if L.get("shadow") else None)
        elif k == "blur":
            cv.im = cv.im.filter(ImageFilter.GaussianBlur(s(L.get("radius", 2))))
            if L.get("dim"):
                cv.im = ImageEnhance.Brightness(cv.im.convert("RGB")).enhance(L["dim"]).convert("RGBA")
        elif k == "shade":
            cv.alpha_composite_safe(shade(size, L), (0, 0))
        elif k == "person":
            cut = cut_subject(proj / L["photo"], cache)
            cut = print_bw(cut, gain=L.get("gain", 1.3)) if L.get("mode", "colour") == "bw" else print_colour(cut, L.get("sat", 0.82), L.get("contrast", 1.12))
            layer, pos = place_subject(cut, L, L.get("face_px", 520), L["eyes_at"])
            if L.get("halftone"):
                layer = halftone(layer, s(L["halftone"].get("cell", 3.2)), L["halftone"].get("strength", 0.4))
            if L.get("erode"):                                   # pull the mask in a little, so no light fringe of the old wall is left
                layer.putalpha(layer.getchannel("A").filter(ImageFilter.MinFilter(2 * s(L["erode"]) + 1)).filter(ImageFilter.GaussianBlur(s(0.8))))
            if L.get("rim"):                                     # a thin light edge from the wall behind, inside the cut-out only
                a = layer.getchannel("A")
                inner = ImageChops.subtract(a, a.filter(ImageFilter.MinFilter(2 * s(L["rim"].get("w", 3)) + 1))).filter(ImageFilter.GaussianBlur(s(2)))
                rim = Image.new("RGBA", layer.size, rgb(L["rim"].get("colour", pal["accent"])) + (0,))
                rim.putalpha(ImageChops.multiply(inner, a).point(lambda v: int(v * L["rim"].get("opacity", 0.5))))
                layer = layer.copy()
                layer.alpha_composite(rim)
            cv.alpha_composite_safe(shadow_of(layer, s(L.get("shadow_blur", 30)), L.get("shadow", 0.6), grow=L.get("shadow_grow", 0)), (pos[0] + s(L.get("shadow_dx", 18)), pos[1] + s(14)))
            cv.alpha_composite_safe(layer, pos)
        elif k == "cutout":                                      # a ready-cut object (RGBA plate): w = width, x/y = top left
            o = Image.open(proj / L["photo"]).convert("RGBA")
            c = L.get("crop", (0, 0, 1, 1))
            o = o.crop((int(c[0] * o.size[0]), int(c[1] * o.size[1]), int(c[2] * o.size[0]), int(c[3] * o.size[1])))
            o = film_print(o.resize((s(L["w"]), int(o.size[1] * s(L["w"]) / o.size[0])), Image.LANCZOS), L)
            paste(cv, o, (s(L["x"]), s(L["y"])), tuple(L.get("shadow", (-14, 12, 22, 0.55))))
        elif k == "card":
            paste(cv, photo_card(proj / L["photo"], L), (s(L["x"]), s(L["y"])), tuple(L.get("shadow", (8, 14, 20, 0.6))))
        elif k == "stamp":
            paste(cv, rubber_stamp(L, pal), (s(L["x"]), s(L["y"])), tuple(L["shadow"]) if L.get("shadow") else None)
        elif k == "typed":
            paste(cv, typed_list(L, pal), (s(L["x"]), s(L["y"])), tuple(L.get("shadow", (10, 16, 22, 0.6))))
        elif k == "logo":
            paste(cv, logo_tag(proj, L, pal), (s(L["x"]), s(L["y"])), tuple(L.get("shadow", (5, 9, 12, 0.55))))
        elif k == "marker":
            marker(cv, L["from"], L["to"], L["width"], rgb(L.get("colour", pal["accent"])), seed=L.get("seed", 4), opacity=L.get("opacity", 0.95), passes=L.get("passes", 3))
        elif k == "line":
            words(cv, L["text"], L["box"], L.get("font", d.get("font", "cond")), rgb(L["colour"]) if L.get("colour") else tc, L.get("align", "left"),
                  track=L.get("track", 0), rotate=L.get("rotate", 0), shadow=tuple(L["shadow"]) if L.get("shadow") else None, press=L.get("press", 0.3), seed=i + 2)
        elif k == "tag":
            tag(cv, L, pal)
    return finish(cv, d.get("vignette", 0.4))


LAYOUTS = {"split": layout_split, "stare": layout_stare, "sheet": layout_sheet, "count": layout_count, "duel": layout_duel, "scene": layout_scene}


# ---------- checks ----------
def measure(img, d):
    g = np.asarray(ImageOps.grayscale(img), np.float32) / 255
    small = np.asarray(ImageOps.grayscale(img.resize((168, 94), Image.LANCZOS)), np.float32) / 255
    n_words = len(" ".join(d.get("words", []) + [l["text"] for l in d.get("lines", [])] + [t["text"] for t in d.get("tags", [])]).split())
    faces = [d[k].get("face_px", 520) for k in ("left", "right") if isinstance(d.get(k), dict)] or [d.get("face_px", 0)]
    return {"words": n_words, "face_share_of_height": round(max(faces) / H, 2), **({"face_shares": [round(f / H, 2) for f in faces]} if len(faces) > 1 else {}),
            "contrast_full": round(float(g.std()), 3), "contrast_at_168": round(float(small.std()), 3),
            "dark_share": round(float((g < 0.25).mean()), 2), "light_share": round(float((g > 0.75).mean()), 2)}


def phone_sheet(out_dir, ids, extra=()):
    """Every design the way a viewer meets it: 168x94 (suggested column) and 336x188 (phone feed), on white and dark."""
    files = [(i, out_dir / f"thumbnail_{i}.png") for i in ids] + [(Path(e).stem, Path(e)) for e in extra]
    files = [(i, f) for i, f in files if f.exists()]
    sheet = Image.new("RGB", (40 + len(files) * 376, 420), (255, 255, 255))
    ImageDraw.Draw(sheet).rectangle([0, 210, sheet.size[0], 420], fill=(15, 15, 15))
    for k, (i, f) in enumerate(files):
        im = Image.open(f).convert("RGB")
        sheet.paste(im.resize((336, 188), Image.LANCZOS), (20 + k * 376, 11))
        sheet.paste(im.resize((168, 94), Image.LANCZOS), (20 + k * 376, 210 + 58))
        sheet.paste(im.resize((120, 68), Image.LANCZOS), (20 + k * 376 + 196, 210 + 71))
    dst = out_dir / "previews_and_tests" / "thumb_phone_check.png"
    dst.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dst)
    strip = Image.new("RGB", (len(files) * 178 + 10, 114), (255, 255, 255))
    for k, (i, f) in enumerate(files):
        strip.paste(Image.open(f).convert("RGB").resize((168, 94), Image.LANCZOS), (10 + k * 178, 10))
    strip.save(dst.with_name("thumb_168_strip.png"))
    return dst


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    proj = Path(sys.argv[1])
    proj = proj if proj.is_absolute() else ROOT / proj
    spec = json.loads((proj / "thumb_compose.json").read_text())
    only = [a for a in sys.argv[2:] if not a.startswith("--")]
    out = proj / "output"
    cache = ROOT / "cache" / "thumb_compose" / proj.name
    report = {}
    for d in spec["designs"]:
        if only and d["id"] not in only:
            continue
        f = out / f"thumbnail_{d['id']}.png"
        if "--check" not in sys.argv:
            LAYOUTS[d["layout"]](d, spec["palette"], proj, cache).save(f)
            if d.get("also_1920") and getattr(finish, "big", None) is not None:
                big = finish.big.resize((1920, 1080), Image.LANCZOS)
                n = np.random.default_rng(9).normal(0, 2.2, (1080, 1920, 1))
                Image.fromarray(np.clip(np.asarray(big, np.float32) + n, 0, 255).astype(np.uint8)).save(out / f"thumbnail_{d['id']}_1920.png")
        if f.exists():
            report[d["id"]] = {"layout": d["layout"], "idea": d.get("idea", ""), **measure(Image.open(f).convert("RGB"), d)}
            print("[thumb_compose]", d["id"], report[d["id"]])
    ids = [d["id"] for d in spec["designs"]]
    print("[thumb_compose] phone check:", phone_sheet(out, ids, [proj / e for e in spec.get("compare_with", [])]))
    pick = spec.get("pick")
    if pick and (out / f"thumbnail_{pick}.png").exists() and not only and "--check" not in sys.argv:
        shutil.copy(out / f"thumbnail_{pick}.png", out / "thumbnail_long.png")
        if spec.get("title_card", False):
            Image.open(out / f"thumbnail_{pick}.png").resize((1920, 1080), Image.LANCZOS).save(out / "title_card_art.png")
    if not only:
        (out / "THUMB_COMPOSE.json").write_text(json.dumps({"pick": pick, "palette": spec["palette"], "designs": report}, indent=1))


if __name__ == "__main__":
    main()
