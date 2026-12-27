#!/usr/bin/env python3
"""The trailer's own cut of a video's theme: medium start, a build that gets denser and faster, one impact on the
title, then nothing (owner, 2026-12-24: "start like slow and a little bit making it fast and intense and stop
with an impact").

  .venv/bin/python tools/trailer_cue.py projects/<slug> --title-at 92.6 [--flashes 8.6 31.4 55.6 ...]

Reads the four theme stems made by tools/theme_music.py (assets/music/theme_dark|bed|mid|full.wav, one tempo and
key) and writes assets/music/theme_trailer.wav + TRAILER_CUE.json. Use it as `music.opening_file`.

The intensity curve, in four steps counted back from the title:
  1. medium   (first 25%)      the bed stem: the pulse is there from the first seconds (owner: "not too slow")
  2. moving   (25% to 55%)     the mid stem: the tune arrives
  3. build    (55% to title)   the full stem, the level rising about 6 dB over the whole cue, plus hits that come faster and faster in the last 8 s,
                               a noise-and-pitch riser, and a short breath of near-silence just before the title
  4. impact   (title)          one deep hit on the exact sample, tail gone by title + 0.6 s, then exact silence
A small impact lands on each time in --flashes (the cuts of the "coming up" run and the clips that speak).
The stems are read from an offset so a bar line of the theme falls exactly on the title.
Self-check printed and saved: loudness of each quarter (must rise), hits per second in the last 8 s (must rise),
peak position (must be the title), silence after it.
"""
import argparse, json, sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import music as M

SR = M.SR
ROOT = Path(__file__).resolve().parent.parent


def _load(p):
    a, r = sf.read(str(p), dtype="float32", always_2d=True)
    assert r == SR, f"{p}: {r} Hz"
    return a[:, :2] if a.shape[1] > 1 else np.repeat(a, 2, axis=1)


def _mono_add(y, clip, at, gain=1.0):
    a = int(round(at * SR))
    if a >= len(y) or a + len(clip) <= 0:
        return
    c = clip[max(0, -a):]; a = max(0, a); c = c[:len(y) - a]
    y[a:a + len(c), 0] += c * gain; y[a:a + len(c), 1] += c * gain


def build(project, title_at, flashes=(), bpm=None, root=None, out=None):
    P = Path(project); P = P if P.is_absolute() else ROOT / P
    md = P / "assets/music"
    meta = json.loads((md / "THEME.json").read_text()) if (md / "THEME.json").exists() else {}
    bpm = bpm or meta.get("bpm", 100); root = root or meta.get("root_hz", 73.42)
    bar = 4 * 60.0 / bpm
    T = float(title_at); n = int((T + 2.0) * SR); t = np.arange(n) / SR
    off = (bar - T % bar) % bar                       # so a bar line of the theme lands on the title
    st = {}
    for k in ("dark", "bed", "mid", "full"):
        a = _load(md / f"theme_{k}.wav"); i0 = int((8 * bar + off) * SR)   # skip the stems' own fade-in bars
        seg = a[i0:i0 + n]
        st[k] = np.pad(seg, ((0, n - len(seg)), (0, 0)))
        st[k] *= 0.1 / (float(np.sqrt(np.mean(st[k] ** 2))) + 1e-9)   # every stem at one level, so the written curve is the heard curve
    x = t / T
    fade = lambda a, b: np.clip((x - a) / max(1e-6, b - a), 0, 1).astype(np.float32)
    # owner, 24 Dec 4:51 PM: not too slow at the start. Medium energy with the pulse there from the first seconds,
    # then a continuous build: bed (pulse) -> mid (tune) -> full.
    g_dark = np.zeros_like(x); g_bed = (1 - fade(0.22, 0.32))
    g_mid = fade(0.22, 0.32) * (1 - fade(0.52, 0.62)); g_full = fade(0.52, 0.62)
    lvl_db = np.interp(x, [0, 0.25, 0.55, 0.85, 1.0], [-6.5, -5.5, -3.8, -1.8, 0.0]).astype(np.float32)
    y = (st["dark"] * g_dark[:, None] + st["bed"] * g_bed[:, None] * 1.1 + st["mid"] * g_mid[:, None] + st["full"] * g_full[:, None])
    y *= (10 ** (lvl_db / 20))[:, None]
    # impacts on the flashes
    fl = sorted(f for f in flashes if 1.0 < f < T - 1.0)
    for f in fl:
        g = 0.35 + 0.4 * (f / T)
        _mono_add(y, M._drum(0.6, 90, 36), f, g)
        i = int(f * SR); d = int(0.04 * SR)
        if i > d:
            y[i - d:i] *= np.linspace(1, 0.4, d, dtype=np.float32)[:, None]
    # the build: hits that come faster and faster, counted back from the title
    B = min(8.0, T * 0.25); gaps = []; g_ = 0.11
    while sum(gaps) < B:
        gaps.append(g_); g_ = min(1.2, g_ * 1.16)
    at = T; hits = []
    for g_ in gaps:
        at -= g_
        if at <= T - B:
            break
        hits.append(at)
    for k, h in enumerate(sorted(hits)):
        w = (h - (T - B)) / B
        _mono_add(y, M._drum(0.32, 120 + 60 * w, 44), h, 0.30 + 0.55 * w)
        if w > 0.5:
            _mono_add(y, M._clap(7 + k) if hasattr(M, "_clap") else M._drum(0.1, 900, 400), h, 0.10 + 0.25 * (w - 0.5))
    m = int(B * SR); w = np.linspace(0, 1, m, dtype=np.float32)
    ris = M._swell_noise(m, 58, 300, 6000, 700) * 0.9 + np.sin(2 * np.pi * np.cumsum(root * 2 * 2 ** (2.0 * w)) / SR).astype(np.float32) * w ** 2 * 0.5
    _mono_add(y, ris.astype(np.float32), T - B, 0.42)
    # the breath, the impact, the stop
    ti = int(round(T * SR)); d = int(0.14 * SR)
    y[ti - d:ti] *= np.linspace(1, 0.05, d, dtype=np.float32)[:, None]
    y[ti:] = 0.0
    boom = M.sting("impact", 58)
    tail = int(0.6 * SR); boom = boom[:tail] * np.concatenate([np.ones(tail - int(0.25 * SR), np.float32), np.linspace(1, 0, int(0.25 * SR), dtype=np.float32)])[:len(boom[:tail])]
    _mono_add(y, boom, T, 1.6); _mono_add(y, M._drum(0.5, 70, 28), T, 1.2)
    y[ti + tail:] = 0.0
    pk = float(np.max(np.abs(y))) + 1e-9
    y = np.tanh(y / pk * 1.35); y = (y / (float(np.max(np.abs(y))) + 1e-9) * 0.89).astype(np.float32)
    fi = int(0.4 * SR); y[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)[:, None]
    y[ti + tail:] = 0.0
    out = Path(out) if out else md / "theme_trailer.wav"
    sf.write(str(out), y, SR)
    if out != md / "theme_trailer.wav":
        sf.write(str(md / "theme_trailer.wav"), y, SR)   # a copy beside the stems, to listen to
    # self-check
    db = lambda a: round(float(20 * np.log10(np.sqrt(np.mean(a ** 2)) + 1e-9)), 1)
    q = [db(y[int(T * k / 4 * SR):int(T * (k + 1) / 4 * SR)]) for k in range(4)]
    hs = sorted(hits); first = sum(1 for h in hs if h < T - B / 2) / (B / 2); last = sum(1 for h in hs if h >= T - B / 2) / (B / 2)
    peak_at = round(float(np.argmax(np.abs(y).max(axis=1))) / SR, 2)
    after = float(np.max(np.abs(y[ti + tail:]))) if ti + tail < len(y) else 0.0
    rep = {"title_at": round(T, 2), "bar_s": round(bar, 3), "quarters_rms_db": q, "rises": bool(q[0] < q[1] < q[2] < q[3]),
           "hits_per_s_first_half_of_build": round(first, 2), "hits_per_s_second_half_of_build": round(last, 2), "faster": bool(last > first),
           "peak_at_s": peak_at, "peak_on_title": bool(abs(peak_at - T) < 0.25), "silent_after_s": round(T + 0.6, 2), "level_after": after,
           "flashes": [round(f, 2) for f in fl], "curve": "medium start with the pulse (bed stem) -> tune (mid) -> full, a continuous rise of about 6 dB, accelerating hits, riser, breath, impact, silence"}
    rep["pass"] = bool(rep["rises"] and rep["faster"] and rep["peak_on_title"] and after == 0.0)
    (md / "TRAILER_CUE.json").write_text(json.dumps(rep, indent=1))
    return rep


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("project"); ap.add_argument("--title-at", type=float, required=True)
    ap.add_argument("--flashes", type=float, nargs="*", default=[])
    a = ap.parse_args()
    print(json.dumps(build(a.project, a.title_at, a.flashes), indent=1))
