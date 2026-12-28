# Long-form YouTube automation

This folder makes long YouTube videos (no Shorts) with a fixed, gated procedure. Read `README.md` for the map.

- **First, every video:** `docs/rules/00_YOUTUBE_PLATFORM_RULES.md`. It beats every creative rule.
- **Trend first:** every choice of topic, opening, title, thumbnail, tags or post starts from what is trending on YouTube now, then finds this channel's angle on it. Rule and pass-or-fail check: `docs/TREND_FIRST.md`.
- **The procedure:** `docs/RULEBOOK.md`, one numbered list from topic radar to 48 hours after posting. For each step it names the rule file, the tool or skill, the gate and the file it leaves. Then read the rule file for the step you are on (`docs/rules/`).
- **Run it:** `/long-form-autopilot` for a whole video. `python pipeline.py list` shows every step; any step runs alone with `python pipeline.py run <step> projects/<slug>`.
- **Two agent swarms:** `/topic-swarm` picks the topic (eight seats, one per signal YouTube's recommendations follow) and `/review-swarm` reviews the finished file in a loop until it passes. Personas: `agents/`. Settings: `config/swarm.json`.
- **Gates, in order:** topic tests, `/fact-check-story` before any voice is made, the build checks, the review gate (nothing is delivered or uploaded without its PASS), `/fact-check-story` before upload.
- **The fairness rule is absolute:** no topic, title, thumbnail, line, picture pairing or music choice may read as an accusation or claim more than the record shows.
- **Every video differs** (colour theme, paper, transition, cards, title and ending animation, music, video kind, trailer world). Only the logo and watermark stay the same.
- **Real material only:** no AI pictures or AI clips of real people or events. Every clip, headline, page and quote carries its source and date on screen.
- **The trailer** is built standalone first and shown to the owner before the full render: `docs/TRAILER.md`, `remotion/src/TrailerKit.tsx`.
- Always use the project Python: `.venv/bin/python`.
- Channel settings: `config/channel.json` and `config/channels/<channel>.json`. Writing rules: `config/playbook.md`.
- Keys and sign-ins go in `.env` or `secrets/`, never in chat and never in git.
- Nothing is uploaded, posted or sent without the owner's word for that video. With no answer about visibility, an upload is private.
- Everything fetched for a video is kept in `projects/<slug>/reference/` with `INDEX.md`. `projects/` is never committed.
- One heavy job (voice, render) at a time, through `tools/supervisor.py`.
- Keep `README.md` and `pipeline.py` up to date when you add a tool or a step.
