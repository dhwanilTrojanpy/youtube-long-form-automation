#!/usr/bin/env python3
"""Re-speak chosen narration sentences and keep the clearest take.

    .venv/bin/python tools/voice_respeak.py projects/<slug> --line "lack of candor" --word candor [--line ... --word ...] [--takes 6]

For each --line (a piece of text that picks one cached sentence of the project's voice parts) it speaks the sentence
again with several seeds, listens back to every take AND the take in use with speech-to-text, and keeps the take
where (1) every word is heard and (2) the --word that follows the --line is heard with the highest confidence.
Use it for a word the owner or the review marked as unclear (rule 5.4c). Words only: tone needs a person's ears.
Writes work/VOICE_RESPEAK.json. The next voice stage picks the new take up from the parts cache.
"""
import argparse, json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
_M = None


def listen(wav):
    """(text heard, {word: confidence}) for one wav."""
    global _M
    import numpy as np, soundfile as sf
    from faster_whisper import WhisperModel
    if _M is None:
        _M = WhisperModel("small.en", device="cpu", compute_type="int8")
    with tempfile.TemporaryDirectory() as td:
        w = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-ar", "16000", str(w)], check=True)
        a, _ = sf.read(str(w))
    segs, _ = _M.transcribe(a.astype(np.float32), beam_size=5, word_timestamps=True)
    text, conf = "", {}
    for s in segs:
        text += s.text
        for wd in (s.words or []):
            k = re.sub(r"[^a-z0-9']", "", wd.word.lower())
            conf[k] = min(conf.get(k, 1.0), float(wd.probability))
    return text.strip(), conf


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project"); ap.add_argument("--voice", default="cb:owner"); ap.add_argument("--takes", type=int, default=6)
    ap.add_argument("--line", action="append", default=[]); ap.add_argument("--word", action="append", default=[])
    a = ap.parse_args()
    import tts, voice_check as vc
    P = Path(a.project); P = P if P.is_absolute() else ROOT / P
    entries = json.loads((ROOT / "config/pronunciation.json").read_text()).get("entries", []) if (ROOT / "config/pronunciation.json").exists() else []
    jobs = list(zip(a.line, a.word + [""] * len(a.line)))
    rows = []
    for d in P.glob("work/**/voice_parts"):
        for jp in sorted(d.glob("p_*.json")):
            meta = json.loads(jp.read_text())
            if meta.get("voice") != a.voice:
                continue
            text = meta["text"]
            for line, word in jobs:
                if line.lower() not in text.lower():
                    continue
                if not jp.exists():   # this sentence was already replaced for an earlier --line
                    break
                key = re.sub(r"[^a-z0-9']", "", word.lower())

                def rate(wav):
                    h, conf = listen(wav)
                    return (round(vc.score(text, h, entries), 3), round(conf.get(key, 0.0), 3) if key else 1.0), h
                cur, cur_h = rate(jp.with_suffix(".wav"))
                raw, fin = tts.part_keys(text, a.voice, meta.get("exaggeration"), meta.get("cfg_weight"), meta.get("pace", 1.0), True)
                row = {"text": text, "word": word, "before": cur, "before_heard": cur_h}
                if f"p_{fin}" != jp.stem:
                    row["result"] = "key does not match; left alone"; rows.append(row); continue
                best = (cur, None, cur_h)
                with tempfile.TemporaryDirectory() as td:
                    for k in range(a.takes):
                        out = str(Path(td) / f"t{k}.wav"); item = {"text": tts.engine_text(text, a.voice), "out": out, "seed": 5101 + 101 * k}
                        for q in ("exaggeration", "cfg_weight"):
                            if meta.get(q) is not None:
                                item[q] = meta[q]
                        cfgp = Path(td) / "in.json"
                        cfgp.write_text(json.dumps({"sentences": [item], "voice_ref": str(ROOT / "assets/voices" / (a.voice.split(":", 1)[1] + ".wav"))}))
                        r = subprocess.run([str(tts.CB_PY), str(ROOT / "tools/tts_chatterbox.py"), str(cfgp), str(Path(td) / "o.wav")], capture_output=True, text=True)
                        if r.returncode or not Path(out).exists():
                            continue
                        sc, h = rate(out)
                        part = tts.trim_silence(tts._read_part(out))
                        if sc > best[0] and not tts.check_part(part, text):
                            best = (sc, part, h)
                        print(f"  take {k}: {sc} {h[:90]!r}", flush=True)
                if best[1] is not None:
                    tts._save_atomic(d / f"raw_{raw}.wav", best[1]); jp.unlink(); jp.with_suffix(".wav").unlink()
                    row.update(result="respoken", after=best[0], after_heard=best[2])
                    # the finished narration is cached by its text; drop it, or the next voice stage reuses the old take
                    # ... and the reels' cached narration too: reels speak through the same parts cache (work/shorts/s<N>/)
                    reels = [x for sd in (P / "work/shorts").glob("s*") for pat in ("voice_*.wav", "voice_*.json", "timeline_*.json") for x in sd.glob(pat)]
                    for old in list(d.parent.glob("voice_*.wav")) + list(d.parent.glob("voice_*.json")) + list(d.parent.glob("timeline_*.json")) + reels:
                        old.unlink()
                else:
                    row["result"] = "the take in use was already the clearest"
                rows.append(row)
                print(f"{row['result']}: {text[:70]!r} {cur} -> {best[0]}", flush=True)
    (P / "work/VOICE_RESPEAK.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    missed = [l for l, _ in jobs if not any(l.lower() in r["text"].lower() for r in rows)]
    if missed:
        print("NO SENTENCE FOUND FOR:", missed)
    return 1 if missed else 0


if __name__ == "__main__":
    sys.exit(main())
