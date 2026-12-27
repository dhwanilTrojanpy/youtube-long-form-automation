#!/usr/bin/env python3
"""Splits a studied video's sound into voice and music, then names what is in the music.
Called by study_extra.py with its own Python so the main .venv stays untouched. Install once:

  uv venv .venv-audio --python 3.12
  uv pip install --python .venv-audio/bin/python torch torchaudio demucs transformers numpy

Writes voice_only.wav, music_only.wav and music.json. Demucs (MIT) separates; the AST AudioSet model
(BSD-3) names instruments, mood and effects.
"""
import collections, json, subprocess, sys
from pathlib import Path

import numpy as np
import torch

SR = 44100
KEYS = "C C# D D# E F F# G G# A A# B".split()


def separate(x):
    from demucs.apply import apply_model
    from demucs.pretrained import get_model
    model = get_model("htdemucs").eval()
    ref = torch.from_numpy(x.mean(0).copy())
    mean, std = float(ref.mean()), float(ref.std()) + 1e-8
    voice, block, k = np.empty_like(x), 300 * SR, model.sources.index("vocals")
    for s in range(0, x.shape[1], block):        # five minutes at a time, so an hour-long video fits in memory
        wav = torch.from_numpy(x[:, s:s + block].copy())
        if wav.shape[1] < SR:                    # a sliver at the very end: too short to separate
            voice[:, s:s + block] = 0
            continue
        with torch.no_grad():
            out = apply_model(model, ((wav - mean) / std)[None], device="cpu", split=True, overlap=0.1)[0]
        voice[:, s:s + block] = (out[k] * std + mean).numpy()
    return voice, x - voice


def save(path, x):
    pcm = (np.clip(x.T, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", str(path)],
                   input=pcm, check=True)


def spectra(x, win=4096, hop=1024):
    w = np.hanning(win).astype(np.float32)
    n = max(0, (len(x) - win) // hop)
    for s in range(0, n, 1000):
        idx = np.arange(s, min(n, s + 1000))[:, None] * hop + np.arange(win)
        yield np.abs(np.fft.rfft(x[idx] * w, axis=1))


def tempo_key(x):
    # key: a long window (1.3 Hz steps), or bass notes smear onto the next semitone
    fk = np.fft.rfftfreq(32768, 1 / SR)
    ok = (fk > 50) & (fk < 2000)
    pc = np.round(12 * np.log2(fk[ok] / 440) + 9).astype(int) % 12
    chroma = np.zeros(12)
    for m in spectra(x, 32768, 8192):
        p = m[:, ok] ** 2
        for k in range(12):
            chroma[k] += np.sqrt(p[:, pc == k].sum(1)).sum()
    f = np.fft.rfftfreq(4096, 1 / SR)
    flux, prev, bright, bands = [], None, [], np.zeros(3)
    for m in spectra(x):
        e = m ** 2
        bands += [e[:, f < 300].sum(), e[:, (f >= 300) & (f < 2000)].sum(), e[:, f >= 2000].sum()]
        l = np.log1p(20 * m)
        full = np.vstack([l[:1] if prev is None else prev, l])
        flux.append(np.maximum(np.diff(full, axis=0), 0).sum(1))
        prev = l[-1:]
        bright.append((m * f).sum(1) / (m.sum(1) + 1e-6))
    flux = np.concatenate(flux)
    flux = flux - flux.mean()
    size = 1 << (2 * len(flux) - 1).bit_length()
    ac = np.fft.irfft(np.abs(np.fft.rfft(flux, size)) ** 2)[:len(flux)]
    rate = SR / 1024
    lags = np.arange(int(rate * 60 / 180), min(int(rate), len(ac) - 1))
    prior = np.exp(-0.5 * (np.log2(60 * rate / lags / 110) / 0.8) ** 2)      # favour everyday tempos
    k = int(np.argmax(ac[lags] * prior))
    maj = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    mnr = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
    fits = sorted(((np.corrcoef(chroma, np.roll(pr, r))[0, 1], f"{KEYS[r]} {nm}")
                   for r in range(12) for pr, nm in ((maj, "major"), (mnr, "minor"))), reverse=True)
    return {"tempo_bpm": round(60 * rate / lags[k]), "tempo_confidence": round(float(ac[lags[k]] / (ac[0] + 1e-9)), 2),
            "key": fits[0][1], "key_confidence": round(float(fits[0][0] - fits[1][0]), 2),
            "brightness_hz": round(float(np.median(np.concatenate(bright)))),
            "energy_share_bass_mid_treble": [round(float(b), 2) for b in bands / (bands.sum() + 1e-9)]}


LEFTOVER = ("Insect", "Fly, housefly", "Bee, wasp, etc.", "Mosquito", "Cricket", "Buzz", "Speech", "Hum",
            "Male speech, man speaking", "Female speech, woman speaking", "Narration, monologue", "Conversation")


def name_sounds(x, seconds, quiet):
    """quiet: one flag per half second, true where the voice stem is silent."""
    from transformers import ASTFeatureExtractor, ASTForAudioClassification
    name = "MIT/ast-finetuned-audioset-10-10-0.4593"
    ex, model = ASTFeatureExtractor.from_pretrained(name), ASTForAudioClassification.from_pretrained(name).eval()
    mono = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)),
                     np.convolve(x, np.hanning(7) / np.hanning(7).sum(), "same")).astype(np.float32)
    def top(seg):
        with torch.no_grad():
            pr = torch.sigmoid(model(**ex(seg, sampling_rate=16000, return_tensors="pt")).logits[0]).numpy()
        return [(model.config.id2label[int(i)], float(pr[i])) for i in np.argsort(-pr)[:8] if pr[i] > 0.05]

    size, total, parts = 160000, collections.Counter(), []
    # the cleanest answer comes from the moments without voice, glued together
    free = np.concatenate([mono[i * 8000:(i + 1) * 8000] for i in np.flatnonzero(quiet)] or [mono[:0]])
    res = {}
    if len(free) >= 5 * 16000:
        chunks = [free[s:s + size] for s in range(0, len(free), size) if len(free[s:s + size]) >= 3 * 16000][:12]
        clean = collections.Counter()
        for seg in chunks:
            for l, v in top(seg):
                clean[l] += v / len(chunks)
        res = {"sounds_without_voice": [[l, round(v, 2)] for l, v in clean.most_common(12)],
               "sounds_without_voice_seconds": round(len(free) / 16000)}
    starts = list(range(0, max(1, len(mono) - size // 2), size))
    if len(starts) > 40:
        starts = [starts[int(i)] for i in np.linspace(0, len(starts) - 1, 40)]
    for s in starts:
        seg = mono[s:s + size]
        if np.sqrt((seg ** 2).mean()) < 1e-3:
            parts.append([round(s / 16000), ["silent"]])
            continue
        talk = not quiet[s // 8000:(s + size) // 8000].all()      # leftovers of the voice sound like insects
        best = [(l, v) for l, v in top(seg) if not (talk and l in LEFTOVER)]
        for l, v in best:
            total[l] += v / len(starts)
        parts.append([round(s / 16000), [l for l, _ in best[:5]]])
    return res | {"sounds_overall": [[l, round(v, 2)] for l, v in total.most_common(15)], "sounds_every_10s": parts,
                  "sounds_note": "under the voice, names that only describe leftovers of the removed voice are dropped"
                                 + ("; trust sounds_without_voice most" if res else
                                    "; there was no stretch without voice to check them against")}




def main(folder):
    folder = Path(folder)
    video = folder / "video.mp4"
    if not video.exists():
        video = json.loads((folder / "data.json").read_text())["source_file"]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le",
                          "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).T
    voice, rest = separate(x)
    save(folder / "voice_only.wav", voice)
    save(folder / "music_only.wav", rest)
    db = lambda y: 20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-6)
    mono, sec = rest.mean(0), x.shape[1] / SR
    level = [round(float(db(mono[int(i * SR * sec / 20):int((i + 1) * SR * sec / 20)]))) for i in range(20)]
    half = SR // 2
    n = x.shape[1] // half
    vdb = np.array([db(voice[:, i * half:(i + 1) * half]) for i in range(n)])
    mdb = np.array([db(rest[:, i * half:(i + 1) * half]) for i in range(n)])
    quiet = vdb < min(-45, np.percentile(vdb, 75) - 25) if n else np.zeros(0, bool)
    res = {"music_level_against_voice_db": round(float(db(rest) - db(voice)), 1),
           "music_level_through_the_video_db": level,
           "seconds_without_voice": round(float(quiet.sum()) / 2, 1)}
    if quiet.any() and not quiet.all():      # does the music duck under the voice?
        res |= {"music_db_under_the_voice": round(float(np.median(mdb[~quiet])), 1),
                "music_db_when_the_voice_stops": round(float(np.median(mdb[quiet])), 1)}
    if db(rest) > -55:
        res |= tempo_key(mono)
        try:
            res |= name_sounds(mono, sec, quiet)
        except Exception as e:
            res["sounds_note"] = f"sound naming failed: {str(e)[:150]}"
    else:
        res["note"] = "almost no music or effects"
    (folder / "music.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])
