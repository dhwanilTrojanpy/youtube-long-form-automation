---
name: video-review
description: "Pre-publish critique panel that estimates whether viewers will click, keep watching, like and comment on a finished video, using several independent reviewer agents (target viewers in US/Canada/UK, a YouTube growth strategist, and a fact and policy checker), then gives a score and the top fixes. Use after /make-video, or when the user asks \"will people like this\", review, critique or predict performance."
---

# Video review panel

Input: a project folder `projects/<slug>/` with `script.json` and `output/`.

## 1. Gather evidence
- Read `script.json`, `output/UPLOAD_*.txt`, `output/QA_REPORT.json`.
- Extract frames: 0.5 s, 3 s, 10 s and 4 more spread across the video, plus the thumbnails, into `projects/<slug>/review/` (use ffmpeg, scale to 960 wide).
- Load `research/niche_scores.json` and `research/niche_report.md` for benchmarks (median like and comment rates, top titles in the niche).

## 2. Run the panel (in parallel, Agent tool, one message, 4 agents)
Give each agent the paths to the script, the frames, the upload text and the benchmark files, and ask for JSON only. Personas:
1. **Casual viewer, 24-34, Canada/US**, scrolls YouTube at night. Would you click (title + thumbnail among 10 others)? At which second would you leave the video? Would you like / comment, and what would you write?
2. **Curious learner, 35-55, US/UK**, watches documentaries. Same questions, plus what felt slow or confusing.
3. **YouTube growth strategist.** Predict CTR %, 30-second intro retention %, average percentage viewed, like rate, comment rate, using the niche benchmarks. Give 3 concrete title options and a better thumbnail text if needed.
4. **Fact and policy checker.** Verify every number, date and name in the narration with web search. Flag inauthentic-content risk (templated, no story), advertiser-unfriendly content, copyright risks (images, music), missing AI disclosure.
JSON fields: `click` (0-10), `leave_at_long_sec`, `like` (bool), `comment` (text or null), `predicted` (object of KPIs), `problems` (list), `fixes` (list, most important first).

## 3. Score and report
These are AI estimates, not measurements: label every predicted number "estimate" and never present them as data. The real gate is the fact and policy checker: a confirmed factual error, policy risk or licence problem must be fixed before upload.
Score 0-100 = 30% click appeal + 30% retention + 15% engagement + 25% accuracy/policy (any confirmed factual error or policy risk caps the score at 60).
Write `projects/<slug>/REVIEW.md`: score, predicted KPIs vs targets in `config/channel.json`, the 5 most important fixes, and each reviewer's one-line verdict. Be honest; do not inflate.
Tell the user the score and top 3 fixes in a few lines.
