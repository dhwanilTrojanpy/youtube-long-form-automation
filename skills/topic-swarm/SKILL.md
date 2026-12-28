---
name: topic-swarm
description: "Picks the next long video's topic. Builds 6 to 10 candidates from what is in the news now and from renowned events people still look up, then runs eight persona agents, one for each signal YouTube's recommendation system follows (shown, chosen, watched, satisfied), through two rounds of scoring and debate. Use when the user says find a topic, research topics, what should the next video be, or run the topic swarm."
---

# Topic swarm (long videos only)

Rules that govern this skill: `docs/rules/01_RESEARCH.md` parts 1.1 to 1.3, `docs/rules/03_TITLE_AND_THUMBNAIL.md` part 1 (how YouTube decides who sees a video), `docs/RULEBOOK.md` steps 1 to 4. Settings: `config/swarm.json`. Personas: `agents/*.md` (installed in `.claude/agents/`).

The idea: YouTube's own description of its system is a chain. A video is **shown** to people interested in the topic, **chosen** or passed over, **watched** or left, and the viewer is **satisfied** or not. Each seat of the swarm owns one link of that chain, plus four seats for what the chain does not cover (originality, the channel's shape, proof and fairness, policy). No seat can see the whole picture, on purpose.

**Trend first.** Before choosing anything here, read `docs/TREND_FIRST.md` and apply it: start from what is trending on YouTube now, name three trends with examples and why they move, then find this channel's angle on one. Borrow the mechanism, never a specific video.

## 1. Radar: two kinds of demand
Run both, every time. Never pick from memory.

| Kind | What it is | How |
|---|---|---|
| In the news now | A story with a spike this week that 3 or more independent outlets confirm | `.venv/bin/python tools/news_radar.py --youtube` writes `research/news/radar_<date>.md/.json` |
| Renowned events | An event the world followed and still looks up: a rise, a fall, a deal, a scandal with a rich public record, especially one that something this week brings back (an anniversary, a ruling, a release, a death, a sequel) | `.venv/bin/python tools/deep_research.py trending`, Wikipedia most-read and 12-month reads, then one web search per bucket (power, money, sports, fame) for "anniversary", "ruling", "documents released" |

Then listen: for the top 8 stories, search what people ask and argue about (`site:reddit.com <story>`, YouTube autocomplete through `tools/deep_research.py topic "<story>"`).

## 2. Candidates
Build 6 to 10 candidates across the four buckets, about half from each kind of demand (`demand_mix` in the settings). For each one write the seven columns of rule 1.1.3: interest numbers, existing good videos, our angle in one line, the proof we can show, the real material we can use, ad-safety colour, rights risk. Save as `research/topics/candidates_<date>.json` and `.md`.

Numbers before opinions:
- `.venv/bin/python tools/topic_check.py research/topics/candidates_<date>.json`
- `.venv/bin/python tools/angle_finder.py "<story>" angles.json` with 4 to 6 angles per candidate. Only a PASS angle goes to the swarm.

## 3. Round 1: eight seats score alone
Start one subagent per seat **in one message, in parallel** (Agent tool, `subagent_type` = the seat's name). Give each: the candidates file, the radar, the topic-check table, the angle results, the channel file and the ledgers. Each returns JSON only, in the shape its persona file gives. A seat must not see another seat's answer in this round.

## 4. Round 2: the debate
Give `swarm-chair` all eight answers. For every candidate where two seats differ by 3 points or more, the chair sends each of those seats the other's reasons and question. A seat may change its score once and must say why. This is where the click-judge's favourite meets the record-keeper's veto.

## 5. Decision
The chair applies vetoes and weights (`config/swarm.json`), lets measured numbers overrule guesses, and writes the minutes:
- before a project exists: `research/topics/swarm_<date>.md`
- then `projects/<slug>/TOPIC_SWARM.md` and `projects/<slug>/TOPIC.md` with the seven topic tests of rule 1.2 answered.

The owner picks from the ranked table. With no answer, the top candidate at or above the pass mark is taken. A red topic always waits for the owner's yes. If nothing passes, say so and run the radar again tomorrow; a weak topic is not made.

## 6. Tell the user
The ranked table (candidate, weighted score, each seat's score), the pick with its one-line angle, every veto and why, and what changed in the debate. Label every score "estimate".

## See a seat's personality
`python pipeline.py swarm list` lists the seats. `python pipeline.py swarm show click-judge` prints one persona. To change how the swarm thinks, edit the file in `agents/` and run `./setup.sh` again (or copy it to `.claude/agents/`).
