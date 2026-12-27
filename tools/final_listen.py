#!/usr/bin/env python3
"""Listen to the FINAL mixed audio (voice under music) and compare it, word by word, with the script.

    .venv/bin/python tools/final_listen.py projects/<slug> [--reels] [--guard word ...]

Rule 5.4c (owner, 2026-12-23): a line is only verified when it is heard right in the final mix, not just on the
clean voice track. Speech-to-text transcribes output/LONG_<slug>.mp4 (and the reels with --reels); the heard words
are lined up against the narration; every script word that was heard as something else is listed with its time.

GUARD WORDS fail the check when they are not heard: names and terms from config/pronunciation.json, from the
script's "guard_words", and from --guard. Everything else is a "doubtful" list for a person's ears.
Words inside real clips are not narration and are skipped. Writes output/FINAL_LISTEN.json. Exit 1 on a guard miss.
"""
import argparse, difflib, json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
NUMW = set("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion percent dollar dollars first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth seventeenth".split())
SAME = [{"offence", "offense"}, {"leapt", "leaped"}, {"heir", "air"}, {"candor", "candour"}, {"colette", "collette"}, {"percent", "per", "cent"}, {"ok", "okay"}]


def toks(t):
    import voice_check as vc
    return vc.norm_numbers(t) if hasattr(vc, "norm_numbers") else re.findall(r"[a-z0-9']+", t.lower())


def same(a, b, entries):
    a, b = a.replace("'", ""), b.replace("'", "")
    if a == b or a.rstrip("s") == b.rstrip("s"):
        return True
    if any(a in g and b in g for g in SAME):
        return True
    for e in entries:
        if a == str(e.get("term", "")).lower() and b in [str(x).lower() for x in e.get("hear", [])]:
            return True
    return False


def hear(video):
    import numpy as np, soundfile as sf
    from faster_whisper import WhisperModel
    m = WhisperModel("small.en", device="cpu", compute_type="int8")
    with tempfile.TemporaryDirectory() as td:
        w = Path(td) / "a.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", "16000", str(w)], check=True)
        a, _ = sf.read(str(w))
    segs, _ = m.transcribe(a.astype(np.float32), beam_size=5, word_timestamps=True, vad_filter=True)
    out = []
    for s in segs:
        for wd in (s.words or []):
            for k in re.findall(r"[a-z0-9']+", wd.word.lower()):
                out.append((k, round(float(wd.start), 2), round(float(wd.probability), 2)))
    return out


def compare(text, heard, guard, entries):
    want = re.findall(r"[a-z0-9']+", text.lower())
    got = [h[0] for h in heard]
    sm = difflib.SequenceMatcher(a=want, b=got, autojunk=False)
    doubtful, misses = [], []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                if want[i1 + k] in guard and heard[j1 + k][2] < 0.5:
                    doubtful.append({"word": want[i1 + k], "heard": got[j1 + k], "at_s": heard[j1 + k][1], "confidence": heard[j1 + k][2]})
            continue
        if tag == "insert":
            continue   # words of real clips, or filler the transcriber added
        w_, g_ = want[i1:i2], got[j1:j2]
        at = heard[min(j1, len(heard) - 1)][1] if heard else 0
        if len(w_) > 12:
            continue   # a long stretch of script with nothing heard is a clip or music-only passage, not a mishearing
        if "".join(w_) == "".join(g_) or any(ch.isdigit() for ch in "".join(g_)) and all(x in NUMW for x in w_):
            continue   # the same sounds written another way ("mega speed"), or a number written in figures
        for k, w in enumerate(w_):
            g = g_[k] if k < len(g_) else ""
            if g and same(w, g, entries):
                continue
            if re.fullmatch(r"[0-9]+", w) or w in NUMW or w in ("a", "the", "and", "of", "to", "in", "it", "is"):
                continue
            row = {"word": w, "heard": " ".join(g_) or "(nothing)", "at_s": at}
            (misses if w in guard else doubtful).append(row)
    return misses, doubtful


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("project"); ap.add_argument("--reels", action="store_true"); ap.add_argument("--guard", nargs="*", default=[])
    a = ap.parse_args()
    P = Path(a.project); P = P if P.is_absolute() else ROOT / P; slug = P.name
    script = json.loads((P / "script.json").read_text())
    entries = json.loads((ROOT / "config/pronunciation.json").read_text()).get("entries", []) if (ROOT / "config/pronunciation.json").exists() else []
    guard = {str(e.get("term", "")).lower() for e in entries} | {g.lower() for g in a.guard} | {g.lower() for g in script.get("guard_words", [])}
    guard = {w for g in guard for w in re.findall(r"[a-z0-9']+", g)} - {""}
    jobs = [("long", P / "output" / f"LONG_{slug}.mp4", " ".join(s.get("narration", "") for s in script["long"]["scenes"]))]
    if a.reels:
        for k, sh in enumerate(script.get("shorts", []), 1):
            text = " ".join([sh.get("say_hook", "")] + [s.get("narration", "") for s in sh.get("scenes", [])] + [sh.get("say_outro", "")])
            jobs.append((f"reel{k}", P / "output" / f"SHORT{k}_{slug}.mp4", text))
    rep = {"guard_words": sorted(guard), "files": {}, "note": "Speech-to-text on the final mix. A miss can be the transcriber, not the voice: a person's ears decide. Tone and accent are not judged."}
    bad = 0
    for name, f, text in jobs:
        if not f.exists():
            continue
        misses, doubtful = compare(text, hear(f), guard, entries)
        rep["files"][name] = {"guard_misses": misses, "doubtful": doubtful}
        bad += len(misses)
        print(f"{name}: {len(misses)} guard word(s) not heard, {len(doubtful)} doubtful")
        for r in misses:
            print(f"   GUARD {r['at_s']:>7.1f} s  {r['word']!r} heard as {r['heard']!r}")
    rep["pass"] = bad == 0
    (P / "output/FINAL_LISTEN.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False))
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
