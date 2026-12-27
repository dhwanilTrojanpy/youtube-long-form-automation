#!/usr/bin/env python3
"""Audition and measure the tense cue library in tools/music.py, and measure the free-licence library.

Nobody on this project can listen, so everything here is a measurement: level, spectrum, tempo, onsets and how
different the seven styles are from each other. The owner's ears are the real test; this only shows the cues are
level-correct, bass-led but audible on a phone, moving, and not seven copies of one pattern.

  .venv/bin/python tools/music_audition.py              renders assets/music/audition/ and writes REPORT.md
  .venv/bin/python tools/music_audition.py --library    measures assets/music/library/ and writes INDEX.md
"""
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import music  # noqa: E402

SR = 44100
ROOT = Path(__file__).resolve().parent.parent
AUD = ROOT / "assets" / "music" / "audition"
LIB = ROOT / "assets" / "music" / "library"
INTENSITIES = (0.4, 0.7, 1.0)
SIMILAR = 0.30  # two styles whose difference score is under this are "too similar"


def load(path):
    """Any audio file to stereo float32 at 44.1 kHz (through ffmpeg)."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def lufs(path):
    """Integrated loudness (EBU R128) from ffmpeg."""
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    for line in reversed(err.splitlines()):
        s = line.strip()
        if s.startswith("I:") and "LUFS" in s:
            return float(s.split()[1])
    return None


def save_mp3(y, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        w = Path(td) / "a.wav"; sf.write(str(w), y, SR, subtype="PCM_24")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(w), "-c:a", "libmp3lame", "-b:a", "192k", str(path)], check=True)
        return lufs(w)


def _db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def onset_env(m):
    """Spectral flux (log magnitude, rises only), one value per 512-sample hop."""
    f, t, Z = signal.stft(m, SR, nperseg=2048, noverlap=2048 - 512, boundary=None, padded=False)
    mag = np.log1p(200 * np.abs(Z))
    flux = np.maximum(0, np.diff(mag, axis=1)).sum(axis=0)
    return flux, 512 / SR


def onsets(flux, hop):
    """Peaks of the flux that stand out of their surroundings. Returns times in seconds."""
    if len(flux) < 20:
        return np.array([])
    w = max(3, int(0.25 / hop)); k = np.ones(2 * w + 1) / (2 * w + 1)
    local = np.convolve(flux, k, mode="same"); thr = local * 1.35 + 0.06 * float(np.percentile(flux, 99))
    out = []; last = -1e9
    for i in range(2, len(flux) - 2):
        if flux[i] > thr[i] and flux[i] >= flux[i - 2:i + 3].max() and (i - last) * hop > 0.05:
            out.append(i); last = i
    return np.array(out) * hop


def tempo(flux, hop):
    """Tempo guess from the autocorrelation of the flux, 50 to 180 BPM, mild preference for about 100.
    A guess: it can land on half, double or (in 7/8) another multiple of the real pulse."""
    x = flux - flux.mean()
    if not np.any(x):
        return 0.0, 0.0
    ac = signal.correlate(x, x, mode="full")[len(x) - 1:]; ac /= ac[0] + 1e-12
    best, bv = 0.0, -1.0
    for bpm in np.arange(50, 180.5, 0.5):
        lag = 60 / bpm / hop; i = int(lag); fr = lag - i
        if i + 1 >= len(ac):
            continue
        v = (ac[i] * (1 - fr) + ac[i + 1] * fr) * np.exp(-0.5 * (np.log2(bpm / 100) / 0.9) ** 2)
        if v > bv:
            best, bv = float(bpm), float(v)
    return best, bv


def bands(m, lo=40.0, hi=12000.0, count=40, mel=True, amp=False):
    """Average power in `count` bands (mel-spaced, or log-spaced when mel is False), in dB with the mean removed."""
    f, p = signal.welch(m, SR, nperseg=min(8192, len(m)))
    if mel:
        mm = np.linspace(2595 * np.log10(1 + lo / 700), 2595 * np.log10(1 + hi / 700), count + 1)
        edges = 700 * (10 ** (mm / 2595) - 1)
    else:
        edges = lo * (hi / lo) ** (np.arange(count + 1) / count)
    v = np.array([p[(f >= a) & (f < b)].mean() if np.any((f >= a) & (f < b)) else 0.0 for a, b in zip(edges[:-1], edges[1:])])
    if amp:
        return np.sqrt(v)
    d = 10 * np.log10(v + 1e-14); d = np.maximum(d, d.max() - 70)
    return d - d.mean()


def cosd(a, b):
    return float(1 - np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-12))


def measure(y):
    """All the numbers for one piece of audio (stereo or mono float array)."""
    y = np.asarray(y, np.float32); m = y.mean(axis=1) if y.ndim == 2 else y
    f, p = signal.welch(m, SR, nperseg=min(8192, len(m))); tot = float(p.sum()) + 1e-20
    flux, hop = onset_env(m); on = onsets(flux, hop); bpm, conf = tempo(flux, hop)
    dur = len(m) / SR
    return dict(duration_s=round(dur, 2), rms_db=round(_db(np.sqrt(np.mean(y.astype(np.float64) ** 2))), 1),
                peak_db=round(_db(np.max(np.abs(y))), 2),
                below_300=round(float(p[f < 300].sum()) / tot, 3), above_300=round(float(p[f >= 300].sum()) / tot, 3),
                band_1k_4k=round(float(p[(f >= 1000) & (f < 4000)].sum()) / tot, 4),
                centroid_hz=round(float((f * p).sum()) / tot, 0), onsets_per_min=round(len(on) / dur * 60, 0),
                tempo_est=bpm, tempo_conf=round(conf, 2), mel=bands(m))


def difference(a, b):
    """Difference score between two measured cues: cosine distance of the mel spectra (x4, they are all dark, so
    raw distances are small), plus octaves between the tempos used (x0.5), plus octaves between the onset rates
    (x0.5)."""
    return 4 * cosd(a["mel"], b["mel"]) + 0.5 * abs(np.log2(a["tempo_used"] / b["tempo_used"])) + \
        0.5 * abs(np.log2((a["onsets_per_min"] + 10) / (b["onsets_per_min"] + 10)))


def section_change(y, bar_s):
    """How much consecutive eight-bar sections differ: cosine distance of the amplitude in 84 semitone-wide bands
    (40 Hz to 5 kHz), so a change of notes counts as well as a change of instruments. Returns (mean, smallest, sections)."""
    m = y.mean(axis=1); L = int(8 * bar_s * SR); secs = [m[i:i + L] for i in range(0, len(m) - L + 1, L)]
    if len(secs) < 2:
        return None
    v = [bands(s, 40, 5120, 84, mel=False, amp=True) for s in secs]
    d = [cosd(v[i], v[i + 1]) for i in range(len(v) - 1)]
    return round(float(np.mean(d)), 3), round(float(np.min(d)), 3), len(secs)


def _row(name, x, extra=""):
    return (f"| {name} | {x.get('tempo_used', '')} | {x['tempo_est']:.0f} | {x['rms_db']} | {x['peak_db']} | {x.get('lufs', '')} | "
            f"{x['below_300'] * 100:.0f}% | {x['above_300'] * 100:.0f}% | {x['band_1k_4k'] * 100:.1f}% | {x['onsets_per_min']:.0f} | {x['centroid_hz']:.0f} |{extra}")


def audition():
    AUD.mkdir(parents=True, exist_ok=True)
    rows, by_style, speed = [], {}, {}
    for style in music.LONGFORM_TENSE_STYLES:
        for it in INTENSITIES:
            t0 = time.time(); y = music.longform_tense(40, style, it, seed=1); dt = time.time() - t0
            x = measure(y); plan = music.longform_tense_plan(style, it, 1)
            x["tempo_used"] = plan["bpm"]; x["meter"] = plan["meter"]
            name = f"{style}_i{int(it * 100):03d}.mp3"; x["lufs"] = save_mp3(y, AUD / name)
            rows.append((name, x)); speed[(style, it)] = dt / 40 * 60
            if it == 0.7:
                by_style[style] = x
            print(name, {k: v for k, v in x.items() if k != "mel"}, f"{dt:.1f}s", flush=True)
    # trailer cue
    flashes = [9.0, 14.5, 19.2, 23.7, 27.0]; title_at = 36.0
    tr = music.longform_trailer_cue(40, title_at, flashes, seed=1)
    xt = measure(tr); xt["lufs"] = save_mp3(tr, AUD / "trailer_cue.mp3")
    mono = np.abs(tr).max(axis=1); w = int(0.03 * SR); checks = []
    for f in flashes + [title_at]:
        i = int(round(f * SR))
        before = _db(np.sqrt(np.mean(tr[i - w:i].astype(np.float64) ** 2))); after = _db(np.sqrt(np.mean(tr[i:i + w].astype(np.float64) ** 2)))
        ceil = float(mono[i - int(0.05 * SR):i].max()); over = np.nonzero(mono[i:i + int(0.1 * SR)] > ceil)[0]
        checks.append((f, before, after, (over[0] / SR * 1000) if len(over) else float("nan")))
    stop = int(round((title_at + 0.35) * SR)); tail_max = float(np.max(np.abs(tr[stop:]))) if stop < len(tr) else 0.0
    # all styles back to back
    parts, order = [], []
    for style in music.LONGFORM_TENSE_STYLES:
        parts.append(music.longform_tense(20, style, 0.7, seed=1)); parts.append(np.zeros((int(0.5 * SR), 2), np.float32))
        order.append(style)
    save_mp3(np.concatenate(parts[:-1]), AUD / "ALL_STYLES_20s_each.mp3")
    # stings
    st_rows = []
    for k in music.STING_KINDS:
        s = music.sting(k, 1); xs = measure(s); sf.write(str(AUD / f"sting_{k}.wav"), s, SR, subtype="PCM_24")
        st_rows.append((k, len(s) / SR, xs))
    # three minutes of each: speed and movement
    long_rows = []
    for style in music.LONGFORM_TENSE_STYLES:
        t0 = time.time(); y = music.longform_tense(180, style, 0.7, seed=1); dt = time.time() - t0
        plan = music.longform_tense_plan(style, 0.7, 1); ch = section_change(y, plan["bar_s"])
        thirds = [round(_db(np.sqrt(np.mean(y[int(a * 60 * SR):int((a + 1) * 60 * SR)].astype(np.float64) ** 2))), 1) for a in range(3)]
        long_rows.append((style, dt / 3, ch, thirds)); print("180 s", style, f"{dt:.1f}s", ch, thirds, flush=True)
    ref = measure(music.longform_thriller(40, 0.7, seed=1))
    yr = music.longform_thriller(180, 0.7, seed=1)
    ref_change = None
    for bpm_try in (96, 100, 104, 108):  # longform_thriller does not report its tempo: take the best-matching grid
        ch = section_change(yr, 240 / bpm_try)
        if abs(bpm_try - measure(yr[:40 * SR])["tempo_est"]) < 2.5:
            ref_change = (bpm_try, ch)
    # difference matrix
    S = music.LONGFORM_TENSE_STYLES
    D = np.array([[difference(by_style[a], by_style[b]) for b in S] for a in S])
    C = np.array([[cosd(by_style[a]["mel"], by_style[b]["mel"]) for b in S] for a in S])
    close = [(S[i], S[j], D[i, j]) for i in range(len(S)) for j in range(i + 1, len(S)) if D[i, j] < SIMILAR]
    head = "| File | Tempo used (BPM) | Tempo guessed from audio | RMS dBFS | Peak dBFS | LUFS | Below 300 Hz | Above 300 Hz | 1 to 4 kHz | Onsets per min | Centroid Hz |\n|---|---|---|---|---|---|---|---|---|---|---|"
    L = ["# Tense cue audition: measured, not heard", "",
         f"Made by `tools/music_audition.py` on {time.strftime('%Y-%m-%d')}. **Nobody on this project can listen.** These cues were designed from a written description of thriller underscore and tuned by the numbers below. The numbers show level, balance, pulse and that the styles differ; they cannot show that a cue sounds good. The owner's ears decide.", "",
         "## Listen first", "",
         f"`ALL_STYLES_20s_each.mp3`: each style for 20 s at intensity 0.7, 0.5 s of silence between them, in this order: " + ", ".join(f"{i + 1}. {s} (starts {i * 20.5:.1f} s)" for i, s in enumerate(order)) + ".", "",
         "Then the single files: `<style>_i040.mp3`, `_i070.mp3`, `_i100.mp3` (40 s each at intensity 0.4, 0.7, 1.0), `trailer_cue.mp3`, `sting_<kind>.wav`.", "",
         "## Each file", "", head]
    L += [_row(n, x) for n, x in rows]
    L += [_row("trailer_cue.mp3", xt), _row("(for comparison) longform_thriller 0.7, not saved", ref), "",
          "Reading it: energy is measured with a Welch spectrum of the mono sum. \"Tempo guessed\" comes from the audio alone and often lands on half or double the real tempo, or on another grouping in 7/8; \"tempo used\" is what the generator played. Onsets are peaks in spectral flux. The 1 to 4 kHz share is the band a phone speaker plays best; `longform_thriller` is the earlier cue for comparison.", "",
         "## How different the seven styles are (intensity 0.7)", "",
         f"Score = 4 x cosine distance of the 40-band mel spectra + 0.5 x octaves between tempos + 0.5 x octaves between onset rates. Under {SIMILAR} would count as too similar.", "",
         "| | " + " | ".join(S) + " |", "|---|" + "---|" * len(S)]
    L += [f"| **{a}** | " + " | ".join("-" if i == j else f"{D[i, j]:.2f}" for j in range(len(S))) + " |" for i, a in enumerate(S)]
    L += ["", "Cosine distance of the mel spectra alone (all seven are dark and bass-led on purpose, so these are small numbers):", "",
          "| | " + " | ".join(S) + " |", "|---|" + "---|" * len(S)]
    L += [f"| **{a}** | " + " | ".join("-" if i == j else f"{C[i, j]:.3f}" for j in range(len(S))) + " |" for i, a in enumerate(S)]
    L += ["", ("Pairs under the line: " + "; ".join(f"{a} and {b} ({d:.2f})" for a, b, d in close) + ".") if close else
          f"No pair is under {SIMILAR}. Closest pair: " + min(((S[i], S[j], D[i, j]) for i in range(len(S)) for j in range(i + 1, len(S))), key=lambda z: z[2]).__repr__() + ".", "",
          "| Style | Metre | Tempo used | Onsets per min | Centroid Hz | Below 300 Hz | 1 to 4 kHz |", "|---|---|---|---|---|---|---|"]
    L += [f"| {s} | {by_style[s]['meter']} | {by_style[s]['tempo_used']} | {by_style[s]['onsets_per_min']:.0f} | {by_style[s]['centroid_hz']:.0f} | {by_style[s]['below_300'] * 100:.0f}% | {by_style[s]['band_1k_4k'] * 100:.1f}% |" for s in S]
    L += ["", "## Three minutes of each: speed and movement", "",
          "Section change = cosine distance between the band amplitudes of consecutive eight-bar sections over 84 semitone bands (0 would be an exact repeat).", "",
          "| Style | Render time per minute of audio | Eight-bar sections | Mean section change | Smallest section change | RMS of minute 1, 2, 3 (dBFS) |", "|---|---|---|---|---|---|"]
    L += [f"| {s} | {dt:.1f} s | {ch[2] if ch else '-'} | {ch[0] if ch else '-'} | {ch[1] if ch else '-'} | {', '.join(str(v) for v in th)} |" for s, dt, ch, th in long_rows]
    if ref_change:
        L += ["", f"For comparison, the earlier `longform_thriller` (about {ref_change[0]} BPM) measured the same way: mean {ref_change[1][0]}, smallest {ref_change[1][1]}. The bass note and drone stay on one root in most styles and carry most of the energy, so these numbers stay small even when the upper parts change; dread and grief move their bass, so theirs are larger."]
    L += ["", "## Trailer cue checks", "",
          f"`longform_trailer_cue(40, {title_at}, {flashes})`. For each time: level in the 30 ms before and after, and how soon after the asked time the signal passes the loudest sample of the 50 ms before it (the impact itself starts on the exact sample; a low boom needs a few ms to swing up).", "",
          "| Time asked (s) | 30 ms before (dBFS) | 30 ms after (dBFS) | Jump | First sample louder than the 50 ms before |", "|---|---|---|---|---|"]
    L += [f"| {f}{' (title)' if f == title_at else ''} | {b:.1f} | {a:.1f} | {a - b:+.1f} dB | {j:+.1f} ms |" for f, b, a, j in checks]
    L += ["", f"Largest sample after title_at + 0.35 s: {tail_max!r} (must be 0.0).", "",
          "## One-shots: `music.sting(kind)`", "", "| Kind | Length | Peak dBFS | Below 300 Hz | 1 to 4 kHz | Centroid Hz |", "|---|---|---|---|---|---|"]
    L += [f"| {k} | {d:.2f} s | {x['peak_db']} | {x['below_300'] * 100:.0f}% | {x['band_1k_4k'] * 100:.1f}% | {x['centroid_hz']:.0f} |" for k, d, x in st_rows]
    L += ["", "## Limits", "",
          "- Not heard by anyone. A cue can pass every number here and still sound cheap, thin or irritating.",
          "- All sound is synthesised from sines, saws and noise: no sampled instruments. \"Piano\", \"strings\", \"marimba\" and \"brass\" are simple models and will not pass for recordings.",
          "- Loudness (LUFS) is of the file alone; the editor sets the level under the voice.",
          "- \"reveal\" is one-way (build, hit, tail); it is not meant to loop. The others fade 2 s at each end and can be crossfaded.", ""]
    (AUD / "REPORT.md").write_text("\n".join(L))
    print("wrote", AUD / "REPORT.md"); print("close pairs:", close); print("tail_max", tail_max, checks)
    return close


def library():
    rows = []
    for j in sorted(LIB.glob("*/*.json")):
        meta = json.loads(j.read_text()); a = next((p for p in (j.with_suffix(e) for e in (".mp3", ".ogg", ".wav", ".flac")) if p.exists()), None)
        if a is None:
            continue
        y = load(a); x = measure(y); x["lufs"] = lufs(a); x.pop("mel")
        meta["measured"] = dict(x, measured_on=time.strftime("%Y-%m-%d"), note="measured by tools/music_audition.py; not listened to")
        j.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
        rows.append((a, meta, x)); print(a.name, x, flush=True)
    L = ["# Free-licence music library", "",
         f"Measured by `tools/music_audition.py --library` on {time.strftime('%Y-%m-%d')}. **Not listened to by anyone on the project**: the mood tag comes from the composer's own description, the numbers from measurement. Listen before using a track.", "",
         "| File | Title | Artist | Licence | Mood (folder) | Length | LUFS | Below 300 Hz | 1 to 4 kHz | Tempo guess (BPM) | Onsets per min |", "|---|---|---|---|---|---|---|---|---|---|---|"]
    for a, m, x in rows:
        L.append(f"| `{a.relative_to(LIB)}` | {m.get('title')} | {m.get('artist')} | {m.get('licence')} | {a.parent.name} | {int(x['duration_s'] // 60)}:{int(x['duration_s'] % 60):02d} | {x['lufs']} | {x['below_300'] * 100:.0f}% | {x['band_1k_4k'] * 100:.1f}% | {x['tempo_est']:.0f} | {x['onsets_per_min']:.0f} |")
    L += ["", "## Rules for using a track", "",
          "- Every track here is CC BY 4.0 (or CC0 where the table says so): commercial use on YouTube is allowed **if the credit line is in the video description**. The exact line is the `attribution` field in the `.json` beside each file. The licence text as fetched is in `licences/`.",
          "- **YouTube Content ID can still claim CC BY music.** Other people register these well-known tracks, or songs that sample them, and a claim can land on a correctly credited video. So each use is logged: add a line to `USAGE_LOG.md` in this folder (date, video slug, track file, where the credit was placed), and keep the `.json` and the licence text as proof for a dispute.",
          "- The tempo is a guess from the audio and can be half or double the real one. The mood tag is a reading of the composer's tags, not of the sound.",
          "- Our own generated cues (`music.longform_tense`, `longform_thriller`) carry no claim risk; these tracks are the alternative when the owner prefers how they sound.",
          "- Tracks that could not be fetched automatically, and more candidates, are in `FOR_OWNER_TO_DOWNLOAD.md`.",
          "- Nothing here was taken from the reference videos.", ""]
    if (LIB / "NOTES.md").exists():  # hand-written notes are kept across re-measuring
        L += [(LIB / "NOTES.md").read_text()]
    (LIB / "INDEX.md").write_text("\n".join(L))
    log = LIB / "USAGE_LOG.md"
    if not log.exists():
        log.write_text("# Usage log for library tracks\n\nOne line per use, so a Content ID claim can be answered.\n\n| Date | Video (project slug) | Track file | Credit placed in | Claim received? |\n|---|---|---|---|---|\n")
    print("wrote", LIB / "INDEX.md")


if __name__ == "__main__":
    library() if "--library" in sys.argv else audition()
