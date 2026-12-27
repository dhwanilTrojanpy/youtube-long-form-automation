#!/usr/bin/env python3
"""An original theme for one video: a beat people can remember, played at three strengths.

  .venv/bin/python tools/theme_music.py projects/<slug> [--bpm 100] [--root 73.42] [--seed 58] [--name "Fifty-Eight"]

Writes projects/<slug>/assets/music/theme_full.wav (the opening montage and the big turns), theme_mid.wav
(story moving), theme_bed.wav (under long narration: clock ticks, heartbeat, the motif far away) and
theme_dark.wav (a slower, emptier variation for the gravest chapter), plus THEME.json. All four share one
tempo, key, rhythm (a 3+3+2 stomp with a clap answer) and one four-bar motif, so the whole video sounds like
one piece. Made here from sine, saw and noise generators: original, ours, nothing sampled.
"""
import argparse, json, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import music as M

SR = M.SR
MOTIF = [(0, 0, 3), (3, 3, 3), (6, 2, 2), (8, 0, 4), (16, 0, 3), (19, 3, 3), (22, 5, 2), (24, 7, 6),            # bars 1-2: question
         (32, 0, 3), (35, 3, 3), (38, 2, 2), (40, 0, 4), (48, -2, 3), (51, 0, 3), (54, -4, 2), (56, -5, 8)]       # bars 3-4: answer, falls
CHORDS = [0, 0, -4, -2, 0, 0, -4, -5]          # per bar, eight-bar cycle (i, i, VI, VII, i, i, VI, V)


def theme(seconds, level, out, bpm=100, root=73.42, seed=58, dark=False):
    beat = 60.0 / bpm; st = beat / 4; bar = 4 * beat; S = float(seconds)
    low, mid, top, drums = M._buses(S)
    n = int(S * SR); t = np.arange(n) / SR
    bars = int(S / bar) + 1
    kick, clap, hat, ohat, dum, tek, rim = M._kick(), M._clap(seed), M._hat(), M._hat(True), M._dum(), M._tek(), M._rim(seed)
    f = lambda semi, octv=0: root * (2 ** octv) * 2 ** (semi / 12)
    # the floor: a sub drone that breathes with the bar
    sub = (np.sin(2 * np.pi * root * t) * (0.55 + 0.45 * np.cos(2 * np.pi * t / (2 * bar)) ** 2)).astype(np.float32)
    low.L += sub * (0.13 if level < 0.5 else 0.10); low.R += sub * (0.13 if level < 0.5 else 0.10)
    for b in range(bars):
        t0 = b * bar; inb = b % 8; sec = b // 8; ch = CHORDS[inb]
        thin = dark or level < 0.45
        # the clock: a tick on every eighth, a louder one on the beat (it never stops; this is the video's pulse)
        for k in range(8):
            g = (0.085 if k % 2 == 0 else 0.045) * (0.8 if thin else 1.0)
            top.add(tek if k % 2 == 0 else rim, t0 + k * 2 * st, g, pan=-0.3 if k % 2 == 0 else 0.3)
        # the stomp: 3 + 3 + 2
        hits = [0, 6, 12] if not thin else [0, 12] if not dark else [0]
        for k in hits:
            drums.add(dum if k == 0 else kick, t0 + k * st, (0.85 if k == 0 else 0.62) * (0.55 + 0.45 * level))
        if level >= 0.55 and not dark:
            drums.add(clap, t0 + 4 * st, 0.26 + 0.2 * level, pan=0.1); drums.add(clap, t0 + 12 * st, 0.32 + 0.22 * level, pan=-0.1)
            if b % 2 == 1:                                    # the answer: two quick claps before the bar turns
                drums.add(clap, t0 + 14 * st, 0.22 + 0.15 * level, pan=0.25); drums.add(clap, t0 + 15 * st, 0.18 + 0.15 * level, pan=-0.25)
        elif thin and b % 2 == 1 and not dark:
            drums.add(clap, t0 + 12 * st, 0.12, pan=0.0)
        # bass: eighths on the chord root with the stomp accented
        if level >= 0.45 and not dark:
            for k in range(8):
                acc = (k * 2) in (0, 6, 12)
                cut = 500 + 900 * level + (300 if acc else 0)
                low.add(M._cz(("tb", ch, int(cut)), lambda: M._synth(f(ch, 1), st * 1.7, cut, 0.005)), t0 + k * 2 * st, (0.42 if acc else 0.26) * (0.5 + 0.5 * level))
        elif b % 2 == 0:
            low.add(M._cz(("tl", ch), lambda: M._strings(f(ch, 1), bar * 2.0, 500, 0.8, 1.0)), t0, 0.22)
        # hats when it moves
        if level >= 0.75:
            for k in range(16):
                top.add(hat, t0 + k * st, 0.05 if k % 4 == 0 else 0.03, pan=(-0.35, 0.15, 0.35, -0.15)[k % 4])
            top.add(ohat, t0 + 14 * st, 0.04, pan=0.3)
        # pad: the chord, so it is music and not only drums
        if inb % 2 == 0:
            for iv, pan in ((0, -0.4), (7, 0.4), (3 if ch in (0, -5) else 4, 0.0)):
                mid.add(M._cz(("tp", ch, iv), lambda: M._strings(f(ch + iv, 2), bar * 2.05, 1100 if level >= 0.6 else 800, 0.9, 1.0)), t0, 0.055 + 0.03 * level, pan=pan)
        # fill and swell into every eighth bar
        if inb == 7 and level >= 0.55 and not dark:
            top.add(M._swell_noise(int(bar * SR), seed * 13 + b), t0, 0.10 + 0.10 * level)
            for k in range(6):
                f0 = 190 - 16 * k
                drums.add(M._drum(0.28, f0, f0 * 0.45), t0 + 2.5 * beat + k * st, 0.26 + 0.05 * k, pan=-0.4 + 0.15 * k)
        if inb == 0 and sec > 0 and level >= 0.75:
            low.add(M._cz(("br0",), lambda: M._brass(f(0, 0), bar * 1.5, 520)), t0, 0.30)
    # the motif, four bars long: low brass and plucked strings when it is loud, a far piano-like ping when it is quiet
    phrase = 4 * bar
    for p in range(int(S / phrase) + 1):
        t0 = p * phrase
        if dark and p % 2 == 1:
            continue
        if level < 0.45 and p % 2 == 1 and not dark:
            continue                                         # under long narration the tune comes every other time
        for (pos, semi, ln) in MOTIF:
            at = t0 + pos * st; d = ln * st
            if level >= 0.75 and not dark:
                mid.add(M._cz(("mb", semi, ln), lambda: M._brass(f(semi, 1), d * 1.1, 900)), at, 0.20, pan=-0.15)
                mid.add(M._cz(("ms", semi, ln), lambda: M._spicc(f(semi, 3), min(d, 0.5), 2600)), at, 0.16, pan=0.25)
            elif level >= 0.45 and not dark:
                mid.add(M._cz(("ms2", semi, ln), lambda: M._spicc(f(semi, 2), min(d, 0.55), 2000)), at, 0.20, pan=0.2)
                mid.add(M._cz(("mp2", semi), lambda: M._ping(f(semi, 4), 1.2)), at, 0.035, pan=-0.3)
            else:
                mid.add(M._cz(("mp", semi), lambda: M._ping(f(semi, 3), 1.8)), at, 0.085 if not dark else 0.11, pan=0.25 if (pos // 16) % 2 else -0.25)
    y = M._tense_out(low, mid, top, drums, rev=(2.4, 0.30) if level < 0.5 or dark else (1.5, 0.20), gains=(0.62, 2.6, 2.2, 0.85))
    y = M._tilt(y, 0.62 if level >= 0.7 else 0.72)
    return M._finish(y, 0.75, out, 0.03 if level >= 0.9 else 1.5, glue=1.6 if level >= 0.7 else 0.0)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("project"); ap.add_argument("--bpm", type=int, default=100)
    ap.add_argument("--root", type=float, default=73.42); ap.add_argument("--seed", type=int, default=58); ap.add_argument("--name", default="Theme")
    ap.add_argument("--seconds", type=float, default=192.0)
    a = ap.parse_args()
    out = Path(a.project) / "assets/music"; out.mkdir(parents=True, exist_ok=True)
    made = {}
    for key, level, dark in (("full", 1.0, False), ("mid", 0.62, False), ("bed", 0.32, False), ("dark", 0.3, True)):
        M._TC.clear()
        fpath = out / f"theme_{key}.wav"
        theme(a.seconds, level, fpath, bpm=a.bpm, root=a.root, seed=a.seed, dark=dark)
        made[key] = str(fpath); print("wrote", fpath)
    M._TC.clear()
    (out / "THEME.json").write_text(json.dumps({"name": a.name, "bpm": a.bpm, "root_hz": a.root, "seed": a.seed, "bar_seconds": 240.0 / a.bpm,
                                                "files": made, "made_by": "tools/theme_music.py (original, synthesised here; nothing sampled)"}, indent=1))
