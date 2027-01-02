#!/usr/bin/env python3
"""Puts sentences already read in the channel owner's own voice copy into a project's narration parts.

    .venv/bin/python tools/owner_voice_parts.py projects/<slug> TAKES_DIR [--check]

TAKES_DIR holds one checked take per sentence: s_<first 12 of md5(sentence)>.wav and .json (made by the private reader
that follows the owner's approved recipe). Each take is set to one level, a rushed or dragged sentence is brought to the
edge of an even range (pitch kept), and it is saved as the raw part the long-video narration expects. Prints what is
missing or was heard wrong. The voice id and the owner's written permission come from config/owner_voice.local.json,
which is never in git; without it this tool does nothing. Nothing is uploaded."""
import hashlib, json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
ROOT = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(ROOT / "tools"))
import tts, longform

LEVEL, FAST, SLOW = 0.09, 195.0, 135.0


def even(a, sr, words):
    wpm = words / (len(a) / sr) * 60
    # atempo above 1 is FASTER: a rushed sentence needs a factor under 1, a dragged one a factor over 1
    t = max(0.8, FAST / wpm) if wpm > FAST else min(1.15, SLOW / wpm) if wpm < SLOW else 1.0
    if abs(t - 1) > 0.015:
        with tempfile.TemporaryDirectory() as td:
            sf.write(f"{td}/i.wav", a, sr); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{td}/i.wav", "-af", f"atempo={t:.3f}", f"{td}/o.wav"], check=True)
            a, sr = sf.read(f"{td}/o.wav", dtype="float32")
    act = a[np.abs(a) > 0.02]; rms = float(np.sqrt(np.mean(act ** 2))) if len(act) else 1e-3
    a = a * (LEVEL / rms)
    return (a * min(1.0, 0.89 / float(np.abs(a).max() + 1e-9))).astype(np.float32), sr, round(words / (len(a) / sr) * 60), round(t, 3), round(20 * np.log10(rms), 1)


def main():
    own = tts.owner_voice()
    if not own:
        sys.exit("No owner voice on this machine (config/owner_voice.local.json with the voice id and the owner's written permission).")
    P = Path(sys.argv[1]); T = Path(sys.argv[2]); check = "--check" in sys.argv
    script = json.loads((P / "script.json").read_text()); prep = longform.prepare_scenes(json.loads(json.dumps(script["long"]["scenes"])))
    plan = [[tts.split_sentences(p) for p in (sc.get("narration") or "").split("\n") if p.strip()] for sc in prep]
    flat = [(si, s) for si, paras in enumerate(plan) for para in paras for s in para]
    parts = P / "work/long/voice_parts"; parts.mkdir(parents=True, exist_ok=True)
    missing, wrong, rows, done = [], [], [], 0
    for si, s in flat:
        hk = hashlib.md5(s.encode()).hexdigest()[:12]; w, j = T / f"s_{hk}.wav", T / f"s_{hk}.json"
        if not (w.exists() and j.exists()):
            missing.append((si + 1, s)); continue
        m = json.loads(j.read_text())
        if m.get("ok", 0) < 0.999 or not m.get("sane", True):
            wrong.append((si + 1, s, m.get("heard")))
        raw, _ = tts.part_keys(s, own["voice"], prep[si].get("exaggeration"), prep[si].get("cfg_weight"), 1.0, True)
        a = tts._read_part(w); a, sr, wpm, t, db = even(a, tts.SR, len(s.replace("-", " ").split()))
        rows.append({"scene": si + 1, "text": s, "wpm": wpm, "tempo": t, "level_db": db, "seed": m.get("seed"), "tries": m.get("tries"), "lowest": m.get("lowest")})
        if not check:
            why = tts.check_part(a, s)
            if why:
                wrong.append((si + 1, s, why)); continue
            rp = parts / f"raw_{raw}.wav"
            if rp.exists() and not np.array_equal(tts._read_part(rp), a):   # the sound changed: its finished part and word times are out of date
                fin = tts.part_keys(s, own["voice"], prep[si].get("exaggeration"), prep[si].get("cfg_weight"), float(own.get("pace", 1.0)), True)[1]
                for e in ("wav", "json"):
                    (parts / f"p_{fin}.{e}").unlink(missing_ok=True)
            tts._save_atomic(rp, a); done += 1
    rep = {"sentences": len(flat), "placed": done, "missing": [{"scene": a, "text": b} for a, b in missing], "check_by_hand": [{"scene": a, "text": b, "heard": c} for a, b, c in wrong], "rows": rows}
    (P / "work/long/OWNER_VOICE_PARTS.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False))
    print(json.dumps({k: (rep[k] if isinstance(rep[k], int) else len(rep[k])) for k in ("sentences", "placed", "missing", "check_by_hand")}))
    for a, b in missing[:8]: print("  missing, scene", a, ":", b[:90])
    for a, b, c in wrong[:12]: print("  check, scene", a, ":", b[:70], "| heard:", str(c)[:80])


if __name__ == "__main__":
    main()
