# The 3-day cycle (owner's schedule, set 2026-12-20)

Two cycles a week, both channels (Your Channel, Second Channel). One long video per channel per cycle.

| Day | Step | What happens |
|---|---|---|
| Sun, Thu | MAKE | Policy check, research, topic table, pick topic, script, produce the long video the same day |
| Mon, Fri | REVIEW | Review the videos again, study similar videos (what viewers like / dislike), improve and re-render if needed |
| Wed, Sun | POST | Upload the reviewed videos at the decided posting time |
| every 6 h | FEEDBACK | Collect KPIs and comments, analyse, improve the system |

Shorts were taken out of the workflow on 2026-12-26 (owner). Archived rules: (archived, not in this repo) .

State lives in `research/cycle/state.json`: {"cycle_id", "made": {channel: project}, "reviewed": bool, "posted": bool}. Each step reads it, does its part, updates it, and appends a line to `research/cycle/log.md`. A step whose input is missing (e.g. REVIEW with nothing made) writes that to the log and stops.

**Your Channel follows `docs/RULEBOOK.md` (2026-12-23).** Each step below does the rulebook steps for its day: MAKE = steps 1 to 32, REVIEW = steps 33 to 38, POST = steps 39 to 43, FEEDBACK = steps 44 to 48. For this channel a cycle is one long video.

## Paused channels (owner, 2026-12-23)

**Second Channel is paused.** The owner wrote on 2026-12-23: "stop the Second Channel channel for now". Until he says resume:
- MAKE, REVIEW and POST skip Second Channel completely: no topic table, no script, no long video, no re-render, no upload. Write "Second Channel paused" in the log and go on.
- The switch is `"paused": true` in `config/channels/second-channel.json`. `tools/make_video.py` refuses to build for a paused channel. Never remove the switch or set `ALLOW_PAUSED_CHANNEL` without the owner's word.
- Videos already posted or waiting in Greenroom are not touched. FEEDBACK may still read their numbers.
- Every step reads each channel file first and skips any channel with `"paused": true`.

Separately, `research/cycle/PAUSED` (the owner's "stop everything", 2026-12-22) still stops the whole automatic cycle for both channels. The Your Channel video of 2026-12-23 was made on the owner's direct request, outside the cycle.

## Rules for every step
- **Read `docs/rules/00_YOUTUBE_PLATFORM_RULES.md` first (owner, 2026-12-23).** YouTube's own rules for every department. A step that would break one stops and writes why in the log. No video posts unless that file's checklist passes.
- Read CLAUDE.md, README.md, config/playbook.md and the channel config first. Use `.venv/bin/python`. Long jobs go through `tools/supervisor.py`; `supervisor.py live` tells you whether a run is in progress.
- Never ask for keys in chat. Never bypass bot checks or rate limits: on a 429 wait, and carry on with the rest.
- No AI faces of real people. Real pictures first. No unrelated stock photos: view a contact sheet of every picture before finishing.

- **Greenroom** (the owner's control room, a separate private app, not in this repo) can start these steps itself and it uploads approved videos itself. It writes three files to `~/Desktop/greenroom/data/outbox/`; read them at the start of every step when they exist:
  - `approvals.json`: each video's status. Never rework or re-render a video that is `approved` or `rejected`. A video with `changes_requested` is fixed in the next REVIEW.
  - `owner_feedback.json`: the owner's notes, word for word. A note about one video is a fix for that video; a note that would apply to every video (voice, pace, animation, topics) also goes into config/playbook.md and research/feedback/improvements.md.
  - `workflow.json`: days, times and which parts of a step are switched off.
- A step started by Greenroom sets `GREENROOM_RUN` in the environment and must end its answer with `GREENROOM_RESULT: ok - ...` or `GREENROOM_RESULT: failed - ...`.

## MAKE (Sunday and Thursday)
1. `/policy-watch`; stop the cycle if a rule change blocks us.
2. Topics, by data only (owner's rule): 
   - Your Channel (new direction, 2026-12-23): **no video is made automatically until `docs/LONGFORM_BUILD_STATUS.md` says READY.** After that: `/longform-story` topic step (four buckets, the owner's seeds, three tests, `tools/topic_check.py`, `tools/angle_finder.py`); the owner picks the topic. Then script and voice sheet, `/fact-check-story` (must PASS), edit plan, packaging.
   - Second Channel: famous subject + something new from the last 12 months; build 8-10 candidates and run `tools/topic_check.py`.
   - Save the table in `research/topics/`. Pick the top score that passes `tools/uniqueness.py` and the channel's topic_rules. Red (sensitive) stories are never picked automatically.
2b. Your Channel only: `/fact-check-story` on the script before narration. BLOCK stops the video.
3. `/make-video` for each channel: research facts from primary sources, script, narration, animation for every concept, brand kit. Follow `docs/ANIMATION.md`: paper cut-out scenes and 4 to 6 model-made clips for Second Channel; the real-material collage kit and no AI pictures for Your Channel (`docs/rules/04_STYLE.md`). Order: script, clips, narration, render, one heavy job at a time. Finish one channel before starting the other.
4. Checks: static check, compliance, QA, uniqueness, picture contact sheet. Fix and re-render until they pass.
5. Update state; write the topic table and why it won to the log.

## REVIEW (Monday and Friday)
1. `/video-review` and `/audience-swarm` on each video.
2. Study similar videos from the last month on the same topic: titles, thumbnails, hooks, and their top comments (what viewers praise and complain about). Save to `research/cycle/<cycle_id>_similar.md`.
3. Turn findings into fixes (hook, pacing, weak pictures, title, thumbnail). Keep the channel's drawn style and clips from `docs/ANIMATION.md`; when a script fix changes a fact shown in a paper scene or board, fix the scene too. Re-render. Review again. At most 3 rounds; stop when the score stops improving.
3b. Your Channel only: `/study-video` on our own render and the 12 checks in `dont_like_videos/AVOID_BRIEF.md` section E; then `/fact-check-story` pre-upload pass, which writes the sources block for the description.
3c. **Review gate (Your Channel, before anything is delivered or posted):** `/human-review` (`docs/rules/12_REVIEW_GATE.md`). A separate fresh reviewer gets only the finished files and scores thumbnail, title, first 30 seconds, trailer, pacing, story, design and ending. It must say PASS in `projects/<slug>/HUMAN_REVIEW.md` (weighted 8.0 or higher; thumbnail, title and trailer 8 or higher; zero blockers). At most two fix rounds; a second FAIL goes to the owner and the video misses its POST day. It runs before the `/fact-check-story` pre-upload pass, so the fact check sees the final files.
4. Write title, description, tags, thumbnail and posting time (from `tools/kpi_engine.py`) into the upload package. Set reviewed = true.

## POST (Wednesday and Sunday)
- **Never upload a video twice.** Before any upload, look the video up in Greenroom's `approvals.json`: if it has a post with status `posted`, `publishing` or `scheduled`, Greenroom has it, so skip it and set posted = true. When Greenroom starts the steps (`GREENROOM_RUN` is set), this step uploads nothing at all: Greenroom uploads each approved video at its scheduled time.
- **Your Channel: no upload without `projects/<slug>/HUMAN_REVIEW.md` saying PASS and `FACT_CHECK.md` saying PASS for the pre-upload pass.** Upload checklist, posting time and claim handling: `docs/rules/11_PUBLISHING_AND_SCHEDULE.md`.
- Only videos with reviewed = true. Needs the YouTube login in `secrets/` (see `tools/upload_youtube.py`); if it is missing, write "waiting for YouTube login" to the log and stop.
- Upload with `/upload-video`. `auto_publish` in config/channel.json decides: false (default) = uploaded private, owner publishes; true = scheduled to go public at the posting time.
- Set posted = true.

## FEEDBACK (every 6 hours)
1. `tools/channel_kpis.py` / `tools/kpi_engine.py`: views, likes, comments, retention signals for every posted video; read new comments.
2. `tools/channel_intel.py` (once a day at most): what similar channels posted and how it did.
3. Write findings to `research/feedback/<date>.md`: what worked, what did not, with numbers.
4. Improve: update config/playbook.md, hooks, topic rules and script guidance straight away. Code changes (animations, tools) go in `research/feedback/improvements.md` as a list with the evidence; apply one at a time, only if `npx tsc` and a test render pass, and note it in README.md.
5. Before any video is posted there is no viewer data: use the run to study competitors and improve one thing from improvements.md.

## Nothing repeated (owner rule, 2026-12-22)

No video may look or read like an earlier video on either channel. Before a video is finished, compare it with every earlier project in `projects/` and change it until all of these are different:

- **Topic and angle:** never the same story twice (`tools/uniqueness.py`), unless it is a named series.
- **Script:** no reused hook, opening line, title pattern, chapter names or closing question.
- **Pictures and clips:** no picture, model clip or drawn scene that an earlier video already used. Paper cut-out and board scenes are drawn new for each story.
- **Thumbnail:** a new drawn object or picture, new words, a new layout and a new colour mix for every video. Never the same object, wording or background as an earlier thumbnail. Only the small channel badge stays the same.
- **Colours and shapes:** each video gets its own accent colours and shapes inside the channel's brand. Two videos in a row never share the same colour scheme.
- **Variants:** when two versions of one video exist (`variant_of`), only one is ever uploaded.

If a check cannot tell, look at the earlier thumbnails and frames side by side. When in doubt, change it. Write what was compared in the project's REVIEW.md.
