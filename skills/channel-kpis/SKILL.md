---
name: channel-kpis
description: "Tracks the channel's KPIs after videos are live - views per day, like and comment rates per video vs niche benchmarks and targets, then recommends what to make next and what to fix (titles, thumbnails, hooks, length). Use when the user asks how the channel or a video is doing, for analytics, KPIs, or what to make next."
---

# Channel KPIs

1. Each channel's URL is `channel_url` in its file in `config/channels/`; if one is missing ask the user once for that channel's handle and save it there.
2. Run `.venv/bin/python tools/channel_kpis.py --comments 30` (every channel with a `channel_url`; appends a dated snapshot with a `channel` column to `research/my_kpis.csv` and saves new comment text once to `research/my_comments.jsonl`). `--channel <key>` or a URL limits it to one channel.
3. If `research/studio_kpis.csv` exists (the user can export or type CTR, intro retention and average % viewed from YouTube Studio), include it.
3a. For each long video that YouTube has a watch curve for and that has no opening numbers stored yet, run `.venv/bin/python tools/kpi_engine.py opening <video id> --length <seconds> --trailer-end <seconds> --channel <key>` (the trailer's end is the second chapter's time in the description). It stores the share still watching at about 30 seconds and at the end of the trailer, and says how many seconds one point of the curve covers and how many views the curve rests on. Under 100 is weak evidence: say so. What the numbers are for: `docs/rules/02_STORYTELLING.md`, "What our own numbers say about the opening".
4. Compare each video to the targets in `config/channel.json` and the niche medians in `research/niche_scores.json`.
5. Write `research/kpi_report.md`: winners and losers with the likely reason (title/thumbnail = CTR, hook = intro, pacing = average viewed), 3 actions for the next video, and update the order of `research/topics.json` (more of what works).
6. Tell the user the 3 most useful findings in plain words.
