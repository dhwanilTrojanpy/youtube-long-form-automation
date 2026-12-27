#!/usr/bin/env python3
"""Animation + editing engine (Pillow frames piped into ffmpeg).

Per shot: Ken Burns camera move (slow zoom + pan), cinematic vignette and grain,
crossfades (long) or punch-in cuts (Shorts), animated on-screen titles, and
word-synced captions (Shorts: big 1-3 word pop-up captions with the spoken word
highlighted; long: clean two-line subtitles). Audio: narration ducked over the
music bed and normalised to YouTube's -14 LUFS.
"""
import math, random, subprocess, textwrap
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

FONT_DIR = Path("/System/Library/Fonts/Supplemental")
FONTS = {"impact": FONT_DIR / "Impact.ttf", "black": FONT_DIR / "Arial Black.ttf", "bold": FONT_DIR / "Arial Bold.ttf"}

FORMATS = {
    "long": {"W": 1920, "H": 1080, "fps": 24, "xfade": 0.4, "min_shot": 3.5, "bitrate": "12M"},
    "short": {"W": 1080, "H": 1920, "fps": 30, "xfade": 0.0, "min_shot": 1.8, "bitrate": "10M"},
}
OVERSCAN = 1.16  # how much bigger the source canvas is than the frame (room to move)


def font(kind, size):
    p = FONTS.get(kind)
    try:
        return ImageFont.truetype(str(p), size)
    except Exception:
        return ImageFont.load_default(size)


# ---------------------------------------------------------------- canvases
def vignette(w, h, strength=0.55):
    m = Image.radial_gradient("L").resize((w, h))  # 0 centre -> 255 edge
    m = m.point(lambda v: int(min(255, max(0, (v - 90) * 1.6)) * strength))
    black = Image.new("RGB", (w, h), (0, 0, 0))
    return black, m


def prepare_canvas(img_path, W, H, grade=True, seed=0):
    """Fit the source onto an overscanned canvas. Mismatched aspect (e.g. a landscape
    photo in a vertical Short) gets a blurred fill behind it instead of a hard crop."""
    cw, ch = int(W * OVERSCAN), int(H * OVERSCAN)
    im = Image.open(img_path).convert("RGB")
    src_ar, dst_ar = im.width / im.height, cw / ch
    if max(src_ar / dst_ar, dst_ar / src_ar) > 1.35:
        bg = ImageOps.fit(im, (cw // 4, ch // 4)).filter(ImageFilter.GaussianBlur(12)).resize((cw, ch))
        bg = Image.blend(bg, Image.new("RGB", (cw, ch), (0, 0, 0)), 0.35)
        fg = ImageOps.contain(im, (cw, int(ch * 0.98)))
        if fg.width < cw * 0.95 and src_ar > dst_ar:
            fg = ImageOps.contain(im, (cw, ch))
        bg.paste(fg, ((cw - fg.width) // 2, (ch - fg.height) // 2))
        im = bg
    else:  # portraits: keep the top (faces) rather than the middle
        im = ImageOps.fit(im, (cw, ch), Image.LANCZOS, centering=(0.5, 0.3 if im.height > im.width else 0.5))
    if grade:  # teal-orange-ish documentary grade + contrast
        r, g, b = im.split()
        r = r.point(lambda v: min(255, int(v * 1.04 + 4)))
        b = b.point(lambda v: min(255, int(v * 0.96 + 6)))
        im = Image.merge("RGB", (r, g, b))
        im = ImageOps.autocontrast(im, cutoff=1)
    black, mask = vignette(cw, ch)
    im = Image.composite(black, im, mask)
    rnd = random.Random(seed)
    noise = Image.effect_noise((cw // 2, ch // 2), 40 + rnd.randint(0, 10)).resize((cw, ch)).convert("RGB")
    return Image.blend(im, noise, 0.035)


def camera(t01, move, cw, ch):
    """Return crop box (x0,y0,x1,y1) on the overscanned canvas (cw x ch) for progress t01."""
    e = 0.5 - 0.5 * math.cos(math.pi * t01)  # ease in-out
    z0, z1, (px0, py0), (px1, py1) = move
    z = z0 + (z1 - z0) * e
    bw, bh = cw / z, ch / z
    px = px0 + (px1 - px0) * e; py = py0 + (py1 - py0) * e
    x0 = (cw - bw) * px; y0 = (ch - bh) * py
    # scale so the crop maps exactly to W x H aspect
    x0 = min(max(0.0, x0), cw - bw); y0 = min(max(0.0, y0), ch - bh)
    return (x0, y0, x0 + bw, y0 + bh)


def random_move(rnd, punch=False):
    zin = rnd.random() < 0.6
    a, b = (1.0, 1.12) if zin else (1.12, 1.0)
    if punch:
        a, b = 1.04, 1.16
    p0 = (rnd.uniform(0.2, 0.8), rnd.uniform(0.25, 0.75))
    p1 = (min(1, max(0, p0[0] + rnd.uniform(-0.35, 0.35))), min(1, max(0, p0[1] + rnd.uniform(-0.2, 0.2))))
    return (a, b, p0, p1)


# ---------------------------------------------------------------- text
def draw_text_block(text, fnt, max_w, fill=(255, 255, 255), stroke=6, highlight_idx=None,
                    hl=(255, 214, 10), line_gap=1.15, align="center", shadow=True):
    words = text.split()
    d = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
    widest = max((d.textlength(w, font=fnt) for w in words), default=0)
    if widest > max_w and hasattr(fnt, "font_variant"):  # shrink so no single word is cut off
        fnt = fnt.font_variant(size=max(10, int(fnt.size * max_w / widest * 0.97)))
        stroke = max(2, int(stroke * max_w / widest))
    sp = d.textlength(" ", font=fnt)
    lines, cur, curw = [], [], 0
    for i, w in enumerate(words):
        ww = d.textlength(w, font=fnt)
        if cur and curw + sp + ww > max_w:
            lines.append(cur); cur, curw = [], 0
        cur.append((i, w, ww)); curw += (sp if len(cur) > 1 else 0) + ww
    if cur:
        lines.append(cur)
    asc, desc = fnt.getmetrics()
    lh = int((asc + desc) * line_gap)
    H = lh * len(lines) + stroke * 4 + 20
    W = int(max_w + stroke * 4 + 20)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    y = stroke * 2 + 10
    for line in lines:
        lw = sum(x[2] for x in line) + sp * (len(line) - 1)
        x = (W - lw) / 2 if align == "center" else stroke * 2 + 10
        for i, w, ww in line:
            col = hl if (highlight_idx is not None and i == highlight_idx) else fill
            if shadow:
                dr.text((x + 4, y + 6), w, font=fnt, fill=(0, 0, 0, 150), stroke_width=stroke, stroke_fill=(0, 0, 0, 150))
            dr.text((x, y), w, font=fnt, fill=col, stroke_width=stroke, stroke_fill=(0, 0, 0))
            x += ww + sp
        y += lh
    return im.crop(im.getbbox() or (0, 0, W, H))


def caption_chunks(words, fmt):
    """Group timed words into caption chunks."""
    max_words = 3 if fmt == "short" else 7
    max_chars = 18 if fmt == "short" else 46
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        text = " ".join(x["w"] for x in cur)
        if len(cur) >= max_words or len(text) >= max_chars or w["w"][-1:] in ".!?,;:":
            chunks.append(cur); cur = []
    if cur:
        chunks.append(cur)
    return [{"s": c[0]["s"], "e": c[-1]["e"], "words": c} for c in chunks]


class Captions:
    def __init__(self, timeline, fmt, W, H):
        self.fmt, self.W, self.H = fmt, W, H
        words = [w for sc in timeline["scenes"] for w in sc["words"]]
        self.chunks = caption_chunks(words, fmt)
        if fmt == "short":
            self.font = font("impact", 118); self.maxw = int(W * 0.84); self.cy = int(H * 0.66)
        else:
            self.font = font("bold", 50); self.maxw = int(W * 0.72); self.cy = int(H * 0.86)
        self._cache = {}
        self.i = 0

    def at(self, t):
        # chunks are sorted; walk forward
        while self.i < len(self.chunks) - 1 and t >= self.chunks[self.i + 1]["s"]:
            self.i += 1
        c = self.chunks[self.i] if self.chunks else None
        if not c or t < c["s"] - 0.05 or t > c["e"] + 0.25:
            # find exact chunk (after seeking)
            for j, cc in enumerate(self.chunks):
                if cc["s"] - 0.05 <= t <= cc["e"] + 0.25:
                    self.i, c = j, cc; break
            else:
                return None, None
        hi = None
        if self.fmt == "short":
            for k, w in enumerate(c["words"]):
                if w["s"] <= t:
                    hi = k
        key = (self.i, hi)
        if key not in self._cache:
            text = " ".join(w["w"] for w in c["words"])
            if self.fmt == "short":
                text = text.upper()
                img = draw_text_block(text, self.font, self.maxw, stroke=9, highlight_idx=hi)
            else:
                img = draw_text_block(text, self.font, self.maxw, stroke=4, shadow=True)
            if len(self._cache) > 64:
                self._cache.clear()
            self._cache[key] = img
        img = self._cache[key]
        age = t - c["s"]
        if self.fmt == "short" and age < 0.1:  # pop-in animation
            s = 0.82 + 1.8 * max(0, age)
            img = img.resize((max(1, int(img.width * s)), max(1, int(img.height * s))), Image.BILINEAR)
        pos = ((self.W - img.width) // 2, self.cy - img.height // 2)
        return img, pos

    def srt(self, path):
        def ts(x):
            h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
            return f"{h:02d}:{m:02d}:{int(s):02d},{int((s - int(s)) * 1000):03d}"
        words = [w for c in self.chunks for w in c["words"]]
        long_chunks = caption_chunks(words, "long")
        out = []
        for i, c in enumerate(long_chunks, 1):
            end = c["e"] + 0.1
            if i < len(long_chunks):
                end = min(end, long_chunks[i]["s"])
            out += [str(i), f"{ts(c['s'])} --> {ts(end)}", " ".join(w["w"] for w in c["words"]), ""]
        Path(path).write_text("\n".join(out))


@lru_cache(maxsize=32)
def title_card(text, fmt, W):
    if fmt == "short":
        return draw_text_block(text.upper(), font("impact", 96), int(W * 0.9), fill=(255, 255, 255), stroke=8,
                               highlight_idx=None)
    return draw_text_block(text.upper(), font("black", 64), int(W * 0.7), fill=(255, 235, 200), stroke=5)


# ---------------------------------------------------------------- shots
def build_shots(timeline, scene_visuals, fmt, seed=0):
    """scene_visuals: list (per scene) of image paths. Splits each scene's time
    across its images. Returns list of shots {path,start,end,move,scene}."""
    F = FORMATS[fmt]; rnd = random.Random(seed)
    shots = []
    for sc, paths in zip(timeline["scenes"], scene_visuals):
        dur = sc["end"] - sc["start"]
        n = max(1, min(len(paths), int(dur // F["min_shot"]) or 1))
        step = dur / n
        for k in range(n):
            shots.append({"path": paths[k], "start": sc["start"] + k * step, "end": sc["start"] + (k + 1) * step,
                          "move": random_move(rnd, punch=(fmt == "short")), "scene": sc["index"]})
    shots[0]["start"] = 0.0
    shots[-1]["end"] = max(shots[-1]["end"], timeline["duration"])
    return shots


def render(timeline, scene_visuals, scenes, fmt, audio_path, out_path, seed=0, log=print):
    F = FORMATS[fmt]; W, H, fps = F["W"], F["H"], F["fps"]
    shots = build_shots(timeline, scene_visuals, fmt, seed)
    caps = Captions(timeline, fmt, W, H)
    total = timeline["duration"]; nframes = int(math.ceil(total * fps))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps),
           "-i", "-", "-i", str(audio_path), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "21", "-pix_fmt", "yuv420p", "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
           "-movflags", "+faststart", "-shortest", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    canvases = {}

    def canvas(i):
        if i not in canvases:
            if len(canvases) > 3:
                canvases.pop(min(canvases))
            canvases[i] = prepare_canvas(shots[i]["path"], W, H, seed=seed + i)
        return canvases[i]

    def shot_frame(i, t):
        s = shots[i]
        span = (s["end"] - s["start"]) + F["xfade"]
        t01 = min(1, max(0, (t - s["start"]) / span))
        cv = canvas(i)
        box = camera(t01, s["move"], cv.width, cv.height)
        return cv.resize((W, H), Image.BILINEAR, box=box)

    si = 0
    scene_start = {sc["index"]: sc["start"] for sc in timeline["scenes"]}
    try:
        for f in range(nframes):
            t = f / fps
            while si < len(shots) - 1 and t >= shots[si]["end"]:
                si += 1
            frame = shot_frame(si, t)
            # crossfade into next shot (long form)
            if F["xfade"] and si < len(shots) - 1 and t > shots[si]["end"] - F["xfade"]:
                a = (t - (shots[si]["end"] - F["xfade"])) / F["xfade"]
                frame = Image.blend(frame, shot_frame(si + 1, t), min(1, a))
            # fade from / to black at the very start and end
            edge = min(t / 0.6, (total - t) / 0.8, 1)
            if edge < 1:
                frame = Image.blend(Image.new("RGB", (W, H)), frame, max(0, edge))
            frame = frame.convert("RGBA")
            # animated on-screen title for the scene (first 3.2 s of the scene)
            sc = scenes[shots[si]["scene"]]
            if sc.get("onscreen"):
                age = t - scene_start[shots[si]["scene"]]
                if 0 <= age < 3.2:
                    card = title_card(sc["onscreen"], fmt, W)
                    alpha = min(1, age / 0.35, (3.2 - age) / 0.4)
                    slide = int((1 - min(1, age / 0.35)) * 40)
                    c2 = card.copy(); c2.putalpha(c2.getchannel("A").point(lambda v: int(v * alpha)))
                    y = int(H * 0.12) if fmt == "short" else int(H * 0.08)
                    frame.alpha_composite(c2, ((W - card.width) // 2, max(0, y + slide)))
            img, pos = caps.at(t)
            if img is not None:
                frame.alpha_composite(img, (max(0, pos[0]), max(0, pos[1])))
            proc.stdin.write(frame.convert("RGB").tobytes())
            if f % (fps * 30) == 0:
                log(f"  {fmt}: {t/60:4.1f} / {total/60:.1f} min rendered")
    finally:
        proc.stdin.close(); rc = proc.wait()
    if rc != 0:
        raise RuntimeError("ffmpeg failed while encoding " + str(out_path))
    caps.srt(Path(out_path).with_suffix(".srt"))
    return shots


def mix_audio(voice_wav, music_path, out_wav, duration, music_db=-19, lowpass=2200, duck_ratio=6):
    """Duck music under the voice, warm it with a low-pass, normalise to -14 LUFS."""
    flt = (f"[1:a]aloop=loop=-1:size=2e9,atrim=0:{duration+1},lowpass=f={lowpass},volume={music_db}dB,aresample=48000,"
           f"aformat=channel_layouts=stereo[m];"
           f"[0:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,asplit=2[v][vk];"
           f"[m][vk]sidechaincompress=threshold=0.03:ratio={duck_ratio}:attack=20:release=400[md];"
           f"[v][md]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(voice_wav), "-i", str(music_path),
                    "-filter_complex", flt, "-map", "[out]", "-ar", "48000", str(out_wav)], check=True)


# ---------------------------------------------------------------- thumbnail
def thumbnail(img_path, text, out_path, accent=(255, 214, 10), W=1280, H=720):
    src = Image.open(img_path).convert("RGB")
    im = ImageOps.fit(src, (W, H), Image.LANCZOS, centering=(0.5, 0.2 if src.height > src.width * 0.9 else 0.5))
    im = ImageOps.autocontrast(im, cutoff=2)
    from PIL import ImageEnhance
    im = ImageEnhance.Color(im).enhance(1.35); im = ImageEnhance.Contrast(im).enhance(1.15)
    # horizontal mask: strong on the left (behind the text), clear on the right
    shade = Image.linear_gradient("L").rotate(90).resize((W, H))
    if shade.getpixel((5, H // 2)) < shade.getpixel((W - 5, H // 2)):
        shade = ImageOps.invert(shade)
    shade = shade.point(lambda v: int(v * 0.8))
    im = Image.composite(Image.new("RGB", (W, H)), im, shade)  # darker on the left for text
    words = text.upper().split()
    hi = len(words) - 1 if len(words) > 1 else None
    vertical = H > W
    block = draw_text_block(" ".join(words), font("impact", 150 if not vertical else 170), int(W * (0.9 if vertical else 0.55)),
                            stroke=10, highlight_idx=hi, hl=accent)
    if block.height > H * 0.85:
        block = block.resize((int(block.width * H * 0.85 / block.height), int(H * 0.85)))
    im = im.convert("RGBA")
    pos = ((W - block.width) // 2, int(H * 0.18)) if vertical else (40, (H - block.height) // 2)
    im.alpha_composite(block, pos)
    d = ImageDraw.Draw(im)
    d.rectangle([0, H - 14, W, H], fill=accent + (255,))
    im.convert("RGB").save(out_path, quality=93)
