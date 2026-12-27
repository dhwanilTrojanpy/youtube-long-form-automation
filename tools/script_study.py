#!/usr/bin/env python3
"""Script study: reads the transcripts of the best-performing videos in a niche (from channel_intel and the KPI
database) and measures HOW they are written, then writes a script blueprint the writer follows.

  .venv/bin/python tools/script_study.py <niche> [--n 20]

Measures per video: words per minute, average sentence length, questions per minute, direct address ("you") per
minute, re-hooks per minute ("but", "here's the thing", "what happened next"...), open loops ("later", "we'll get
to"), numbers per minute, how fast the hook gets to the point (words before the first question / stakes), and the
reading level. Compares the top third (by views per subscriber) with the rest, so we learn what separates winners.
Transcripts are saved in research/transcripts/ ONLY so the uniqueness gate can make sure we never copy them.
We learn structure and pacing, never wording.
"""
import argparse, json, re, sqlite3, statistics as st, sys, time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import research  # noqa: E402

TR = ROOT / "research" / "transcripts"
OUT = ROOT / "research" / "scripts"
REHOOK = re.compile(r"\b(but here'?s|here'?s the thing|but that'?s not|what happened next|and then|but then|the problem was|"
                    r"turns out|it gets worse|but wait|that'?s when|the twist|nobody expected|but why)\b", re.I)
OPENLOOP = re.compile(r"\b(later in this video|we'?ll get to|more on that|stick around|by the end of this|in a minute|coming up)\b", re.I)


def transcript(vid):
    p = TR / f"{vid}.json"
    if p.exists():
        return json.loads(p.read_text())
    d = research.details(vid)
    if not d:
        return None
    caps = (d.get("subtitles") or {}).get("en") or (d.get("automatic_captions") or {}).get("en") or []
    url = next((c["url"] for c in caps if c.get("ext") == "json3"), None)
    if not url:
        return None
    j = None
    for wait in (0, 30, 90):  # YouTube rate-limits caption downloads (HTTP 429): wait politely, never work around it
        time.sleep(wait)
        try:
            r = requests.get(url, timeout=30)
            if r.status_code == 429:
                print("[script] captions rate-limited, waiting", flush=True); continue
            j = r.json(); break
        except Exception:
            continue
    if j is None:
        return None
    segs = []
    for ev in j.get("events", []):
        t = "".join(s.get("utf8", "") for s in ev.get("segs") or []).replace("\n", " ").strip()
        if t:
            segs.append([ev.get("tStartMs", 0) / 1000, t])
    rec = {"id": vid, "title": d.get("title"), "channel": d.get("channel"), "views": d.get("view_count"),
           "subs": d.get("channel_follower_count"), "duration": d.get("duration"), "segments": segs}
    TR.mkdir(parents=True, exist_ok=True); p.write_text(json.dumps(rec))
    return rec


def measure(rec):
    text = re.sub(r"\s+", " ", " ".join(s[1] for s in rec["segments"])).strip()
    mins = max(1, (rec.get("duration") or 60) / 60)
    words = text.split()
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text) if len(s.split()) > 2]
    first30 = " ".join(s[1] for s in rec["segments"] if s[0] < 30)
    syll = sum(max(1, len(re.findall(r"[aeiouy]+", w.lower()))) for w in words) / max(1, len(words))
    asl = len(words) / max(1, len(sents)) if sents else 18
    grade = 0.39 * asl + 11.8 * syll - 15.59  # Flesch-Kincaid grade (auto captions have little punctuation; rough)
    return {"id": rec["id"], "title": rec["title"], "views": rec["views"], "subs": rec["subs"], "minutes": round(mins, 1),
            "wpm": round(len(words) / mins), "sentence_len": round(asl, 1), "grade": round(grade, 1),
            "questions_pm": round(text.count("?") / mins, 2), "you_pm": round(len(re.findall(r"\byou(r)?\b", text, re.I)) / mins, 2),
            "rehooks_pm": round(len(REHOOK.findall(text)) / mins, 2), "openloops": len(OPENLOOP.findall(text)),
            "numbers_pm": round(len(re.findall(r"\b\d[\d,.]*\b", text)) / mins, 2),
            "hook_words_30s": len(first30.split()), "hook_has_question": "?" in first30,
            "hook_has_number": bool(re.search(r"\d", first30)), "hook_has_you": bool(re.search(r"\byou\b", first30, re.I))}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("niche"); ap.add_argument("--n", type=int, default=20)
    a = ap.parse_args()
    c = sqlite3.connect(ROOT / "data/kpis.db")
    ids = []
    try:
        for (tv,) in c.execute("select top_videos from channel_snapshots s join channels ch using(channel_id) where ch.niche=?", (a.niche,)):
            ids += [v["id"] for v in json.loads(tv)]
    except sqlite3.OperationalError:
        pass
    ids += [r[0] for r in c.execute("select id from videos where niche=? and format='long' and kind='comp' order by views desc limit ?", (a.niche, a.n))]
    ids = list(dict.fromkeys(ids))[: a.n * 2]
    M = []
    for vid in ids:
        rec = transcript(vid)
        if rec and rec["segments"] and (rec.get("duration") or 0) >= 180:
            M.append(measure(rec))
            print(f"[script] {rec['title'][:60]}", flush=True)
        if len(M) >= a.n:
            break
        time.sleep(1)
    if not M:
        print("no transcripts found"); return
    for m in M:
        m["outlier"] = (m["views"] or 0) / max(1000, m["subs"] or 1000)
    M.sort(key=lambda m: -m["outlier"])
    top, rest = M[: max(1, len(M) // 3)], M[max(1, len(M) // 3):] or M
    keys = ["wpm", "sentence_len", "grade", "questions_pm", "you_pm", "rehooks_pm", "numbers_pm", "hook_words_30s", "minutes", "openloops"]
    med = lambda xs, k: round(st.median([x[k] for x in xs]), 2)
    share = lambda xs, k: round(sum(bool(x[k]) for x in xs) / len(xs), 2)
    bp = {"niche": a.niche, "videos_studied": len(M), "winners": {k: med(top, k) for k in keys}, "others": {k: med(rest, k) for k in keys},
          "winner_hooks": {k: share(top, k) for k in ("hook_has_question", "hook_has_number", "hook_has_you")},
          "other_hooks": {k: share(rest, k) for k in ("hook_has_question", "hook_has_number", "hook_has_you")},
          "studied": [{k: m[k] for k in ("id", "title", "views", "outlier")} for m in M]}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"blueprint_{a.niche}.json").write_text(json.dumps(bp, indent=1))
    w, o = bp["winners"], bp["others"]
    md = [f"# Script blueprint: {a.niche}", f"From {len(M)} top videos (winners = top third by views per subscriber).", "",
          "| Measure | Winners | Others | Rule for our scripts |", "|---|---|---|---|",
          f"| Words per minute | {w['wpm']} | {o['wpm']} | narrate at about {int(w['wpm'])} wpm |",
          f"| Sentence length (words) | {w['sentence_len']} | {o['sentence_len']} | keep sentences short; vary length |",
          f"| Questions per minute | {w['questions_pm']} | {o['questions_pm']} | ask the viewer a question about every {round(1 / max(0.1, w['questions_pm']), 1)} min |",
          f"| 'You' per minute | {w['you_pm']} | {o['you_pm']} | talk to the viewer directly |",
          f"| Re-hooks per minute | {w['rehooks_pm']} | {o['rehooks_pm']} | a turn ('but here's the thing') every {round(1 / max(0.1, w['rehooks_pm']), 1)} min |",
          f"| Numbers per minute | {w['numbers_pm']} | {o['numbers_pm']} | concrete numbers, dates, sizes |",
          f"| Words in first 30 s | {w['hook_words_30s']} | {o['hook_words_30s']} | fast, dense hook |",
          f"| Length (min) | {w['minutes']} | {o['minutes']} | target length |",
          f"| Open loops per video | {w['openloops']} | {o['openloops']} | promise something for later |", "",
          f"Hooks of winners: question {bp['winner_hooks']['hook_has_question']:.0%}, number {bp['winner_hooks']['hook_has_number']:.0%}, 'you' {bp['winner_hooks']['hook_has_you']:.0%} "
          f"(others: {bp['other_hooks']['hook_has_question']:.0%} / {bp['other_hooks']['hook_has_number']:.0%} / {bp['other_hooks']['hook_has_you']:.0%}).",
          "", "We copy structure and pacing only. Wording, facts framing and angle must be our own (uniqueness gate checks this).",
          "", "## Videos studied (best first)"] + [f"- {m['title']} (views/subs {m['outlier']:.1f})" for m in M]
    (OUT / f"blueprint_{a.niche}.md").write_text("\n".join(md))
    print("\n".join(md[:16]))


if __name__ == "__main__":
    main()
