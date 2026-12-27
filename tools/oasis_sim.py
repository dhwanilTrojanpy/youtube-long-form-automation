#!/usr/bin/env python3
"""Layer 3 of the audience test: real talking AI agents on a simulated Reddit (OASIS by CAMEL-AI, Apache-2.0),
running on a free local model (Ollama + Qwen 2.5 7B). Agents see each video option as a post (title, thumbnail
text, opening lines), then browse, like, dislike, comment, repost and react to each other's comments over a few
rounds. At the end every agent is interviewed: which video would you click, and why?

Run with the OASIS environment:
  .venv-oasis/bin/python tools/oasis_sim.py options.json [--agents 120] [--rounds 3] [--out projects/<slug>/output]

options.json: {"channel": "second-channel", "topic_tags": ["history", "mystery"],
               "options": [{"id": "A", "title": "...", "thumbnail_text": "...", "opening": "first 2-3 sentences"}]}

Personas are drawn from the same 50,000-viewer population as tools/swarm.py (country, age, interests), so the
layers agree on who the audience is. Output: OASIS.json + OASIS.md (scores, votes, real comments the agents wrote).
Measured on an M1 Pro (16 GB): 40 agents x 2 rounds + interviews = 18 min, so 120 agents x 3 rounds is about 75-90 min. Run overnight.
Treat results as qualitative evidence (what people would say and argue about), not as view forecasts.
"""
import argparse, asyncio, collections, json, os, random, re, sqlite3, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import swarm  # noqa: E402

MODEL = os.environ.get("OASIS_MODEL", "qwen2.5:7b-instruct")
OLLAMA = os.environ.get("OLLAMA_URL", "http://localhost:11434/v1")
TOPICS = swarm.TOPICS
COUNTRY = {"US": "United States", "CA": "Canada", "UK": "United Kingdom", "AU": "Australia", "IN": "India",
           "DE": "Germany", "PH": "Philippines", "OTHER": "Brazil"}
MBTI = ["INTJ", "INTP", "ENTJ", "ENTP", "INFJ", "INFP", "ENFJ", "ENFP", "ISTJ", "ISFJ", "ESTJ", "ESFJ", "ISTP", "ISFP", "ESTP", "ESFP"]
STYLE = ["skeptical and asks for sources", "easily excited by big reveals", "busy, only clicks if the payoff is clear",
         "loves long deep dives", "mostly watches Shorts", "hates clickbait", "comments a lot", "lurker who rarely comments",
         "watches with family", "watches to fall asleep", "student who wants to learn fast", "nostalgic history buff"]


def make_profiles(n, tags, seed=11):
    P = swarm.personas(50000)
    rng = random.Random(seed)
    regs = list(swarm.REGIONS)
    # sample people who would plausibly see this kind of video (weighted by interest in the topic), plus 25% random
    idx_tags = [TOPICS.index(t) for t in tags if t in TOPICS] or [0]
    w = P["interest"][:, idx_tags].sum(1)
    order = sorted(range(len(w)), key=lambda i: -w[i] * rng.random())
    pick = order[: int(n * 0.75)] + rng.sample(range(len(w)), n - int(n * 0.75))
    out = []
    for k, i in enumerate(pick):
        likes = [TOPICS[j] for j in P["interest"][i].argsort()[::-1][:3]]
        age = swarm.AGES[P["age"][i]]
        lo = int(re.findall(r"\d+", age)[0]); age_n = lo + rng.randint(0, 6)
        country = COUNTRY[regs[P["region"][i]]]
        style = rng.choice(STYLE)
        out.append({"username": f"user{k:03d}", "realname": f"Viewer {k}",
                    "bio": f"{age_n}, {country}. Into {', '.join(likes)}.",
                    "persona": (f"You are a {age_n}-year-old YouTube viewer from {country}. You enjoy {', '.join(likes)}. "
                                f"You are {style}. You only spend time on videos that genuinely interest you, and you say "
                                f"honestly when something looks boring, confusing or clickbait."),
                    "age": age_n, "gender": rng.choice(["male", "female"]), "mbti": rng.choice(MBTI), "country": country})
    return out


async def run(opts, n_agents, rounds, out_dir):
    from camel.models import ModelFactory
    from camel.types import ModelPlatformType
    import oasis
    from oasis import ActionType, LLMAction, ManualAction, generate_reddit_agent_graph

    out_dir.mkdir(parents=True, exist_ok=True)
    work = ROOT / ".cache" / "oasis"; work.mkdir(parents=True, exist_ok=True)
    prof_path = work / "profiles.json"; db_path = work / f"sim_{int(time.time())}.db"
    profiles = make_profiles(n_agents, opts.get("topic_tags", []))
    # agent 0 is the channel account that posts the options
    profiles.insert(0, {"username": "new_videos", "realname": "New Videos", "bio": "Posts new YouTube videos.",
                        "persona": "You post links to new YouTube videos.", "age": 30, "gender": "female", "mbti": "ENFJ", "country": "Canada"})
    prof_path.write_text(json.dumps(profiles))

    model = ModelFactory.create(model_platform=ModelPlatformType.OLLAMA, model_type=MODEL, url=OLLAMA,
                                model_config_dict={"temperature": 0.8})
    actions = [ActionType.LIKE_POST, ActionType.DISLIKE_POST, ActionType.CREATE_COMMENT, ActionType.LIKE_COMMENT,
               ActionType.DISLIKE_COMMENT, ActionType.REPOST, ActionType.SEARCH_POSTS, ActionType.DO_NOTHING]
    graph = await generate_reddit_agent_graph(profile_path=str(prof_path), model=model, available_actions=actions)
    env = oasis.make(agent_graph=graph, platform=oasis.DefaultPlatformType.REDDIT, database_path=str(db_path), semaphore=4)
    await env.reset()

    agents = list(env.agent_graph.get_agents())
    channel = agents[0][1]
    posts = {}
    seed = {}
    for o in opts["options"]:
        text = f"New video: \"{o['title']}\"\nThumbnail says: {o.get('thumbnail_text', '')}\nIt opens with: {o.get('opening', '')}"
        seed[channel] = seed.get(channel, []) + [ManualAction(action_type=ActionType.CREATE_POST, action_args={"content": text})]
    await env.step(seed)
    con = sqlite3.connect(db_path)
    for (pid, content) in con.execute("select post_id, content from post order by post_id"):
        for o in opts["options"]:
            if o["title"] in content:
                posts[pid] = o["id"]
    t0 = time.time()
    rng = random.Random(3)
    viewers = [a for _, a in agents[1:]]
    for r in range(rounds):
        active = rng.sample(viewers, max(1, int(len(viewers) * 0.6)))
        await env.step({a: LLMAction() for a in active})
        print(f"[oasis] round {r + 1}/{rounds} done, {time.time() - t0:.0f}s", flush=True)

    def question(k):
        o2 = opts["options"][:]; random.Random(100 + k).shuffle(o2)  # shuffled order per agent: removes first-option bias
        menu = "; ".join(f"{o['id']}: \"{o['title']}\" (thumbnail: {o.get('thumbnail_text', '')})" for o in o2)
        return (f"Be honest and true to your own tastes; it is fine to pick NONE. Video options: {menu}. "
                f"Which ONE would you actually click and watch? Answer exactly in this form: "
                f"VOTE: <letter or NONE> | WHY: <one sentence> | WOULD STOP WATCHING IF: <one short reason>")
    await env.step({a: ManualAction(action_type=ActionType.INTERVIEW, action_args={"prompt": question(k)}) for k, a in enumerate(viewers)})
    await env.close()

    con = sqlite3.connect(db_path)
    res = {o["id"]: {"title": o["title"], "likes": 0, "dislikes": 0, "comments": 0, "shares": 0, "votes": 0,
                     "sample_comments": [], "why": [], "stop_if": []} for o in opts["options"]}
    for pid, lk, dl, sh in con.execute("select post_id, num_likes, num_dislikes, num_shares from post"):
        if pid in posts:
            r_ = res[posts[pid]]; r_["likes"] += lk; r_["dislikes"] += dl; r_["shares"] += sh
    for pid, content in con.execute("select post_id, content from comment"):
        if pid in posts:
            r_ = res[posts[pid]]; r_["comments"] += 1
            if len(r_["sample_comments"]) < 8:
                r_["sample_comments"].append(content[:240])
    n_votes = 0
    for (info,) in con.execute("select info from trace where action='interview'"):
        try:
            txt = json.loads(info).get("response", "")
        except Exception:
            txt = info
        m = re.search(r"VOTE:\s*([A-Z]+)", txt)
        if m and m.group(1) == "NONE":
            n_votes += 1; continue
        if m and m.group(1) in res:
            n_votes += 1; r_ = res[m.group(1)]; r_["votes"] += 1
            w = re.search(r"WHY:\s*(.+?)(\||$)", txt); s = re.search(r"STOP WATCHING IF:\s*(.+)$", txt)
            if w and len(r_["why"]) < 6: r_["why"].append(w.group(1).strip()[:200])
            if s and len(r_["stop_if"]) < 6: r_["stop_if"].append(s.group(1).strip()[:200])
    for r_ in res.values():
        r_["vote_share"] = round(r_["votes"] / max(1, n_votes), 3)
        r_["buzz"] = r_["likes"] - r_["dislikes"] + 2 * r_["comments"] + 3 * r_["shares"]
    ranked = sorted(res.items(), key=lambda kv: -(kv[1]["vote_share"] * 100 + kv[1]["buzz"]))
    report = {"engine": "OASIS (CAMEL-AI) + Ollama " + MODEL, "agents": n_agents, "rounds": rounds,
              "minutes": round((time.time() - t0) / 60, 1), "valid_votes": n_votes,
              "none_share": round(1 - sum(v["votes"] for v in res.values()) / max(1, n_votes), 3), "ranking": [k for k, _ in ranked], "options": res,
              "note": "Qualitative evidence: what simulated people say and argue about. Not a view forecast."}
    (out_dir / "OASIS.json").write_text(json.dumps(report, indent=1))
    md = [f"# OASIS social test ({n_agents} AI agents, {rounds} rounds, {report['minutes']} min)", ""]
    for k, v in ranked:
        md += [f"## {k}: {v['title']}", f"Votes {v['votes']} ({v['vote_share']:.0%}) · likes {v['likes']} · dislikes {v['dislikes']} · comments {v['comments']} · reposts {v['shares']}",
               "Why they'd click:"] + [f"- {x}" for x in v["why"]] + ["They'd stop watching if:"] + [f"- {x}" for x in v["stop_if"]] + \
              ["What they wrote:"] + [f"> {x}" for x in v["sample_comments"]] + [""]
    (out_dir / "OASIS.md").write_text("\n".join(md))
    print("\n".join(md[:40]))
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("options_json"); ap.add_argument("--agents", type=int, default=120); ap.add_argument("--rounds", type=int, default=3)
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    opts = json.loads(Path(a.options_json).read_text())
    out = Path(a.out) if a.out else Path(a.options_json).resolve().parent
    asyncio.run(run(opts, a.agents, a.rounds, out))


if __name__ == "__main__":
    main()
