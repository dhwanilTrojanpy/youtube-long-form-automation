#!/usr/bin/env python3
"""Audience swarm: thousands of simulated viewers, each a persona, decide whether to click, how long to watch,
whether to like, comment or share, and influence each other over several rounds (like YouTube's browse feed
widening a video's reach when early viewers react well).

Tier 1 (this file, free, runs offline in seconds): 5,000+ statistical personas. Each has a region, age band,
online hours, interests, patience, taste for hook styles, pace and voice. They react to measurable features of
a planned video (topic, title, thumbnail text, hook type, length, pace, visual variety, voice, posting time).
Social influence: when early viewers like or comment, later viewers in the same circles become more likely to
click and stay (opinion dynamics), and "the algorithm" shows the video to more lookalike personas.

Tier 2 (the /audience-swarm skill): ~12 representative personas drawn from the swarm's clusters become Claude
agents that read the script and thumbnail, argue in rounds and vote. Optional: OASIS / MiroFish (open-source
LLM swarms, need an LLM API key) can replace tier 2; see README.

Calibration: rates are scaled so the simulated like/comment rates match real benchmarks in
research/my_kpis.csv and the niche's measured rates, and are re-fitted as real results come in (kpi_engine.py).
These are estimates for ranking options (A vs B), not guarantees.

Usage:
  .venv/bin/python tools/swarm.py plan.json          plan: {"topic_tags": [...], "titles": [...], "hook": "mystery",
                                                     "minutes": 10, "wpm": 150, "visual_kinds": 5, "voice": "female",
                                                     "post_hours_utc": [14, 17, 21], "thumbnail_words": 3}
"""
import json, math, sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
REGIONS = {"US": (0.42, -5), "CA": (0.07, -5), "UK": (0.12, 0), "AU": (0.05, 10), "IN": (0.14, 5.5), "DE": (0.05, 1),
           "PH": (0.05, 8), "OTHER": (0.10, 2)}
TOPICS = ["history", "war", "money", "business", "science", "space", "mystery", "crime", "psychology", "geopolitics",
          "technology", "nature", "biography", "disaster", "culture", "politics"]
HOOKS = ["question", "shock_fact", "mystery", "story_cold_open", "numbers", "contrarian", "stakes"]
AGES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55+"]
AGE_W = [0.07, 0.2, 0.27, 0.2, 0.14, 0.12]
POWER = ["secret", "untold", "real", "truth", "why", "how", "never", "biggest", "worst", "collapse", "lost", "hidden",
         "dark", "strange", "insane", "nobody", "actually"]


CAL_PATH = ROOT / "data" / "swarm_calibration.json"
CAL = {"ctr": 1.0, "like": 1.0, "comment": 1.0, "avd": 1.0}
if CAL_PATH.exists():
    CAL.update(json.loads(CAL_PATH.read_text()))


def personas(n=50000, seed=7, region_mix=None):
    rng = np.random.default_rng(seed)
    regs = list(REGIONS); w = np.array([REGIONS[r][0] for r in regs]); w = w / w.sum()
    if region_mix:
        w = np.array([region_mix.get(r, 0.01) for r in regs], float); w /= w.sum()
    P = {"region": rng.choice(len(regs), n, p=w), "age": rng.choice(len(AGES), n, p=AGE_W)}
    P["tz"] = np.array([REGIONS[regs[i]][1] for i in P["region"]])
    # interests: sparse Dirichlet, older viewers lean history/geopolitics, younger lean science/mystery/psychology
    base = rng.dirichlet(np.full(len(TOPICS), 0.35), n)
    old = P["age"] >= 3
    for t in ("history", "war", "geopolitics", "biography", "politics"):
        base[old, TOPICS.index(t)] *= 1.6
    for t in ("science", "space", "mystery", "psychology", "technology"):
        base[~old, TOPICS.index(t)] *= 1.5
    P["interest"] = base / base.sum(1, keepdims=True)
    P["hook_taste"] = rng.dirichlet(np.ones(len(HOOKS)) * 1.5, n)
    P["patience"] = np.clip(rng.normal(0.55, 0.18, n) + (P["age"] - 2) * 0.04, 0.05, 0.98)  # how long they stay
    P["pace_pref"] = np.clip(rng.normal(155, 18, n) - (P["age"] - 2) * 4, 110, 200)          # words per minute
    P["voice_pref"] = rng.choice([-1, 0, 1], n, p=[0.25, 0.5, 0.25])                          # -1 male, 1 female
    P["like_prop"] = rng.beta(1.2, 40, n)
    P["comment_prop"] = rng.beta(1.0, 300, n)
    P["share_prop"] = rng.beta(1.0, 400, n)
    P["peak_local"] = np.clip(rng.normal(20, 2.5, n), 7, 24)  # evening viewing peak, local time
    P["circle"] = rng.integers(0, 60, n)                    # social circles (for influence)
    return P


def title_appeal(title, thumb_words=3):
    t = title.lower(); words = title.split()
    s = 0.0
    s += 0.25 * any(ch.isdigit() for ch in title)
    s += 0.2 * ("?" in title or t.startswith(("why", "how", "what")))
    s += 0.12 * sum(w in t for w in POWER)
    s -= 0.03 * max(0, len(title) - 60) / 5           # truncated on mobile
    s -= 0.2 * (title.isupper())
    s += 0.1 * (3 <= len(words) <= 11)
    s += 0.1 * (2 <= thumb_words <= 4) - 0.1 * (thumb_words > 6)
    return s


def simulate(plan, P=None, rounds=4, seed=1):
    rng = np.random.default_rng(seed)
    P = P or personas(plan.get("n", 50000), region_mix=plan.get("region_mix"))
    n = len(P["region"])
    tags = [TOPICS.index(t) for t in plan.get("topic_tags", []) if t in TOPICS] or [0]
    topic_fit = P["interest"][:, tags].sum(1) * (len(TOPICS) / (len(tags) * 2.2))
    hook = HOOKS.index(plan.get("hook", "story_cold_open")) if plan.get("hook") in HOOKS else 3
    hook_fit = P["hook_taste"][:, hook] * len(HOOKS)
    minutes = plan.get("minutes", 10); wpm = plan.get("wpm", 150)
    pace_fit = np.exp(-((wpm - P["pace_pref"]) / 30) ** 2)
    voice = {"male": -1, "female": 1}.get(plan.get("voice"), 0)
    voice_fit = 1 + 0.08 * voice * P["voice_pref"]
    variety = min(1.0, plan.get("visual_kinds", 3) / 6)
    out = {"titles": []}
    for title in plan.get("titles", ["Untitled"]):
        ta = title_appeal(title, plan.get("thumbnail_words", 3))
        best = None
        hours = plan.get("post_hours_utc", list(range(24)))
        for h in hours:
            local = (h + P["tz"]) % 24
            online = np.exp(-((((local - P["peak_local"]) + 12) % 24 - 12) / 4.0) ** 2)  # near their evening peak
            rng = np.random.default_rng(seed)  # same luck for every hour, so hours compare fairly
            seen = np.zeros(n, bool); clicked = np.zeros(n, bool); watch = np.zeros(n); liked = np.zeros(n, bool)
            commented = np.zeros(n, bool); shared = np.zeros(n, bool)
            reach = 0.08  # first push: subscribers + lookalikes
            circle_buzz = np.zeros(60)
            for r in range(rounds):
                p_imp = np.clip(reach * (0.4 + topic_fit) * (online if r < 2 else 0.5 + 0.5 * online), 0, 1)
                new = (~seen) & (rng.random(n) < p_imp)
                seen |= new
                buzz = circle_buzz[P["circle"]]
                logit = -4.1 + math.log(CAL["ctr"]) + 1.6 * np.log1p(topic_fit) + ta + 0.25 * hook_fit + 0.6 * buzz
                c = new & (rng.random(n) < 1 / (1 + np.exp(-logit)))
                clicked |= c
                # retention: early drop depends on hook fit, then steady decay by patience, pace and variety
                keep30s = np.clip(0.42 + 0.12 * hook_fit + 0.1 * (pace_fit - 0.5), 0.2, 0.95)
                decay = np.clip((1.15 - P["patience"]) * (0.10 + 0.02 * minutes) * (1.15 - 0.3 * variety) / pace_fit.clip(0.4), 0.01, 3)
                frac = keep30s * np.exp(-decay * rng.uniform(0.6, 1.4, n))
                frac = np.clip(frac * CAL["avd"] * voice_fit * (0.85 + 0.3 * np.clip(topic_fit, 0, 1)), 0.02, 1.0)
                watch[c] = frac[c]
                sat = watch * (0.6 + 0.4 * np.clip(topic_fit, 0, 1.5))
                liked |= c & (rng.random(n) < np.clip(P["like_prop"] * 0.75 * CAL["like"] * sat * (1 + buzz), 0, 1))
                commented |= c & (rng.random(n) < np.clip(P["comment_prop"] * 0.15 * CAL["comment"] * sat * (1 + 1.5 * buzz) * (1.4 if hook == 0 else 1), 0, 1))
                shared |= c & (rng.random(n) < np.clip(P["share_prop"] * 0.8 * sat, 0, 1))
                # influence + algorithm: good early signals widen reach
                eng = np.bincount(P["circle"][liked | commented], minlength=60) / np.maximum(1, np.bincount(P["circle"][seen], minlength=60))
                circle_buzz = np.clip(eng * 8, 0, 1.5)
                ctr = clicked.sum() / max(1, seen.sum()); avd = watch[clicked].mean() if clicked.any() else 0
                reach = float(np.clip(reach * (0.6 + 30 * ctr * (0.5 + avd)), 0.02, 0.9))
            ctr = clicked.sum() / max(1, seen.sum()); avd = float(watch[clicked].mean()) if clicked.any() else 0.0
            v = int(clicked.sum())
            regs = list(REGIONS)
            by_region = {regs[i]: int((clicked & (P["region"] == i)).sum()) for i in range(len(regs))}
            by_age = {AGES[i]: int((clicked & (P["age"] == i)).sum()) for i in range(len(AGES))}
            res = {"post_hour_utc": h, "impressions": int(seen.sum()), "views": v, "ctr": round(float(ctr), 4),
                   "avg_view_pct": round(avd * 100, 1), "like_rate": round(liked.sum() / max(1, v), 4),
                   "comment_rate": round(commented.sum() / max(1, v), 4), "share_rate": round(shared.sum() / max(1, v), 4),
                   "score": round(float(v * (0.5 + avd)), 1), "by_region": by_region, "by_age": by_age}
            if not best or res["score"] > best["score"]:
                best = res
            if len(hours) > 1:
                out.setdefault("by_hour", {}).setdefault(title, {})[h] = res["score"]
        out["titles"].append({"title": title, "title_appeal": round(ta, 2), **best})
    out["titles"].sort(key=lambda r: -r["score"])
    out["note"] = "Simulated estimates from 50,000 personas, for comparing options; calibrate with real KPIs."
    return out


def representatives(k=12, seed=7):
    """Persona cards for the Claude debate panel: one per cluster of the swarm."""
    P = personas(3000, seed)
    rng = np.random.default_rng(seed)
    idx = rng.choice(len(P["region"]), k, replace=False)
    regs = list(REGIONS); cards = []
    for i in idx:
        top = [TOPICS[j] for j in np.argsort(-P["interest"][i])[:3]]
        cards.append({"region": regs[P["region"][i]], "age": AGES[P["age"][i]], "loves": top,
                      "hook_they_like": HOOKS[int(np.argmax(P["hook_taste"][i]))],
                      "patience": "high" if P["patience"][i] > 0.65 else "low" if P["patience"][i] < 0.4 else "medium",
                      "pace_wpm": int(P["pace_pref"][i]), "comments_often": bool(P["comment_prop"][i] > 0.006)})
    return cards


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "panel":
        print(json.dumps(representatives(), indent=1)); sys.exit()
    plan = json.loads(Path(sys.argv[1]).read_text()) if len(sys.argv) > 1 else {
        "topic_tags": ["history", "money"], "hook": "story_cold_open", "minutes": 10, "voice": "female", "visual_kinds": 6,
        "titles": ["The Man Who Printed France Into Ruin", "How One Gambler Broke France in 1720", "Paper Money Disaster"],
        "post_hours_utc": list(range(0, 24, 2))}
    print(json.dumps(simulate(plan), indent=1)[:3000])
