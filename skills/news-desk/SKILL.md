---
name: news-desk
description: "Runs the news channel (Your Channel). Finds the most interesting confirmed news of the last 1-3 days across tech, AI, science, world and business, checks facts and ad safety, picks stories by public interest and YouTube demand, and plans the weekly deep dive. Use when the user says latest news, what's happening, news video, or run the news channel."
---

# News desk

Since 2026-12-23 this skill is the radar only for Your Channel (steps 1 and 2). Topic choice, script, visuals and checks follow /longform-story, /fact-check-story and `docs/rules/04_STYLE.md`; steps 3 to 7 below are kept for reference and do not override them.

Channel file: `config/channels/your-channel.json` (read `news_rules` first; they are not optional).

1. Radar: `.venv/bin/python tools/news_radar.py --youtube` -> `research/news/radar_<date>.md/.json`. Stories are grouped across Google News sections, GDELT and Hacker News, with outlet count, Wikipedia interest, HN points, YouTube coverage this week, and safety (green/amber/red).
2. Listen (run in one turn): web search for each top 8 green/amber story on Reddit (`site:reddit.com <story>`), X (`site:x.com <story>`) and forums to see what people ask and argue about; YouTube autocomplete via `tools/deep_research.py topic "<story>"`.
3. Choose with the KPI brain: confirmed (3+ outlets) + safe + high interest + gap on YouTube (few good explainers yet) + fits a playlist. Run `tools/swarm.py` on 3 title options per story. Skip red stories; amber only as calm context.
4. Fact pack per chosen story: primary sources first (official statements, filings, papers, government pages), then 2+ reliable outlets. Write `projects/<slug>/sources.md`: each fact with its link, plus "not yet known". Take the day of a wire report from the agency's own dateline, never from a reprint. For anyone named by their office, check they still hold it on the release day; if not, give the date or use the past tense.
5. Script (simple words, our own explanation): hook (the surprising part) -> what happened in 3 sentences -> why it matters -> the context and numbers -> who's involved -> what happens next -> question for comments. Long video: the real story behind one event, length follows the story (plan it with /longform-story when that skill is available).
6. Visuals: the news kit in /make-video (`globe`, `glitch`, `headlines`, `network`, `counter`, `parallax`, plus `map`, `compare`). Real headlines may be shown as cropped captures with outlet name, date and the key line highlighted, credited (see `news_rules`). No TV-network or news-agency footage.
7. /make-video with `"channel": "your-channel"`, then compliance, then the owner decides on upload. Description lists all sources. On release day read the description's "not yet known" lines again: news overtakes those first.
Speed target: deep dive on Friday.

**Trend first.** Before choosing anything here, read `docs/TREND_FIRST.md` and apply it: start from what is trending on YouTube now, name three trends with examples and why they move, then find this channel's angle on one. Borrow the mechanism, never a specific video.

## Unique angle (hard rule)
Everyone covers the same headline. Before writing, run `tools/angle_finder.py "<story>" angles.json` with 4-6 angles (the question nobody answered, the number nobody charted, what it changes for a normal viewer, the history behind it). Only a PASS angle is made. If none passes, skip the story.

## People and topics (hard rules)
- Stories about a person show the person: archive footage, a real-photo cut-out, or the `person` explainer (real face on a doodle body). Verified free photos only; never an AI face of a real person. See config/playbook.md "People on screen".
- No repeated topic on a channel unless it is a named series; run tools/uniqueness.py. Prefer high coverage-gap stories (news_radar --youtube / --gap).
- Sensitive stories need the owner's OK first and follow the channel's sensitive_mode list.
- Real pictures first: when a real free photo or film of the person or event exists, use it (`"wiki": "<article title>"` on the visual, `person` explainer, cutout or footage). Follow `real_media_rules` in the channel config.
- Brand: logo and colours come from remotion/src/brandPick.ts (owner's pick). Corner logo sits bottom left. The trailer ends with the "<channel> presents" card and the animated title. Music is the channel's own style (`music_style`: pulse or caravan), or the owner's tracks in assets/music/.
