# The week of one long video: research early, keep it fresh, build last

For a channel that tells the story behind something in the news. A news story changes every day, so the video is
built as late as possible and the days before it are spent on the facts.

| Day | Job | What happens | Ends with |
|---|---|---|---|
| Research day (Tuesday) | `long-research` | Find the hottest topics that fit the channel (`docs/TREND_FIRST.md`), or take the topic queued for this week. Work out how this channel tells it. Research, sources, story, script, first fact check. | A project with `SCRIPT.md` and `FACT_CHECK.md` at PASS |
| Same day, later | `long-post` | The image post about the coming video (`skills/community-post`). Only if the script passed its fact check. | `post/teaser_images/`, handed to the owner |
| Update days (Wednesday, Thursday) | `long-update` | Same story, **no video yet**. Search for new facts and evidence, re-check every claim that can change, improve the story, find and clear photos, clips and documents. | A dated entry in `UPDATES.md`; the fact check run again if the script changed |
| Build day (Friday) | `long-build` | A last update of the facts, the fact check, then voice, build, render, every check and review. The video is sent to the owner. | A finished video waiting for approval |
| Build day, evening | `long-publish` | Published only if the owner approved this video. Time-sensitive facts are checked once more just before. | `POSTED.md` |

`tools/week_plan.py` holds the logic, so a run cannot do the wrong day's work:

- `week_plan.py today` prints the week, the stage and the topic.
- `week_plan.py may post|update|build projects/<slug>` answers yes or no with the reason. No post before the fact check
  passes. No video before the build day. No voice before that day's last update of the facts is written down.
- `week_plan.py queue add --week <year>-W<week> --topic "..."` hands a topic to a week: the owner's own choice, or a
  project held over from another week (`--project <folder>`). A week with nothing queued chooses its own topic.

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
build day has its own entry.

## Rules that do not change

- A sensitive topic is never chosen without the owner. Ask, and go on with the best other topic if there is no answer.
- A story about a live conflict or dispute says what each side said, ties every explanation to a named source, shows
  where they disagree, states no motive as fact, and is sober about people who were hurt.
- The long video is never public without the owner's approval for that video.
- On a machine that also makes a daily Short, the Short comes first: start the build with `run_job.sh --short-first`
  and call `tools/short_first.py wait` before each heavy step.

Times and days: `config/week_plan.json` for the days, your crontab for the hours. An example is `deploy/crontab.week.example`.
