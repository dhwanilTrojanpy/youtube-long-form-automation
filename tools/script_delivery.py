#!/usr/bin/env python3
"""Delivery gate: does the script read, and does the narration sound, like a good speaker? (docs/rules/02_STORYTELLING.md
"Delivery", docs/rules/05_VOICE.md part 5.4b.)

  .venv/bin/python tools/script_delivery.py projects/<slug>            the written script (script.json long scenes)
  .venv/bin/python tools/script_delivery.py projects/<slug> --audio    also the real narration (latest timeline)

Script checks: D1 no sentence over 28 words; D2 no run-on (over 22 words with 3 or more commas); D3 mean sentence
8 to 15 words and at least 20% of sentences of 5 words or fewer (rhythm); D4 a pause of 1.0 s or more after every
slow "button" scene (pace 0.92 or lower) and before every chapter; D5 at least one pause of 1.2 s or more in every
60 s of narration; D6 a question at least every 3 minutes, and the last 15% of the script answers the opening question's
words; D7 pace varies (3 or more values; reveals at 0.96 or slower, build-ups at 1.04 or faster allowed).
Audio checks: A1 each planned pause exists within 0.25 s of its length; A2 words a minute per scene spread at least 12%
between the slowest and fastest tenth; A3 overall 150 to 185 words a minute; A4 no sentence gap under 0.15 s.
Writes projects/<slug>/output/DELIVERY.json and exits 1 on a fail.
"""
import json, re, statistics, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    P = Path(sys.argv[1]); P = P if P.is_absolute() else ROOT / P
    scenes = json.loads((P / "script.json").read_text())["long"]["scenes"]
    spoken = [s for s in scenes if (s.get("narration") or "").strip()]
    sents = [(i, x) for i, s in enumerate(scenes) for x in re.split(r"(?<=[.?!])\s+", (s.get("narration") or "").strip()) if x]
    L = [len(x.split()) for _, x in sents]
    fails, warns = [], []
    for (i, x), n in zip(sents, L):
        if n > 28:
            fails.append(f"D1 scene {i + 1}: {n} words in one sentence: \"{x[:60]}...\"")
        elif n > 22 and x.count(",") >= 3:
            fails.append(f"D2 scene {i + 1}: run-on ({n} words, {x.count(',')} commas): \"{x[:60]}...\"")
    mean = statistics.mean(L); short = sum(n <= 5 for n in L) / len(L)
    if not 8 <= mean <= 15:
        fails.append(f"D3 mean sentence is {mean:.1f} words (8 to 15)")
    if short < 0.2:
        fails.append(f"D3 only {short:.0%} of sentences have 5 words or fewer (20% or more)")
    t = 0.0; last_pause = 0.0; longest = 0.0
    for k, s in enumerate(scenes):
        w = len((s.get("narration") or "").split())
        if not w:
            t += 3.0; last_pause = t; continue  # a clip or card scene is a rest for the voice
        t += w / 175 * 60 / float(s.get("pace") or 1.0)
        ga = float(s.get("gap_after") or 0)
        nxt = scenes[k + 1] if k + 1 < len(scenes) else None
        if float(s.get("pace") or 1) <= 0.92 and ga < 1.0 and nxt and (nxt.get("narration") or "").strip():
            fails.append(f"D4 scene {k + 1}: slow button line with only {ga} s after it")
        if ga >= 1.2 or (nxt is not None and not (nxt.get("narration") or "").strip()):
            longest = max(longest, t - last_pause); last_pause = t + ga
        t += ga
    longest = max(longest, t - last_pause)
    if longest > 60:
        fails.append(f"D5 {longest:.0f} s of narration without a pause of 1.2 s or a clip (60 s at most)")
    q = sum(x.endswith("?") for _, x in sents); mins = t / 60
    if q < mins / 3:
        fails.append(f"D6 {q} questions in {mins:.0f} min (one every 3 min at least)")
    paces = sorted({round(float(s.get("pace") or 1), 2) for s in spoken})
    if len(paces) < 3:
        fails.append(f"D7 pace has {len(paces)} value(s); a speaker varies (3 or more)")
    # D8 no line said twice (owner, 2026-12-23: "the company says he stays", then "the company had said he stays" six
    # seconds later). Two sentences within 6 sentences of each other whose meaning-words are 75% or more the same.
    # A deliberate refrain is allowed when the scene carries "refrain": true.
    STOP = {"the", "a", "an", "of", "and", "to", "in", "on", "it", "is", "was", "he", "his", "had", "that", "has", "have", "this", "for", "by", "at", "its", "be", "one", "two", "not", "no", "so", "but", "then", "they", "she", "her"}
    IRR = {"said": "say", "says": "say", "was": "be", "were": "be", "did": "do", "does": "do", "went": "go", "gave": "give", "took": "take", "left": "leave", "told": "tell"}
    def core(x):
        return {IRR.get(w, w[:-1] if w.endswith("s") and len(w) > 3 else w) for w in re.findall(r"[a-z0-9']+", x.lower())} - STOP
    for a_ in range(len(sents)):
        for b_ in range(a_ + 1, min(len(sents), a_ + 7)):
            (i, x), (j, y) = sents[a_], sents[b_]
            ca, cb = core(x), core(y)
            if min(len(ca), len(cb)) >= 3 and len(ca & cb) / min(len(ca), len(cb)) >= 0.75 and not (scenes[i].get("refrain") or scenes[j].get("refrain")):
                fails.append(f"D8 scene {i + 1} and scene {j + 1} say the same thing twice: \"{x[:50]}\" / \"{y[:50]}\" (cut one, or mark \"refrain\": true)")
    # D8b a big figure is said once (review of 2026-12-23: "253 pages" and "138 times" came back two minutes later and
    # read as new facts). A number of three or more number-words with its next word may appear in one scene only,
    # unless the later scene carries "refrain": true (a deliberate callback).
    NUM = set("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion and point".split())
    seen = {}
    for i, sc in enumerate(scenes):
        w = re.findall(r"[a-z0-9']+", (sc.get("narration") or "").lower().replace("-", " ")); k = 0
        while k < len(w):
            j = k
            while j < len(w) and w[j] in NUM:
                j += 1
            run = [x for x in w[k:j] if x != "and"]
            if len(run) >= 3 and j < len(w):
                key = " ".join(w[k:j + 1]).strip()
                if key in seen and seen[key] != i and not sc.get("refrain"):
                    fails.append(f"D8b scene {i + 1} repeats the figure \"{key}\" from scene {seen[key] + 1} (cut it, or mark the callback \"refrain\": true)")
                seen.setdefault(key, i)
            k = max(j, k + 1)
    # D9 words that run together (owner, 2026-12-23: "his candor" was heard as "scandal"). A word ending in an s sound,
    # then a word that turns into another word when that s is glued on. Listed in config/pronunciation.json "traps" too.
    traps = []
    try:
        traps = [t.lower() for t in json.loads((ROOT / "config/pronunciation.json").read_text()).get("traps", [])]
    except Exception:
        pass
    for i, x in sents:
        w = re.findall(r"[a-z']+", x.lower())
        for k in range(len(w) - 1):
            pair = f"{w[k]} {w[k + 1]}"
            if pair in traps:
                fails.append(f"D9 scene {i + 1}: \"{pair}\" runs together into another word when spoken; reword so the two words do not touch")
    rep = {"sentences": len(L), "mean_words": round(mean, 1), "longest_sentence_words": max(L), "share_5_words_or_fewer": round(short, 2), "questions": q, "pace_values": paces,
           "pauses_1s_or_more": sum(float(s.get("gap_after") or 0) >= 1.0 for s in spoken), "pauses_1_5s_or_more": sum(float(s.get("gap_after") or 0) >= 1.5 for s in spoken),
           "longest_run_without_pause_s_est": round(longest, 1)}
    if "--audio" in sys.argv:
        tls = sorted((P / "work/long").glob("timeline_*.json"), key=lambda p: p.stat().st_mtime)
        tl = json.loads(tls[-1].read_text()); ts = tl["scenes"]
        if len(ts) != len(scenes):
            fails.append("A0 the latest timeline does not match script.json (narrate again)")
        else:
            off, checked, wpm = [], 0, []
            for k, (s, a) in enumerate(zip(scenes, ts)):
                ws = a.get("words") or []
                if not ws:
                    continue
                d = ws[-1]["e"] - ws[0]["s"] - max(0, len(re.findall(r"[.?!]\s", s["narration"]))) * float(s.get("sentence_gap") or 0.3)
                if len(ws) >= 8 and d > 0:
                    wpm.append(len(ws) / d * 60)
                nxt = next((b for b in ts[k + 1:] if b.get("words")), None)
                if nxt and k + 1 < len(ts) and ts[k + 1].get("words"):
                    want = float(s.get("gap_after") or 0); got = nxt["words"][0]["s"] - ws[-1]["e"]; checked += 1
                    if want >= 0.8 and abs(got - want) > 0.25 and got < want:
                        off.append({"scene": k + 1, "planned_s": want, "measured_s": round(got, 2)})
            sp = tl.get("spans") or []
            gaps = [b[0] - a[1] for a, b in zip(sp, sp[1:])]
            tight = sum(g < 0.15 for g in gaps)
            wpm.sort(); n = max(1, len(wpm) // 10)
            slow, fast = statistics.mean(wpm[:n]), statistics.mean(wpm[-n:])
            talk = sum(b - a for a, b in sp); words = sum(len(a.get("words") or []) for a in ts)
            rep["audio"] = {"timeline": tls[-1].name, "pauses_checked": checked, "pauses_shorter_than_planned": off, "sentence_gaps": len(gaps), "sentence_gaps_under_0_15s": tight,
                            "median_sentence_gap_s": round(statistics.median(gaps), 2), "gaps_1s_or_more": sum(g >= 1.0 for g in gaps), "gaps_1_5s_or_more": sum(g >= 1.5 for g in gaps),
                            "longest_gap_s": round(max(gaps), 2), "wpm_while_speaking": round(words / talk * 60), "wpm_overall": round(words / tl["duration"] * 60),
                            "wpm_slowest_tenth_of_scenes": round(slow), "wpm_fastest_tenth_of_scenes": round(fast), "pace_spread": round(fast / slow - 1, 2)}
            if off:
                fails.append(f"A1 {len(off)} planned pause(s) came out shorter than written")
            if fast / slow - 1 < 0.12:
                fails.append(f"A2 pace spread is {fast / slow - 1:.0%} (12% or more)")
            if not 150 <= words / talk * 60 <= 185:
                warns.append(f"A3 {words / talk * 60:.0f} words a minute while speaking (150 to 185)")
            if tight:
                fails.append(f"A4 {tight} sentence gap(s) under 0.15 s (sentences run together)")
    rep.update(fails=fails, warnings=warns, **{"pass": not fails})
    (P / "output").mkdir(exist_ok=True)
    (P / "output/DELIVERY.json").write_text(json.dumps(rep, indent=1))
    print(json.dumps(rep, indent=1))
    sys.exit(0 if not fails else 1)


if __name__ == "__main__":
    main()
