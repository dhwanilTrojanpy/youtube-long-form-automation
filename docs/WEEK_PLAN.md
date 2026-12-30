# The week of one long video: research early, keep it fresh, build last

For a channel that tells the story behind something in the news. A news story changes every day, so the video is
built as late as possible and the days before it are spent on the facts.

| Day | Job | What happens | Ends with |
|---|---|---|---|
| Research day (Tuesday) | `long-research` | Find the hottest topics that fit the channel (`docs/TREND_FIRST.md`), or take the topic queued for this week. Work out how this channel tells it. Research, sources, story, script, first fact check. | A project with `SCRIPT.md` and `FACT_CHECK.md` at PASS |
| Same day, later | `long-post` | The image post about the coming video (`skills/community-post`). Only if the script passed its fact check. | `post/teaser_images/`, handed to the owner |
| Update day (Wednesday) | `long-update` | Same story, no video yet. New facts and evidence, every claim that can change re-checked, the script improved, photos, clips and music cleared. If the owner narrates: the reading script. | A dated entry in `UPDATES.md`; `READING_SCRIPT.md` |
| Build day (Thursday) | `long-update`, then `long-build` | A last update of the facts, then voice, build, render, every check and review. The video is shown to the owner. | `BUILT.json`, a finished video waiting for approval |
| Check day (Friday), early | `long-check` | A last look at the news. Nothing changed: nothing is touched. A fact changed: the smallest re-edit that makes the video true, and the owner looks again. | An `UPDATES.md` entry dated that day |
| Check day, evening | `long-publish` | Published only if the owner approved this video. | `POSTED.md` |

`tools/week_plan.py` holds the logic, so a run cannot do the wrong day's work:

- `week_plan.py today` prints the week, the stage and the topic.
- `week_plan.py may post|update|build|publish projects/<slug>` answers yes or no with the reason (`this-week` in place
  of the folder means this week's project, for a scheduler). No post before the fact check passes. No video before the
  build day. No voice before that day's last update of the facts is written down. No second build once `BUILT.json`
  exists. Nothing goes out before the check day's look at the news is written down.
- `week_plan.py queue add --week <year>-W<week> --topic "..."` hands a topic to a week: the owner's own choice, or a
  project held over from another week (`--project <folder>`). A week with nothing queued chooses its own topic.

## The voice

By default (`"voice": {"own_recording": false}`) the narrator is the channel's own made-up voice (`docs/rules/05_VOICE.md`),
never a copy of a real person's voice. The build does not wait for anybody: it may start as soon as the script is final
and that day's update is written down, and no step asks for a recording. Say the hard names first: a short take of each,
checked by transcription, before the full read. Narration is kept sentence by sentence, so a line that changes later
costs one new take, not a new read. The description says the narrator is an AI voice (rule 8.9).

### The owner's own voice

Set `"voice": {"own_recording": true}` (in `config/week_plan.json`, or privately in `config/week_plan.local.json`) when
the owner narrates. Then:

- When the script passes its fact check, write `READING_SCRIPT.md`: the narration only, short paragraphs, a blank line
  where to pause, hard names spelled by sound, and facts that may still change in short separate lines, so one line can
  be recorded again.
- The recording goes into `projects/<slug>/recording/` (one file or parts, any common audio format). It is personal:
  `projects/` is never committed, and the recording is never sent to an outside service.
- The build waits for it. `week_plan.py may build` says no until a recording is there, and a made-up voice is never used
  in its place. Pictures, clips, music, the edit plan and the thumbnail go on meanwhile.
- Check the recording against the script, clean noise gently, take the timing of the edit from the reading, and list
  any line to record again.

## UPDATES.md

Each update run adds one entry, newest last:

```
## 2027-01-13
- New: <fact>, <source and date>
- Changed in the script: <scene>, <old line> -> <new line>, <why>
- Dropped: <claim>, <why it no longer holds>
- Checked again, unchanged: <claims that could have moved>
- Pictures cleared: <file>, <licence>
```

An entry that says "nothing new" is still an entry: it shows the search was done. The build is refused until the
build day has its own entry, and the video does not go out until the check day has one.

## Rules that do not change

- A sensitive topic is never chosen without the owner. Ask, and go on with the best other topic if there is no answer.
- A story about a live conflict or dispute says what each side said, ties every explanation to a named source, shows
  where they disagree, states no motive as fact, and is sober about people who were hurt.
- The long video is never public without the owner's approval for that video.
- Heavy jobs (a Short being made, the build, a re-edit) run one at a time. On a machine that also makes a daily Short,
  `run_job.sh --short-first` and `tools/short_first.py wait` let the Short go first.

Times and days: `config/week_plan.json` for the days, your crontab for the hours. An example is `deploy/crontab.week.example`.
