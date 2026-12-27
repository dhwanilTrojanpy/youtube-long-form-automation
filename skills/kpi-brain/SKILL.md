---
name: kpi-brain
description: "KPI and decision team for the faceless channels. Tracks and predicts KPIs for every production step (topic, title, thumbnail, hook, script, voice, visuals, music, captions, description, tags, hashtags, posting time, playlists, comments, policy, revenue, growth), learns what audiences watch now versus before, and decides what to make next. Use for analytics, KPIs, predictions, what to post, when to post, or why a video did well or badly."
---

# KPI brain

Database: `data/kpis.db` (SQLite). Engine: `tools/kpi_engine.py`. Swarm: `tools/swarm.py`.

1. Refresh data: `kpi_engine.py collect <niche> --per 20` (competitors, slow on purpose; if YouTube shows a bot check, stop and try later - never use cookies to get around it), `kpi_engine.py own <channel_url>`, `kpi_engine.py analytics <channel>` (private CTR, impressions, retention, traffic sources, countries, ages, devices; needs the owner's one-time sign-in).
2. Model: `kpi_engine.py model <niche>` - which title, length, time and tag features drive views/day now, and `drift` = what changed in the last 60 days. Read `drift` as "taste is moving": do not keep copying what worked last quarter.
3. Timing: `kpi_engine.py times <niche>` - real upload hour/weekday effects and swarm online peaks. Report in UTC and Eastern.
4. Predict: for any plan, `kpi_engine.py predict plan.json` (model views/day + swarm CTR, average view %, like, comment, share rates, region and age mix, best hour). Store predictions with the project.
5. Calibrate: `kpi_engine.py calibrate` after real results exist; it rescales the swarm so the next forecasts are closer.
6. Decide: `kpi_engine.py decide <niche>` then add judgement. Each decision has a "why" with numbers.
7. Dashboard: `kpi_engine.py report` -> `research/kpi_dashboard.md`. The full KPI list per step is in `STEP_KPIS` in the engine.
Targets for a new channel (first 90 days): CTR 4-8%, average view 35-50% on long videos, like rate 2-4%, comment rate 0.1-0.3%, subs per 1k views 3-8.
8. Benchmarks: `tools/channel_intel.py report <niche>` (best + growing channels), `tools/growth_lab.py compare <channel>` (us vs them), `tools/growth_lab.py lessons` (confirmed lessons into the playbook). The system improves by comparing: every number we track is shown next to the best channels' number.
