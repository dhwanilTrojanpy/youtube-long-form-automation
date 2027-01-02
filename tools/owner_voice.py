#!/usr/bin/env python3
"""The owner's own voice, two ways. Nothing here uploads anything.

  .venv/bin/python tools/owner_voice.py clean  voice_reference/my_take.m4a
      Cleans one recording: rumble cut, noise reduction, even level, long pauses trimmed.
      Writes <name>_clean.wav beside it.

  .venv/bin/python tools/owner_voice.py sample voice_reference/sample.m4a [--semitones -1.5]
      Makes the channel voice reference from a 1 to 2 minute sample (the best 30 s of steady speech).
      Writes assets/voices/owner.wav; set "voice": "cb:owner" in the channel file to use it.
      --semitones shifts the pitch a little so the voice is harder to recognise.

  .venv/bin/python tools/owner_voice.py align  voice_reference/full_read_clean.wav projects/<slug>
      For a full narration read by the owner: finds each script sentence in the recording (faster-whisper word
      times) and writes projects/<slug>/work/owner_read.json with start and end per sentence, and a list of
      sentences it could not find (to re-record).
"""
import argparse, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLEAN = "highpass=f=70,afftdn=nr=14:nf=-42,acompressor=threshold=-21dB:ratio=3:attack=8:release=160,loudnorm=I=-18:TP=-2:LRA=7"


def clean(src, dst=None, trim=True):
    src = Path(src); dst = Path(dst) if dst else src.with_name(src.stem + "_clean.wav")
    af = CLEAN + (",silenceremove=stop_periods=-1:stop_duration=1.2:stop_threshold=-45dB" if trim else "")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", "44100", "-af", af, str(dst)], check=True)
    return dst


def sample(src, semitones=0.0):
    import numpy as np, soundfile as sf
    c = clean(src)
    y, sr = sf.read(str(c)); y = y if y.ndim == 1 else y.mean(axis=1)
    win = int(30 * sr)
    if len(y) > win:  # the 30 s with the steadiest level
        hop = sr; best, at = 1e9, 0
        for a in range(0, len(y) - win, hop):
            fr = np.sqrt(np.mean(y[a:a + win].reshape(-1, sr // 10) ** 2, axis=1) + 1e-9)
            v = float(np.std(20 * np.log10(fr)))
            if v < best: best, at = v, a
        y = y[at:at + win]
    out = ROOT / "assets/voices/owner.wav"; tmp = out.with_suffix(".tmp.wav"); sf.write(str(tmp), y, sr)
    r = 2 ** (semitones / 12)
    af = f"asetrate={int(sr * r)},aresample={sr},atempo={1 / r:.5f}" if abs(semitones) > 0.01 else "anull"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-af", af, str(out)], check=True); tmp.unlink()
    print(f"voice reference written: {out} ({len(y) / sr:.0f} s, pitch shift {semitones} semitones)")


def align(wav, project):
    from faster_whisper import WhisperModel
    project = Path(project); nar = json.loads((project / "narration.json").read_text())
    sents = [(sc["id"], s.strip()) for sc in nar["scenes"] for s in re.split(r"(?<=[.!?])\s+", sc.get("text", "")) if s.strip()]
    import numpy as np
    # decoded with ffmpeg first: faster_whisper cannot open a file path with the installed PyAV
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    segs, _ = WhisperModel("small.en", compute_type="int8").transcribe(np.frombuffer(raw, np.float32), word_timestamps=True)
    words = [(re.sub(r"[^a-z0-9]", "", w.word.lower()), w.start, w.end) for s in segs for w in s.words]
    words = [w for w in words if w[0]]
    out, miss, pos = [], [], 0
    for sid, s in sents:
        tk = [re.sub(r"[^a-z0-9]", "", x.lower()) for x in s.split()]; tk = [x for x in tk if x]
        hit = None
        for a in range(pos, min(len(words), pos + 400)):
            got = sum(1 for k, x in enumerate(tk) if a + k < len(words) and words[a + k][0] == x)
            if got >= max(2, int(0.7 * len(tk))):
                hit = a; break
        if hit is None:
            miss.append({"scene": sid, "sentence": s}); continue
        b = min(len(words) - 1, hit + len(tk) - 1)
        out.append({"scene": sid, "sentence": s, "start": round(words[hit][1], 2), "end": round(words[b][2], 2)}); pos = b + 1
    (project / "work").mkdir(exist_ok=True)
    (project / "work/owner_read.json").write_text(json.dumps({"found": out, "to_record_again": miss}, indent=1))
    print(f"{len(out)} of {len(sents)} sentences found; {len(miss)} to record again; see work/owner_read.json")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["clean", "sample", "align"]); ap.add_argument("src"); ap.add_argument("project", nargs="?")
    ap.add_argument("--semitones", type=float, default=0.0)
    a = ap.parse_args()
    if a.cmd == "clean": print(clean(a.src))
    elif a.cmd == "sample": sample(a.src, a.semitones)
    else: align(a.src, a.project or sys.exit("give the project folder"))
