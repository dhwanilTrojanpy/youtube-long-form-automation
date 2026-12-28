---
name: long-form-autopilot
description: "Runs the whole long-video workflow for one video, from topic research to a reviewed file ready to upload, following docs/RULEBOOK.md step by step with both agent swarms and every gate. Use when the user says make the next video, run the workflow, or run everything."
---

# Long-form autopilot

One video, start to finish. The procedure is `docs/RULEBOOK.md`; this skill only orders the other skills and stops at the gates. Read `docs/rules/00_YOUTUBE_PLATFORM_RULES.md` first, every time.

`python pipeline.py list` shows every step with its command, inputs, outputs and gate. `python pipeline.py status projects/<slug>` shows which steps are done. Any step can be run alone.

| Phase | Steps | Skill or tool | Gate that stops the video |
|---|---|---|---|
| 1. Research | policy, radar, candidates | `/policy-watch`, `/news-desk`, `tools/news_radar.py`, `tools/topic_check.py`, `tools/angle_finder.py` | not paused; no rule change blocks the format |
| 2. Topic | eight seats, two rounds | **`/topic-swarm`** | the seven topic tests; a passing angle; no veto |
| 3. Sources | collect and grade, primary first | `tools/capture_page.py`, `tools/pdf_page.py`, `tools/footage.py`, `tools/media.py` | 5 or more primary sources; every item has a licence line |
| 4. Story | question and ending first, beat sheet, lines, trailer last, voice sheet, edit plan, packaging | `/longform-story` | line checklist; `tools/script_delivery.py`; `tools/trailer_check.py` |
| 5. Gate A | fact-check and fairness before any voice is made | `/fact-check-story` (a fresh agent) | zero WRONG, zero NOT FOUND, every fairness item passes |
| 6. Trailer | standalone trailer first, the owner's pick before the full render | `docs/TRAILER.md`, `remotion/src/TrailerKit.tsx` | trailer check; no stop at any join |
| 7. Build | look, voice, music, thumbnails, render | `/make-video`, `tools/longform_run.py projects/<slug> --start` | voice numbers, source mix, missing source lines |
| 8. Checks | sound, policy, QA, uniqueness, notes in the finished file | `tools/longform_run.py summary projects/<slug>` | all pass |
| 9. Review loop | ten fresh agents, merged fix list, rebuild, repeat | **`/review-swarm`** | weighted 8.0, package and trailer at 8, no blockers |
| 10. Gate B | fact-check of the finished file | `/fact-check-story` pre-upload pass | PASS |
| 11. Upload sheet | description, chapters, tags, credits | `tools/make_video.py`, `tools/upload_check.py` | no FAIL |
| 12. Upload | only when the owner says so, at the visibility he chooses | `/upload-video` | owner's word; not a duplicate |
| 13. Feedback | 48 hours and 7 days | `/kpi-brain`, `tools/kpi_engine.py` | findings change the next video, not this one |

**Trend first.** Before choosing anything here, read `docs/TREND_FIRST.md` and apply it: start from what is trending on YouTube now, name three trends with examples and why they move, then find this channel's angle on one. Borrow the mechanism, never a specific video.

## Rules for the run
- A step whose gate fails is fixed and run again. It is never skipped.
- Long jobs (voice, render) go through `tools/supervisor.py` so they resume. One heavy job at a time.
- Nothing is uploaded, posted or sent without the owner's word for that video.
- Every video differs from the last (the variety rule): look, music, trailer world, title reveal, video kind.
- When something is rejected, ask what is wrong in specific terms before rebuilding.
- Report at the end in a few lines: scores, what no person has heard yet, and anything the owner must decide.
