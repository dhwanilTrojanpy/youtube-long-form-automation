#!/usr/bin/env python3
"""Pauses keep their room tone. Joined sentences used to have gaps of exactly nothing between them, and a listener
hears the room switch off and on (lesson of 2027-01-01, measured on 2027-01-02 in every voice track scanned).

    fill(audio, sr)  ->  the same audio, same length, with every stretch of digital silence filled with quiet noise
                         that has the level and colour of the take's own quietest moments

Nothing is moved, so word times stay true. The tone is never louder than 40 dB under the speech, so a clean take gets
a floor nobody hears instead of a hiss. Where a stretch is shorter than 20 ms it is left alone."""
import numpy as np

MIN_S, EDGE_S, MAX_UNDER_SPEECH_DB, FLOOR = 0.02, 0.01, 40.0, 3e-5


def _runs(mask):
    idx = np.flatnonzero(np.diff(np.concatenate(([0], mask.astype(np.int8), [0]))))
    return list(zip(idx[::2], idx[1::2]))


def _tone_model(a, sr, dead):
    """(rms, magnitude spectrum of a 4096 window) of the take's quietest real moments."""
    n = int(0.02 * sr); k = len(a) // n
    fr = a[:k * n].reshape(k, n); rms = np.sqrt((fr ** 2).mean(axis=1))
    near = np.zeros(k, bool)                                 # frames on or beside a dead stretch hold fades, not room
    for s, e in dead:
        near[max(0, s // n - 2):min(k, e // n + 3)] = True
    speech = float(np.sqrt((rms[rms > 0.1 * rms.max()] ** 2).mean())) if rms.max() > 0 else 0.0
    ok = (rms > 1e-5) & ~near & (rms < speech * 0.03)       # room, not the soft end of a word: 30 dB or more under the speech
    cap = speech * 10 ** (-MAX_UNDER_SPEECH_DB / 20)
    if ok.sum() < 10:
        return max(min(cap, FLOOR * 3), FLOOR), None
    q = np.argsort(rms[ok])[:max(5, int(0.08 * ok.sum()))]; quiet = fr[ok][q]
    level = float(np.sqrt((quiet ** 2).mean()))
    w = min(n, 4096); spec = np.abs(np.fft.rfft(quiet[:, :w] * np.hanning(w), n=4096)).mean(axis=0)
    return max(min(level, cap), FLOOR), spec


def _noise(m, level, spec, rng):
    if spec is None:
        x = rng.normal(0, 1, m)
    else:
        blocks = []
        for _ in range(m // 2048 + 2):                       # random phase with the room's own colour, overlapped
            ph = np.exp(2j * np.pi * rng.random(len(spec)))
            blocks.append(np.fft.irfft(spec * ph, 4096) * np.hanning(4096))
        x = np.zeros(2048 * (len(blocks) + 1))
        for i, b in enumerate(blocks):
            x[i * 2048:i * 2048 + 4096] += b
        x = x[2048:2048 + m]
    r = np.sqrt((x ** 2).mean())
    return (x * (level / r) if r > 0 else x).astype(np.float32)


def fill(audio, sr, seed=7):
    a = np.asarray(audio, dtype=np.float32)
    if a.ndim > 1 or len(a) < sr // 10:
        return a
    dead = [(s, e) for s, e in _runs(np.abs(a) < 1e-6) if (e - s) >= MIN_S * sr]
    if not dead:
        return a
    level, spec = _tone_model(a, sr, dead)
    out = a.copy(); rng = np.random.default_rng(seed); edge = int(EDGE_S * sr)
    for s, e in dead:
        s0, e0 = max(0, s - edge), min(len(a), e + edge)     # run the tone under the fades on both sides too
        t = _noise(e0 - s0, level, spec, rng)
        if s0 > 0:
            t[:edge] *= np.linspace(0, 1, edge, dtype=np.float32)
        if e0 < len(a):
            t[-edge:] *= np.linspace(1, 0, edge, dtype=np.float32)
        out[s0:e0] += t
    return out
