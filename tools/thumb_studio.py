#!/usr/bin/env python3
"""Thumbnail studio.

  .venv/bin/python tools/thumb_studio.py study <niche>          measure the top thumbnails of the best channels
  .venv/bin/python tools/thumb_studio.py make projects/<slug>    make 3 polished thumbnails (A/B/C) and score them

script.json "thumbnail" for make:
  {"variants": [{"words": "How they *really* built it", "layout": "right", "label": "REBUILT"},
                {"words": "2.3 *million* blocks", "layout": "center"},
                {"words": "Ruin *to* wonder", "layout": "versus"}],
   "subject_query": "Egyptian king statue head", "subject2_query": "...", "bg_query": "Great Pyramid of Giza"}
The look (news / sand) comes from the channel. Subjects are real archive pictures cut out with rembg (no AI faces
of real people). Each design is scored against the winners' thumbnails (brightness, colour, contrast, how readable
it is at phone size, word count) so we upload the 3 strongest to YouTube's Test & Compare.

The "print" method (Your Channel, or any script whose thumbnail block says "method": "print"; docs/rules/04_STYLE.md part D):
a real photo turned black and white and cut out with a hand-cut paper edge, on paper, with ONE accent colour, 2 to 4 words in the
heavy condensed face and one small real item as proof. Drawn by remotion/src/PrintThumb.tsx. Fields of the thumbnail block
(each variant may override any of them):
  {"method": "print",
   "subject_file": "projects/<slug>/assets/face.jpg"   or   "subject_wiki": "Wikipedia article title" (its free lead image),
   "proof_file": "projects/<slug>/assets/headline.png",  "proof_crop": [0, 0, 1, 0.45]   (optional: left, top, right, bottom as fractions),
   "words": "The *last* captain",   "accent": "#c4281c",   "paper": "cream" | "grey",   "layout": "left" | "right" | "panels",
   "tag": "THE FULL STORY" (optional),  "direction": "folded" | "casefile" | "marker" (brand look; Your Channel defaults to "marker": grey paper, yellow stroke, channel mark),  "pick": "B" (optional),
   "variants": [{"words": "...", "layout": "panels", "accent": "#2340c7"}, ...]}
Besides thumbnail_A/B/C.png and thumbnail_long.png it writes output/title_card_art.png: the chosen design drawn again at
1920x1080 (the video's late title card uses the thumbnail artwork). "method": "classic" forces the older look.
"""
import json, math, shutil, subprocess, sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))


def stats(path):
    im = Image.open(path).convert("RGB").resize((320, 180))
    a = np.asarray(im).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    mx, mn = a.max(2), a.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    rg, yb = r - g, 0.5 * (r + g) - b
    colorful = math.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * math.sqrt(rg.mean() ** 2 + yb.mean() ** 2)
    small = Image.open(path).convert("L").resize((168, 94))  # phone-size thumbnail
    edges = np.asarray(small.filter(ImageFilter.FIND_EDGES)).astype(float) / 255
    return {"brightness": round(float(lum.mean()), 3), "contrast": round(float(lum.std()), 3), "saturation": round(float(sat.mean()), 3),
            "colorfulness": round(colorful, 3), "small_size_detail": round(float((edges > 0.25).mean()), 3)}


def study(niche):
    d = ROOT / "research" / "channels" / "thumbs" / niche
    if not d.exists():
        subprocess.run([sys.executable, str(ROOT / "tools/channel_intel.py"), "thumbs", niche], check=False)
    S = [stats(p) for p in sorted(d.glob("*.jpg"))]
    if not S:
        print("no thumbnails"); return None
    keys = S[0].keys()
    prof = {k: {"p25": round(float(np.percentile([s[k] for s in S], 25)), 3), "median": round(float(np.median([s[k] for s in S])), 3),
                "p75": round(float(np.percentile([s[k] for s in S], 75)), 3)} for k in keys}
    out = {"niche": niche, "n": len(S), "profile": prof}
    (d / "profile.json").write_text(json.dumps(out, indent=1))
    print(json.dumps(out, indent=1))
    return out


def score(path, words, profile):
    s = stats(path); sc = 100.0; notes = []
    if profile:
        for k, v in profile["profile"].items():
            lo, hi = v["p25"], v["p75"]; span = max(1e-3, hi - lo)
            if s[k] < lo:
                sc -= min(15, 15 * (lo - s[k]) / span); notes.append(f"{k} low")
            elif s[k] > hi * 1.25:
                sc -= min(10, 10 * (s[k] - hi) / span); notes.append(f"{k} high")
    n = len(words.replace("*", "").split())
    if n > 4:
        sc -= 6 * (n - 4); notes.append(f"{n} words (2-4 read best)")
    if s["contrast"] < 0.18:
        sc -= 10; notes.append("flat: add contrast")
    return round(max(0, sc), 1), s, notes


def make(project):
    import media, cutout
    project = Path(project).resolve()
    if (project / "thumb_compose.json").exists():
        # a hand-composed set exists (docs/rules/03_TITLE_AND_THUMBNAIL.md): build that and never overwrite it with the template designs
        print("[thumb] thumb_compose.json found: using tools/thumb_compose.py")
        return subprocess.run([sys.executable, str(ROOT / "tools/thumb_compose.py"), str(project)], check=False).returncode
    script = json.loads((project / "script.json").read_text())
    th = (script.get("long") or {}).get("thumbnail") or script.get("thumbnail") or {}
    ch = script.get("channel")
    cfg = json.loads((ROOT / f"config/channels/{ch}.json").read_text()) if ch and (ROOT / f"config/channels/{ch}.json").exists() else {}
    if th.get("method") != "classic" and (ch == "your-channel" or th.get("method") == "print"):
        return make_print(project, script, th, cfg)
    look = "news" if cfg.get("theme") == "news" else "sand"
    job = ROOT / "remotion/public/jobs" / f"thumb_{project.name}"; job.mkdir(parents=True, exist_ok=True)
    used = set()

    def fetch(q, name, cut=False):
        if not q:
            return None
        for src in (media.met, media.wikimedia, media.openverse):
            try:
                r = src(q, used)
            except Exception:
                r = None
            if r:
                p = job / f"{name}.jpg"; r[0].save(p)
                if not cut:
                    return f"jobs/{job.name}/{p.name}"
                c = cutout.cutout(str(p))
                if c:
                    Image.open(c).save(job / f"{name}.png"); return f"jobs/{job.name}/{name}.png"
        return None

    if th.get("bg_kit"):  # our own animation frame as the background: unique to this channel
        kit = dict(th["bg_kit"]); fr = kit.pop("frame", 200); kit.setdefault("len", 240)
        subprocess.run(["npx", "remotion", "still", "src/index.ts", "KitTest", str(job / "bg.png"), f"--frame={fr}", f"--props={json.dumps(kit)}", "--log=error"],
                       cwd=ROOT / "remotion", check=True)
        bg = f"jobs/{job.name}/bg.png"
    else:
        bg = fetch(th.get("bg_query"), "bg")
    subj = fetch(th.get("subject_query"), "subject", cut=True)
    subj2 = fetch(th.get("subject2_query"), "subject2", cut=True)
    variants = th.get("variants") or [{"words": th.get("text", script.get("title", "")), "layout": "right"}]
    prof_p = ROOT / "research/channels/thumbs" / cfg.get("niche_key", "") / "profile.json"
    profile = json.loads(prof_p.read_text()) if prof_p.exists() else None
    out = project / "output"; out.mkdir(exist_ok=True); res = []
    for i, v in enumerate(variants[:3]):
        vbg = bg
        if v.get("bg_kit") and not v.get("art"):
            kit = dict(v["bg_kit"]); fr = kit.pop("frame", 200); kit.setdefault("len", 240)
            out_bg = job / f"bg_{i}.png"
            comp = "KitTest"
            if kit.get("kind") == "explain":  # a frame of one of our own explainer animations (ExplainTest is 540 frames long)
                kit.pop("kind"); kit["len"] = 540; comp = "ExplainTest"
            subprocess.run(["npx", "remotion", "still", "src/index.ts", comp, str(out_bg), f"--frame={fr}", f"--props={json.dumps(kit)}", "--log=error"], cwd=ROOT / "remotion", check=True)
            vbg = f"jobs/{job.name}/{out_bg.name}"
        if v.get("bg_file") and (ROOT / v["bg_file"]).exists():  # a hand-picked picture from the project's assets (with its credit file)
            Image.open(ROOT / v["bg_file"]).convert("RGB").save(job / f"bgfile_{i}.jpg", quality=92)
            vbg = f"jobs/{job.name}/bgfile_{i}.jpg"
        props = {"look": look, "layout": v.get("layout", "right"), "words": v["words"], "label": v.get("label"), "arrow": v.get("arrow", False)}
        if v.get("art"):  # a drawn object from Thumbnail.tsx (ticket, griddle) instead of a background picture
            props["art"] = v["art"]; vbg = None
        if vbg: props["bg"] = vbg
        if subj: props["subject"] = subj
        if subj2: props["subject2"] = subj2
        name = "ABC"[i]; png = out / f"thumbnail_{name}.png"
        r = subprocess.run(["npx", "remotion", "still", "src/index.ts", "Thumbnail", str(png), f"--props={json.dumps(props)}", "--log=error"],
                           cwd=ROOT / "remotion", capture_output=True, text=True)
        if r.returncode:
            print(r.stderr[-500:]); continue
        sc, st_, notes = score(png, v["words"], profile)
        res.append({"variant": name, "words": v["words"], "layout": props["layout"], "score": sc, "stats": st_, "notes": notes, "file": png.name})
    res.sort(key=lambda r: -r["score"])
    (out / "THUMBS.json").write_text(json.dumps(res, indent=1))
    if res:
        shutil.copy(out / res[0]["file"], out / "thumbnail_long.png")
    print(json.dumps(res, indent=1))
    return res


# ---------------------------------------------------------------------------------------------------------------
# The "print" method (Your Channel). Pictures are prepared here; the design is drawn in remotion/src/PrintThumb.tsx.

def _trace(mask):
    """Outline of one solid blob as a list of (y, x) points (Moore neighbour tracing). mask must have an empty 1 px rim."""
    ys, xs = np.nonzero(mask)
    start = (int(ys[0]), int(xs[0]))  # top row, leftmost: the pixel to its west is empty
    nb = [(0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1)]  # clockwise from west
    pts, cur, back = [start], start, 0
    for _ in range(mask.size):
        for k in range(1, 9):
            d = (back + k) % 8
            ny, nx = cur[0] + nb[d][0], cur[1] + nb[d][1]
            if mask[ny, nx]:
                e = nb[(d - 1) % 8]; py, px = cur[0] + e[0], cur[1] + e[1]
                cur = (ny, nx); back = nb.index((py - ny, px - nx)); break
        else:
            break
        if cur == start:
            break
        pts.append(cur)
    return pts


def _simplify(pts, eps):
    """Douglas-Peucker on a closed outline: keeps the corners, turns curves into short straight cuts."""
    P = np.asarray(pts, dtype=float)
    far = int(np.argmax(((P - P[0]) ** 2).sum(1)))
    keep = np.zeros(len(P), bool); keep[[0, far]] = True
    stack = [(0, far), (far, len(P) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        seg = P[b] - P[a]; n = np.hypot(*seg)
        rel = P[a + 1:b] - P[a]
        dist = np.abs(rel[:, 0] * seg[1] - rel[:, 1] * seg[0]) / n if n > 0 else np.hypot(rel[:, 0], rel[:, 1])
        i = int(np.argmax(dist))
        if dist[i] > eps:
            m = a + 1 + i; keep[m] = True; stack += [(a, m), (m, b)]
    return P[keep]


def bw_print(im, mask=None, gain=1.35, grain=5.0, seed=7):
    """Black and white with raised contrast and a little print grain. Levels are set from the subject (mask) only."""
    from PIL import ImageOps
    g = np.asarray(ImageOps.grayscale(im)).astype(float)
    sel = g[mask] if mask is not None and mask.any() else g.ravel()
    lo, hi = np.percentile(sel, [1.5, 98.5])
    g = np.clip((g - lo) / max(1.0, hi - lo), 0, 1)
    g = 0.5 + np.tanh((g - 0.5) * 2 * gain) / (2 * np.tanh(gain))        # an S curve: deeper blacks, cleaner whites
    g = g * 255 + np.random.default_rng(seed).normal(0, grain, g.shape)
    return Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), "L")


def hand_cut(photo, dst_cut, dst_plain, dst_photo=None, height=1400, sheet=(247, 244, 236)):
    """Cut the subject out of a photo (rembg), make it black and white, and give it a slightly irregular white paper
    border made of short straight cuts, as if cut with scissors. Writes two transparent PNGs: with the border (dst_cut)
    and without (dst_plain). With dst_photo it also saves the whole photo in black and white (the panels layout slices
    that) and returns where the head is in it. Returns a dict (maybe with "focus"), or None when no clean subject was found."""
    import cutout
    from scipy import ndimage as ndi
    from PIL import ImageDraw
    photo = Path(photo)
    tmp = Path(dst_cut).with_name(Path(dst_cut).stem + "_rembg.png")
    if not cutout.cutout(str(photo), str(tmp)):   # the shared quality gate: nothing solid, or a ragged mask
        return None
    # the mask again, over the whole photo, so the print keeps every pixel inside the cut line (a paper cut-out has no holes)
    from rembg import remove
    im = Image.open(photo).convert("RGB")
    if max(im.size) > 1600:
        im.thumbnail((1600, 1600))
    m = np.asarray(remove(im, session=cutout._S["isnet-general-use"], only_mask=True, post_process_mask=True).convert("L"))
    solid = ndi.binary_fill_holes(m > 90)
    r = max(2, round(max(im.size) * 0.004))
    solid = ndi.binary_opening(solid, iterations=r)          # drop whiskers and specks
    lab, n = ndi.label(solid)
    if n == 0:
        return None
    if n > 1:  # keep the main figure only
        sizes = ndi.sum(solid, lab, range(1, n + 1)); solid = lab == (1 + int(np.argmax(sizes)))
    q3 = r * 3
    touches_bottom = bool(solid[-2:, :].any())
    padded = np.pad(solid, q3)
    if touches_bottom:                                       # a notch open to the photo's bottom edge is a hole too
        c0, c1 = np.nonzero(solid[-2:, :].any(axis=0))[0][[0, -1]]
        padded[-q3:, q3 + c0:q3 + c1 + 1] = True
    solid = ndi.binary_fill_holes(ndi.binary_closing(padded, iterations=r * 2))[q3:-q3, q3:-q3]
    ys, xs = np.nonzero(solid)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    info = {}
    if dst_photo:  # the whole photo for the panels layout, and the point the panels should centre on (the head)
        bw_print(im, solid).convert("RGB").save(dst_photo, quality=93)
        top = solid[box[1]:box[1] + max(1, (box[3] - box[1]) // 4)]
        hx = np.nonzero(top.any(axis=0))[0]
        info["focus"] = [round(float(hx.mean()) / im.width, 3), round((box[1] + 0.22 * (box[3] - box[1])) / im.height, 3)]
    im = im.crop(box); solid = solid[box[1]:box[3], box[0]:box[2]]
    k = height / im.height
    im = im.resize((max(1, round(im.width * k)), height), Image.LANCZOS)
    soft = Image.fromarray((solid * 255).astype(np.uint8), "L").resize(im.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    solid = np.asarray(soft) > 127
    grey = bw_print(im, solid)
    plain = Image.merge("LA", (grey, soft)).convert("RGBA")
    plain.save(dst_plain)

    H, W = solid.shape
    d = max(10, round(H * 0.013))           # width of the paper border
    pad = d * 3
    big = np.zeros((H + 2 * pad, W + 2 * pad), bool); big[pad:pad + H, pad:pad + W] = solid
    q = 4                                   # trace on a smaller grid: faster, and the outline needs no pixel detail
    small = np.asarray(Image.fromarray(big).resize((big.shape[1] // q, big.shape[0] // q), Image.NEAREST))
    grown = ndi.distance_transform_edt(~small) <= (d / q)
    grown = ndi.binary_fill_holes(ndi.binary_closing(grown, iterations=max(1, round(d / q))))
    grown = np.pad(grown, 1)
    poly = _simplify(_trace(grown), eps=(d / q) * 0.42) - 1
    rng = np.random.default_rng(len(poly))
    poly = (poly + rng.normal(0, (d / q) * 0.06, poly.shape)) * q + q / 2
    ss = 2                                  # draw at double size for a clean edge
    canvas = Image.new("L", (big.shape[1] * ss, big.shape[0] * ss), 0)
    ImageDraw.Draw(canvas).polygon([(float(x) * ss, float(y) * ss) for y, x in poly], fill=255)
    border = canvas.resize((big.shape[1], big.shape[0]), Image.LANCZOS)
    out = Image.new("RGBA", border.size, sheet + (0,))
    out.putalpha(border)
    out.alpha_composite(plain, (pad, pad))
    # a figure cropped by the photo's own bottom edge keeps a straight bottom (it bleeds off the thumbnail anyway)
    if touches_bottom:
        out = out.crop((0, 0, out.width, pad + H))
    out = out.crop(out.getbbox())
    out.save(dst_cut)
    return info


def proof_scrap(src, dst, crop=None, tint=(246, 240, 226), width=900, ratio=1.5):
    """The small real item (headline scrap, document corner, map tile): black and white on warm paper so the
    thumbnail keeps one accent colour, cropped to a 3:2 scrap. crop = (left, top, right, bottom) as fractions."""
    im = Image.open(src).convert("RGB")
    if crop:
        l, t, r, b = crop; im = im.crop((round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))
    else:  # the top of the page is where a headline or a title block sits
        h = min(im.height, round(im.width / ratio)); im = im.crop((0, 0, im.width, h))
    g = np.asarray(bw_print(im, gain=1.15, grain=2.5)).astype(float) / 255
    rgb = np.stack([g * c for c in tint], -1).astype(np.uint8)
    out = Image.fromarray(rgb, "RGB")
    if out.width > width:
        out = out.resize((width, round(out.height * width / out.width)), Image.LANCZOS)
    out.save(dst, quality=93)
    return dst


def remotion_entry(composition, entry=None):
    """The entry file that knows the composition: Root.tsx once the brand fragment is registered there, else the small brand entry."""
    if entry:
        return entry
    root = (ROOT / "remotion/src/Root.tsx").read_text()
    return "src/index.ts" if "LongformBrandCompositions" in root else "src/longformBrandEntry.ts"


def render_print(props, out_png, composition="PrintThumb", scale=1.0, entry=None):
    cmd = ["npx", "remotion", "still", remotion_entry(composition, entry), composition, str(out_png), f"--props={json.dumps(props)}", "--log=error"]
    if scale != 1:
        cmd.append(f"--scale={scale}")
    r = subprocess.run(cmd, cwd=ROOT / "remotion", capture_output=True, text=True)
    if r.returncode:
        print((r.stderr or r.stdout)[-600:])
    return r.returncode == 0


def print_assets(job, tag, subject_file=None, subject_wiki=None, proof_file=None, proof_crop=None):
    """Prepare the pictures of one design inside remotion/public/jobs/<job>/ and return the props that point at them."""
    import media
    job = Path(job); job.mkdir(parents=True, exist_ok=True)
    rel = lambda p: f"jobs/{job.name}/{Path(p).name}"
    props, credit = {}, None
    src = None
    if subject_file and (ROOT / subject_file).exists():
        src = ROOT / subject_file
    elif subject_file and Path(subject_file).exists():
        src = Path(subject_file)
    elif subject_wiki:  # a verified face: the free lead image of the person's own Wikipedia article, or nothing
        src, credit = media.portrait(subject_wiki, job, wiki_title=subject_wiki)
    if src:
        cut, plain, whole, meta = job / f"{tag}_cut.png", job / f"{tag}_bw.png", job / f"{tag}_photo.jpg", job / f"{tag}_cut.json"
        info = json.loads(meta.read_text()) if cut.exists() and meta.exists() else hand_cut(src, cut, plain, whole)
        if info is not None:
            meta.write_text(json.dumps(info))
            props.update({"subject": rel(cut), "subjectPlain": rel(plain), "photo": rel(whole), **info})
        else:
            print(f"[thumb] no clean cut-out from {src}; the design is made without a portrait")
    if proof_file:
        pf = ROOT / proof_file if (ROOT / proof_file).exists() else Path(proof_file)
        if pf.exists():
            props["proof"] = rel(proof_scrap(pf, job / f"{tag}_proof.jpg", proof_crop))
        else:
            print(f"[thumb] proof_file not found: {proof_file}")
    return props, credit


def make_print(project, script, th, cfg, entry=None):
    project = Path(project)
    job = ROOT / "remotion/public/jobs" / f"thumb_{project.name}"
    variants = th.get("variants") or [{}]
    out = project / "output"; out.mkdir(exist_ok=True); res = []
    keys = ("subject_file", "subject_wiki", "proof_file", "proof_crop")
    cache = {}
    for i, v in enumerate(variants[:3]):
        g = lambda k, default=None: v.get(k, th.get(k, default))
        src_key = json.dumps([g(k) for k in keys])
        if src_key not in cache:
            cache[src_key] = print_assets(job, f"v{len(cache)}", *[g(k) for k in keys])
        assets, credit = cache[src_key]
        words = g("words") or th.get("text") or script.get("title", "")
        # the channel's brand direction: marker for Your Channel (owner's pick, 2026-12-23) unless the script or channel file names another
        direction = g("direction") or cfg.get("brand_direction") or ("marker" if script.get("channel") == "your-channel" else None)
        marker = direction == "marker"
        props = {"words": words, "layout": g("layout", "right"), "accent": g("accent", "#ffd400" if marker else "#c4281c"), "paper": g("paper", "grey" if marker else "cream"), **assets}
        if props["layout"] not in ("left", "right", "panels"):
            props["layout"] = "right"
        if direction:
            props["direction"] = direction
        if g("tag") or cfg.get("brand_tag"):
            props["tag"] = g("tag") or cfg.get("brand_tag")
        name = "ABC"[i]; png = out / f"thumbnail_{name}.png"
        if not render_print(props, png, entry=entry):
            continue
        sc, st_, notes = score(png, words.replace("/", " "), None)
        n = len(words.replace("*", "").replace("/", " ").split())
        if n < 2:
            notes.append("fewer than 2 words")
        if "subject" not in props:
            sc -= 15; notes.append("no portrait")
        if "proof" not in props:
            sc -= 5; notes.append("no proof item")
        res.append({"variant": name, "words": words, "layout": props["layout"], "score": round(sc, 1), "stats": st_, "notes": notes, "file": png.name,
                    "props": props, "subject_credit": credit})
    res.sort(key=lambda r: -r["score"])
    if th.get("pick"):
        res.sort(key=lambda r: r["variant"] != str(th["pick"]).upper())
    (out / "THUMBS.json").write_text(json.dumps(res, indent=1))
    if res:
        shutil.copy(out / res[0]["file"], out / "thumbnail_long.png")
        # the same design drawn again at full HD for the video's late title card (a new render, not an upscale)
        render_print(res[0]["props"], out / "title_card_art.png", scale=1.5, entry=entry)
    print(json.dumps([{k: r[k] for k in ("variant", "words", "layout", "score", "notes", "file")} for r in res], indent=1))
    return res


if __name__ == "__main__":
    {"study": study, "make": make}[sys.argv[1]](sys.argv[2])
