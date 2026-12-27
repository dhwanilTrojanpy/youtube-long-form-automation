#!/usr/bin/env python3
"""Cut a person or object out of a photo (transparent PNG) with rembg (MIT, runs offline).
Used for documentary-style 'cut-out portraits' placed over maps and coloured backgrounds.
cutout() crops the result to the subject; layer() keeps the photo's own shape so type can pass behind the subject."""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

_S = {}


def cutout(src, dst=None, model="isnet-general-use"):
    src = Path(src); dst = Path(dst) if dst else src.with_name(src.stem + "_cut.png")
    if dst.exists():
        return dst
    from rembg import new_session, remove
    if model not in _S:
        _S[model] = new_session(model)
    im = Image.open(src).convert("RGB")
    if max(im.size) > 1600:
        im.thumbnail((1600, 1600))
    out = remove(im, session=_S[model], post_process_mask=True)
    a = out.getchannel("A")
    if sum(1 for v in a.resize((64, 64)).getdata() if v > 128) < 64 * 64 * 0.06:  # nothing solid found
        return None
    import numpy as np
    m = np.asarray(a.resize((256, 256))) > 128
    per = (m[1:, :] != m[:-1, :]).sum() + (m[:, 1:] != m[:, :-1]).sum()
    if per / max(1.0, np.sqrt(m.sum())) > 9:  # ragged, broken mask (engravings, busy scenes): not usable
        return None
    out.putalpha(a.filter(ImageFilter.GaussianBlur(0.8)))
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    out.save(dst)
    return dst


def _thumb(src):
    im = Image.open(src).convert("RGB")
    if max(im.size) > 1600:
        im.thumbnail((1600, 1600))
    return im


def _place(photo, cut):
    """Where a cropped cut-out (made by cutout() from this photo) lies on the photo: (x, y) in the photo's pixels, or None.
    Found by sliding the cut-out over the photo (coarse, then fine) and comparing its solid pixels."""
    import numpy as np
    W, H = photo.size; w, h = cut.size
    if w > W or h > H:
        return None
    best = (0, 0)
    for k, span in ((8, None), (2, 10), (1, 2)):
        P = np.asarray(photo.resize((max(1, W // k), max(1, H // k))), dtype=np.float32)
        C = np.asarray(cut.convert("RGB").resize((max(1, w // k), max(1, h // k))), dtype=np.float32)
        A = (np.asarray(cut.getchannel("A").resize((max(1, w // k), max(1, h // k))), dtype=np.float32) > 200).astype(np.float32)[..., None]
        if A.sum() < 16:
            return None
        ch, cw = C.shape[:2]; ph, pw = P.shape[:2]
        if span is None:
            xs, ys = range(0, pw - cw + 1), range(0, ph - ch + 1)
        else:
            bx, by = best[0] // k, best[1] // k
            xs = range(max(0, bx - span), min(pw - cw, bx + span) + 1); ys = range(max(0, by - span), min(ph - ch, by + span) + 1)
        err, at = 1e18, None
        for y in ys:
            for x in xs:
                e = float((np.abs(P[y:y + ch, x:x + cw] - C) * A).sum() / (A.sum() * 3))
                if e < err:
                    err, at = e, (x, y)
        if at is None:
            return None
        best = (at[0] * k, at[1] * k)
    return best if err < 14 else None


def layer(src, cut=None, dst=None, model="isnet-general-use"):
    """The subject of a photo as a transparent PNG of the photo's OWN shape (not cropped to the subject), so it lies
    exactly over the photo: type set between the two passes BEHIND the person (`behindtext`, the `depth` reveal).
    Cached beside the photo as <name>_layer.png. `cut` = a cut-out already made by cutout() from the same photo; it is
    put back in its place instead of running the model again. Returns None when no clean subject is found."""
    src = Path(src); dst = Path(dst) if dst else src.with_name(src.stem + "_layer.png")
    if dst.exists():
        return dst
    photo = _thumb(src)
    if cut and Path(cut).exists():
        c = Image.open(cut).convert("RGBA")
        if abs(c.width / c.height - photo.width / photo.height) < 0.01 and c.getchannel("A").getextrema()[0] < 128:   # already a full layer
            c.resize(photo.size).save(dst)
            return dst
        at = _place(photo, c)
        if at:
            out = Image.new("RGBA", photo.size, (0, 0, 0, 0)); out.paste(c, at)
            out.save(dst)
            return dst
    from rembg import new_session, remove
    if model not in _S:
        _S[model] = new_session(model)
    out = remove(photo, session=_S[model], post_process_mask=True)
    a = out.getchannel("A")
    solid = sum(1 for v in a.resize((64, 64)).getdata() if v > 128) / (64 * 64)
    if solid < 0.04 or solid > 0.9:  # nothing found, or the whole picture: no layer to put type behind
        return None
    import numpy as np
    m = np.asarray(a.resize((256, 256))) > 128
    per = (m[1:, :] != m[:-1, :]).sum() + (m[:, 1:] != m[:, :-1]).sum()
    if per / max(1.0, np.sqrt(m.sum())) > 9:  # a ragged, broken mask (a busy background taken for the subject): not usable
        return None
    out.putalpha(a.filter(ImageFilter.GaussianBlur(0.8)))
    out.save(dst)
    return dst


if __name__ == "__main__":
    print(cutout(sys.argv[1]))
