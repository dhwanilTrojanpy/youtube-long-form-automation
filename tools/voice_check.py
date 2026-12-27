#!/usr/bin/env python3
"""Pronunciation check for a narrated video (docs/rules/05_VOICE.md). Nothing here uploads anything.

  .venv/bin/python tools/voice_check.py projects/<slug> [--voice cb:owner] [--fix] [--floor 0.82]

Every spoken sentence in work/long/voice_parts/ (and work/shorts*/voice_parts/ when present) made with that voice is
written down again by speech-to-text (faster-whisper small.en, no prompt, so it cannot be led) and compared with the
script sentence. Numbers, number words and ordinals (11, eleven, 11th, eleventh, "December first", "December 1st") are
normalised on both sides before scoring, so the way a number is written never causes a flag.
A sentence under the floor is listed. With --fix each listed sentence is spoken again up to 4 more times (other
seeds; names respelled from config/pronunciation.json on the later tries) and the best take replaces the part; the
next build then uses it. Report: projects/<slug>/work/VOICE_CHECK.json. It measures words, not tone: a person still
has to listen.
"""
import argparse, difflib, json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
_ORD = {"first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5, "sixth": 6, "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10, "eleventh": 11, "twelfth": 12,
        "thirteenth": 13, "fourteenth": 14, "fifteenth": 15, "sixteenth": 16, "seventeenth": 17, "eighteenth": 18, "nineteenth": 19, "twentieth": 20, "thirtieth": 30,
        "fortieth": 40, "fiftieth": 50, "sixtieth": 60, "seventieth": 70, "eightieth": 80, "ninetieth": 90, "hundredth": 100, "thousandth": 1000, "millionth": 10 ** 6, "billionth": 10 ** 9}
_CARD = {w: i for i, w in enumerate(_ONES)} | {w: 20 + 10 * i for i, w in enumerate(_TENS)}
_MULT = {"hundred": 100, "thousand": 1000, "million": 10 ** 6, "billion": 10 ** 9, "trillion": 10 ** 12}
# words that only carry a number or its unit: left out of the lenient score (the script spells numbers, the listener writes digits)
NUMW = set(_CARD) | set(_ORD) | set(_MULT) | set("percent dollar dollars point and a oh".split())
_M = {}
_TOK = re.compile(r"\d[\d,]*(?:\.\d+)?(?:st|nd|rd|th)?|[a-z']+")


def _tokens(t, entries=()):
    t = t.lower().replace("%", " percent ").replace("$", " ").replace("\u2019", "'")
    t = re.sub(r"(?<=[a-z])-(?=[a-z])", " ", t)          # twenty-third -> twenty third
    for e in entries:  # accepted spellings of a name count as the name
        for h in e.get("hear", []):
            t = re.sub(r"\b" + re.escape(h.lower()) + r"\b", e["term"].lower(), t)
    return [x.replace("'", "") for x in _TOK.findall(t) if x.replace("'", "")]


def _is_num(x):
    return x[0].isdigit()


def norm(t, entries=()):
    """Lenient form: every number is left out, however it is written (11, 11th, eleven, eleventh, December first, 1st)."""
    return [x for x in _tokens(t, entries) if not _is_num(x) and x not in NUMW]


def numbers_to_digits(words):
    """Number words and ordinals as digits, so "December first", "December 1st" and "December 1" are one thing, and so are
    "twenty twenty-six" and "2026", "one hundred eighty-nine million" and "189 million". Returns the token list with each
    number as "#<value>"."""
    out, i, n = [], 0, len(words)

    def flush(groups, frac):
        if not groups and frac is None:
            return
        # "twenty twenty six" / "nineteen ninety three": two two-digit groups read as a year
        g = list(groups)
        k = 0
        while k + 1 < len(g):
            if 10 <= g[k] <= 99 and 0 <= g[k + 1] <= 99 and isinstance(g[k], int) and isinstance(g[k + 1], int):
                g[k:k + 2] = [g[k] * 100 + g[k + 1]]
            else:
                k += 1
        for j, v in enumerate(g):
            if frac is not None and j == len(g) - 1:
                v = float(f"{int(v)}.{frac}")
            out.append("#" + (str(int(v)) if float(v).is_integer() else str(v)))

    groups, cur, total, frac, open_ = [], None, 0, None, False

    def close():
        nonlocal cur, total, open_
        if open_:
            groups.append(total + (cur or 0))
        cur, total, open_ = None, 0, False

    while i < n:
        w = words[i]
        if _is_num(w):
            close()
            v = float(re.sub(r"(st|nd|rd|th)$", "", w).replace(",", ""))
            # "189 million": a digit followed by a multiplier word
            if i + 1 < n and words[i + 1] in _MULT and words[i + 1] != "hundred":
                v *= _MULT[words[i + 1]]; i += 1
            groups.append(int(v) if v.is_integer() else v)
        elif w in _CARD or w in _ORD:
            v = _CARD.get(w, _ORD.get(w))
            if w in _ORD and v >= 100 and open_:
                cur = (cur or 1) * v
            elif open_ and cur is not None and ((cur >= 20 and cur % 10 == 0 and cur < 100 and v < 10) or (cur % 100 == 0 and cur >= 100 and v < 100) or (cur >= 100 and cur % 100 >= 20 and cur % 10 == 0 and v < 10)):
                cur += v                                   # twenty + six, one hundred + eighty, one hundred eighty + nine
            else:
                close(); cur, open_ = v, True
            if w in _ORD:
                close()
        elif w in _MULT and open_:
            if w == "hundred":
                cur = (cur or 1) * 100
            else:
                total += (cur or 1) * _MULT[w]; cur = None
        elif w == "point" and (open_ or groups) and i + 1 < n and (words[i + 1] in _CARD and _CARD[words[i + 1]] < 10):
            close(); ds = ""
            while i + 1 < n and words[i + 1] in _CARD and _CARD[words[i + 1]] < 10:
                ds += str(_CARD[words[i + 1]]); i += 1
            frac = ds
            # a multiplier after the decimals ("point nine billion")
            if i + 1 < n and words[i + 1] in _MULT and words[i + 1] != "hundred" and groups:
                groups[-1] = float(f"{int(groups[-1])}.{ds}") * _MULT[words[i + 1]]; frac = None; i += 1
            flush(groups, frac); groups, frac = [], None
        elif w in ("and", "oh") and open_ and i + 1 < n and (words[i + 1] in _CARD or words[i + 1] in _ORD):
            if w == "oh":
                close(); groups.append(0)
        else:
            close(); flush(groups, frac); groups, frac = [], None
            if w not in ("percent", "dollar", "dollars"):
                out.append(w)
        i += 1
    close(); flush(groups, frac)
    return out


def norm_numbers(t, entries=()):
    """Strict form: numbers are kept, written one way on both sides."""
    return numbers_to_digits(_tokens(t, entries))


def hear(wav):
    import soundfile as sf, numpy as np
    from scipy.signal import resample_poly
    if "m" not in _M:
        from faster_whisper import WhisperModel
        _M["m"] = WhisperModel("small.en", device="cpu", compute_type="int8")
    a, sr = sf.read(str(wav)); a = a if a.ndim == 1 else a.mean(axis=1)
    if sr != 16000:
        a = resample_poly(a, 16000, sr)
    segs, _ = _M["m"].transcribe(a.astype(np.float32), beam_size=3)
    return " ".join(s.text.strip() for s in segs)


def score(text, heard, entries):
    """The better of two comparisons, so a number can never cause a false flag: with every number left out (the old way,
    now also blind to ordinals such as "1st" and "eleventh"), and with numbers and ordinals written as digits on both sides."""
    a, b = norm(text, entries), norm(heard, entries)
    if not a:
        return 1.0
    lenient = difflib.SequenceMatcher(None, a, b).ratio()
    a2, b2 = norm_numbers(text, entries), norm_numbers(heard, entries)
    strict = difflib.SequenceMatcher(None, a2, b2).ratio() if a2 else 0.0
    return max(lenient, strict)


def respell(text, entries):
    for e in sorted(entries, key=lambda e: -len(e["term"])):
        text = re.sub(r"\b" + re.escape(e["term"]) + r"\b", e["say"], text, flags=0 if e.get("case") else re.I)
    return text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project"); ap.add_argument("--voice", default="cb:owner"); ap.add_argument("--fix", action="store_true"); ap.add_argument("--floor", type=float, default=0.82)
    ap.add_argument("--only", help="json list of sentences to limit the check to (default: sentences of the current script.json)")
    a = ap.parse_args()
    import tts
    P = Path(a.project); P = P if P.is_absolute() else ROOT / P
    entries = json.loads((ROOT / "config/pronunciation.json").read_text()).get("entries", []) if (ROOT / "config/pronunciation.json").exists() else []
    dirs = [d for d in P.glob("work/*/voice_parts") if d.is_dir()]
    rows, fixed = [], 0
    for d in dirs:
        for jp in sorted(d.glob("p_*.json")):
            meta = json.loads(jp.read_text())
            if meta.get("voice") != a.voice or not jp.with_suffix(".wav").exists():
                continue
            text = meta["text"]
            h = hear(jp.with_suffix(".wav")); sc = score(text, h, entries)
            row = {"dir": str(d.relative_to(P)), "part": jp.stem, "text": text, "heard": h, "score": round(sc, 3)}
            if sc < a.floor and a.fix:
                raw, fin = tts.part_keys(text, a.voice, meta.get("exaggeration"), meta.get("cfg_weight"), meta.get("pace", 1.0), True)
                if f"p_{fin}" != jp.stem:
                    row["fix"] = "key does not match; left alone"
                else:
                    best = (sc, None, h)
                    with tempfile.TemporaryDirectory() as td:
                        for k, seed in enumerate((1301, 1402, 1503, 1604)):
                            say = text if k < 2 else respell(text, entries)
                            out = str(Path(td) / f"t{k}.wav")
                            item = {"text": say, "out": out, "seed": seed}
                            for q in ("exaggeration", "cfg_weight"):
                                if meta.get(q) is not None:
                                    item[q] = meta[q]
                            cfgp = Path(td) / "in.json"
                            cfgp.write_text(json.dumps({"sentences": [item], "voice_ref": str(ROOT / "assets/voices" / (a.voice.split(":", 1)[1] + ".wav"))}))
                            r = subprocess.run([str(tts.CB_PY), str(ROOT / "tools/tts_chatterbox.py"), str(cfgp), str(Path(td) / "o.wav")], capture_output=True, text=True)
                            if r.returncode or not Path(out).exists():
                                continue
                            h2 = hear(out); s2 = score(text, h2, entries)
                            if s2 > best[0] + 0.02:
                                best = (s2, tts.trim_silence(tts._read_part(out)), h2)
                            if s2 >= 0.97:
                                break
                        if best[1] is not None and not tts.check_part(best[1], text):
                            tts._save_atomic(d / f"raw_{raw}.wav", best[1])
                            jp.unlink(); jp.with_suffix(".wav").unlink()
                            row.update(fix="respoken", new_score=round(best[0], 3), new_heard=best[2]); fixed += 1
                        else:
                            row["fix"] = "no better take"
            rows.append(row)
            if sc < a.floor:
                print(f"{sc:.2f}  {text[:70]!r}\n      heard: {h[:90]!r}" + (f"\n      -> {row.get('fix')} {row.get('new_score', '')}" if a.fix else ""), flush=True)
    low = [r for r in rows if r["score"] < a.floor]
    still = [r for r in low if r.get("fix") != "respoken" or r.get("new_score", 0) < a.floor]
    rep = {"voice": a.voice, "sentences": len(rows), "mean_score": round(sum(r["score"] for r in rows) / max(1, len(rows)), 3), "under_floor": len(low), "respoken": fixed, "still_under_floor": len(still),
           "floor": a.floor, "note": "Words only, by speech-to-text. Tone, accent and naturalness need a person's ears.", "low": low}
    (P / "work/VOICE_CHECK.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False))
    print(json.dumps({k: v for k, v in rep.items() if k != "low"}))


if __name__ == "__main__":
    main()
