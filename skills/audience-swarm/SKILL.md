---
name: audience-swarm
description: "Predicts how a planned or finished video will be received using a swarm of thousands of simulated viewer personas (click, watch time, like, comment, share, influence on each other, by region, age and posting hour) plus a debate panel of persona agents that argue and vote. Use before publishing, to compare titles/thumbnails/hooks, or when asked how people will react."
---

# Audience swarm

1. Swarm (50,000 personas, seconds): write `plan.json` (topic_tags from: history, war, money, business, science, space, mystery, crime, psychology, geopolitics, technology, nature, biography, disaster, culture, politics; titles; hook: question|shock_fact|mystery|story_cold_open|numbers|contrarian|stakes; minutes; wpm; voice male|female; visual_kinds; thumbnail_words; post_hours_utc). Run `.venv/bin/python tools/swarm.py plan.json`. Read CTR, average view %, like/comment/share rates, best hour, regions and ages for each title.
2. Debate panel: `.venv/bin/python tools/swarm.py panel` gives 12 persona cards drawn from the swarm. Start one subagent per persona (in parallel). Each gets its card, the title options, thumbnail text, the first 60 seconds of narration and the contact sheet, and answers in character: click or not, when they would leave, what they would comment. Round 2: give each agent the other agents' answers; they may change their mind. Tally votes for each title/thumbnail and list the top 3 fixes they agree on.
2b. OASIS social test (overnight, final 2-3 options only): write `options.json` ({"channel", "topic_tags", "options": [{"id": "A", "title", "thumbnail_text", "opening"}]}) and run
   `.venv-oasis/bin/python tools/oasis_sim.py options.json --agents 120 --rounds 3 --out projects/<slug>/output` (needs Ollama running: `brew services start ollama`; model qwen2.5:7b-instruct).
   100-200 real AI agents (local Qwen model, drawn from the same 50,000 population) see each option as a post on a simulated Reddit, like / dislike / comment / repost / argue with each other, then each is interviewed (options shuffled per agent, NONE allowed). Read OASIS.md: votes, reasons, "would stop watching if", and the comments they wrote. Measured: 40 agents x 2 rounds took 18 min, so 120 agents x 3 rounds is about 75-90 min (run overnight).
   Known bias: small local models agree with each other too easily; trust the reasons and objections more than the vote share.
3. Decision weights (real data beats simulation):
   - Until we have 10+ of our own videos: real competitor data (KPI brain: how similar topics/titles actually performed) 55%, persona panel 20%, OASIS social test 15%, swarm 10%.
   - After 10+ own videos and `kpi_engine.py calibrate`: own data 50%, competitor data 15%, panel 15%, OASIS 10%, swarm 10%.
   - The swarm only ranks options; it never sees the video, so it is a tie-breaker, not a judge. Never report its numbers as forecasts.
   - The panel must SEE the real thing: give each persona the actual thumbnail image, the contact sheet of frames, the full script, and (after rendering) frames every 20 s plus the transcript. No verdict on anything they were not shown.
4. Real-viewer tests (the final judge): long videos use YouTube Studio "Test & Compare" with 3 title/thumbnail combos (winner chosen by real watch time). Save `projects/<slug>/output/SWARM.json` and tell the KPI brain.
OASIS layer (installed): see step 2b. MiroFish is a UI built on the same engine (open-source LLM agent swarms that simulate social networks) can run thousands of LLM personas if the owner adds an LLM API key or a local model; see README "Optional upgrades". These numbers are estimates to rank options, not promises.
