#!/usr/bin/env python3
"""A deeper, clearer channel voice. Nothing here uploads anything; the voice files never leave this Mac.

  .venv/bin/python tools/voice_depth.py ref   [--semitones -2.0] [--formant 0.96]
      Makes assets/voices/owner_deep.wav from assets/voices/owner.wav: the same speaker, pitch lowered with
      Praat's overlap-add method (natural, no robot sound) and the vocal tract made slightly longer.
      Use it with "voice": "cb:owner_deep".

  .venv/bin/python tools/voice_depth.py fx  in.wav out.wav [--preset deep|thriller|plain] [--semitones 0]
      Finishing chain for a narration file: optional pitch drop, rumble cut, chest (low shelf), mud cut,
      presence for clear consonants, de-ess, compression, level. "thriller" adds a closer, darker tone and
      a short room tail for suspense lines.

  .venv/bin/python tools/voice_depth.py candidates [--text "..."]
      Speaks the same 30 seconds several ways into voice_reference/depth_test/ and measures each one
      (median pitch, words heard right by speech-to-text, words a minute). The owner's ears choose.
"""
import argparse, json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

PRESETS = {
    # rumble cut, chest, mud cut, presence, air, de-ess, compression, level
    "plain": "highpass=f=65,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=140,loudnorm=I=-18:TP=-2:LRA=7",
    "deep": ("highpass=f=60,bass=g=4:f=115:w=0.7,equalizer=f=280:t=q:w=1.2:g=-2.5,equalizer=f=3400:t=q:w=1.0:g=3.5,"
             "equalizer=f=8500:t=q:w=0.9:g=2,deesser=i=0.35,acompressor=threshold=-22dB:ratio=3.2:attack=6:release=120:makeup=2,"
             "loudnorm=I=-18:TP=-2:LRA=6"),
    # owner, 24 Dec 2026: "that kind of soft voice". Warm and close, no hard presence boost, smooth top, light compression.
    "soft": ("highpass=f=75,equalizer=f=190:t=q:w=1.0:g=1.5,equalizer=f=3200:t=q:w=1.2:g=-1.0,treble=g=-2.5:f=7500,"
             "deesser=i=0.45,acompressor=threshold=-20dB:ratio=2.0:attack=12:release=180:makeup=1,loudnorm=I=-18:TP=-2:LRA=8"),
    "soft_close": ("highpass=f=70,equalizer=f=170:t=q:w=1.0:g=2.5,equalizer=f=3000:t=q:w=1.2:g=-1.5,treble=g=-3.5:f=7000,"
                   "deesser=i=0.5,acompressor=threshold=-22dB:ratio=2.2:attack=10:release=170:makeup=1.5,loudnorm=I=-18:TP=-2:LRA=7"),
    "thriller": ("highpass=f=55,bass=g=6:f=105:w=0.7,equalizer=f=300:t=q:w=1.2:g=-2,equalizer=f=3000:t=q:w=1.0:g=3,"
                 "lowpass=f=9500,deesser=i=0.4,acompressor=threshold=-24dB:ratio=4:attack=5:release=110:makeup=3,"
                 "aecho=0.85:0.35:70|140:0.16|0.09,loudnorm=I=-18:TP=-2:LRA=5"),
}


def lower(src, dst, semitones=-2.0, formant=0.96):
    """Praat 'Change gender': pitch by a ratio, formants by a ratio, duration kept."""
    import parselmouth
    from parselmouth.praat import call
    snd = parselmouth.Sound(str(src))
    pitch = snd.to_pitch(pitch_floor=60, pitch_ceiling=400)
    med = call(pitch, "Get quantile", 0, 0, 0.5, "Hertz")
    new = med * (2 ** (semitones / 12.0))
    out = call(snd, "Change gender", 60, 400, formant, new, 1.0, 1.0)
    out.scale_peak(0.95)
    out.save(str(dst), "WAV")
    return med, new


def fx(src, dst, preset="deep", semitones=0.0, formant=1.0, norm=True):
    src, dst = Path(src), Path(dst)
    with tempfile.TemporaryDirectory() as td:
        a = src
        if abs(semitones) > 0.05 or abs(formant - 1.0) > 0.005:
            a = Path(td) / "low.wav"; lower(src, a, semitones, formant)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(a), "-af", PRESETS[preset] if norm else re.sub(r",loudnorm=[^,]*$", "", PRESETS[preset]), "-ar", "44100", "-ac", "1", str(dst)], check=True)
    return dst


def median_pitch(wav):
    import parselmouth
    from parselmouth.praat import call
    p = parselmouth.Sound(str(wav)).to_pitch(pitch_floor=60, pitch_ceiling=400)
    return round(call(p, "Get quantile", 0, 0, 0.5, "Hertz"), 1)


def heard(wav, text):
    from faster_whisper import WhisperModel
    m = WhisperModel("small.en", device="cpu", compute_type="int8")
    with tempfile.TemporaryDirectory() as td:
        w = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-ar", "16000", str(w)], check=True)
        import soundfile as sf
        arr, _ = sf.read(str(w), dtype="float32")
    segs, _ = m.transcribe(arr, word_timestamps=True)
    words = [w for s in segs for w in s.words]
    got = [re.sub(r"[^a-z0-9']", "", w.word.lower()) for w in words]
    want = [re.sub(r"[^a-z0-9']", "", w.lower()) for w in text.split()]
    want = [w for w in want if w]
    import difflib
    sm = difflib.SequenceMatcher(None, want, got)
    ok = sum(b.size for b in sm.get_matching_blocks())
    conf = sum(w.probability for w in words) / max(1, len(words))
    dur = (words[-1].end - words[0].start) if words else 0
    return {"words_right": f"{ok}/{len(want)}", "share": round(ok / max(1, len(want)), 3), "confidence": round(conf, 3),
            "wpm": round(len(want) / dur * 60) if dur else 0, "heard": " ".join(w.word.strip() for w in words)}


TEXT = ("For nineteen years, one person ran the company. "
        "In the spring, the board voted. Eleven days later, the vote was undone. "
        "Nobody outside that room knew why. "
        "This is the record of those eleven days.")


def candidates(text=TEXT):
    import numpy as np, soundfile as sf, tts
    out = ROOT / "voice_reference/depth_test"; out.mkdir(parents=True, exist_ok=True)
    sents = tts.split_sentences(text)

    def speak(voice, name, ex=0.5, cfg=0.5):
        f = out / f"_raw_{name}.wav"
        if f.exists():
            return f
        parts = tts._chatterbox_batch(sents, voice, exaggeration=ex, cfg_weight=cfg)
        gap = np.zeros(int(tts.SR * 0.32), dtype="float32")
        a = np.concatenate([x for p in parts for x in (p, gap)])
        f = out / f"_raw_{name}.wav"; sf.write(str(f), a, tts.SR); return f

    rows = []
    base = speak("cb:owner", "owner")
    made = {
        "A_as_now": fx(base, out / "A_as_now.wav", "plain"),
        "B_same_take_eq_only": fx(base, out / "B_same_take_eq_only.wav", "deep"),
        "C_same_take_1.5_lower": fx(base, out / "C_same_take_1.5_lower.wav", "deep", -1.5, 0.97),
        "D_same_take_2.5_lower": fx(base, out / "D_same_take_2.5_lower.wav", "deep", -2.5, 0.95),
    }
    if (ROOT / "assets/voices/owner_deep.wav").exists():
        deep = speak("cb:owner_deep", "owner_deep")
        made["E_deep_reference"] = fx(deep, out / "E_deep_reference.wav", "deep")
        slow = speak("cb:owner_deep", "owner_deep_slow", ex=0.6, cfg=0.3)
        made["F_deep_reference_thriller"] = fx(slow, out / "F_deep_reference_thriller.wav", "thriller")
    for name, f in made.items():
        r = {"file": f.name, "median_pitch_hz": median_pitch(f)}; r.update(heard(f, text)); rows.append(r)
        print(json.dumps({k: v for k, v in r.items() if k != "heard"}))
    (out / "RESULTS.json").write_text(json.dumps({"text": text, "rows": rows}, indent=1))
    return rows


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("ref"); a.add_argument("--semitones", type=float, default=-2.0); a.add_argument("--formant", type=float, default=0.96)
    b = sub.add_parser("fx"); b.add_argument("src"); b.add_argument("dst"); b.add_argument("--preset", default="deep"); b.add_argument("--semitones", type=float, default=0.0); b.add_argument("--formant", type=float, default=1.0)
    c = sub.add_parser("candidates"); c.add_argument("--text", default=TEXT)
    args = ap.parse_args()
    if args.cmd == "ref":
        dst = ROOT / "assets/voices/owner_deep.wav"
        med, new = lower(ROOT / "assets/voices/owner.wav", dst, args.semitones, args.formant)
        print(f"reference median pitch {med:.0f} Hz -> {new:.0f} Hz; wrote {dst}")
    elif args.cmd == "fx":
        print(fx(args.src, args.dst, args.preset, args.semitones, args.formant))
    else:
        candidates(args.text)
