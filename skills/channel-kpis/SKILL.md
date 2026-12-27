---
name: channel-kpis
description: "Tracks the channel's KPIs after videos are live - views per day, like and comment rates per video vs niche benchmarks and targets, then recommends what to make next and what to fix (titles, thumbnails, hooks, length). Use when the user asks how the channel or a video is doing, for analytics, KPIs, or what to make next."
---

# Channel KPIs

1. Each channel's URL is `channel_url` in its file in `config/channels/`; if one is missing ask the user once for that channel's handle and save it there.
2. Run `.venv/bin/python tools/channel_kpis.py --comments 30` (every channel with a `channel_url`; appends a dated snapshot with a `channel` column to `research/my_kpis.csv` and saves new comment text once to `research/my_comments.jsonl`). `--channel <key>` or a URL limits it to one channel.
3. If `research/studio_kpis.csv` exists (the user can export or type CTR, intro retention and average % viewed from YouTube Studio), include it.
4. Compare each video to the targets in `config/channel.json` and the niche medians in `research/niche_scores.json`.
5. Write `research/kpi_report.md`: winners and losers with the likely reason (title/thumbnail = CTR, hook = intro, pacing = average viewed), 3 actions for the next video, and update the order of `research/topics.json` (more of what works).
6. Tell the user the 3 most useful findings in plain words.
