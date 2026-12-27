---
name: review-swarm
description: Reviews a rendered long video with a swarm of fresh-eyes agents (five critics, two checkers, three viewer personas), merges their feedback into one fix list, has the builder apply it, and loops with new reviewers until the video passes the review gate or the round limit is reached. Use after /make-video, or when the user says review the video, run the review loop, or get feedback until it is final.
---

# Review swarm and the fix loop

Rules: `docs/rules/12_REVIEW_GATE.md` (the rubric, blockers, pass mark and fix rounds are unchanged by this skill; the swarm is a wider way to run the same gate). Settings: `config/swarm.json`. Personas: `agents/review-swarm/*.md`.

The honest limit, said in every report: no agent can hear. Voice and music are judged from the transcript and measurements, and the report lists the time codes a person must listen to.

## The loop

```
build ──> checks ──> review pack ──> swarm (10 fresh agents) ──> chair: PASS?
  ^                                                                  │
  │                                  no: one merged fix list         │ yes
  └── builder applies fixes <── fact-check changed words <───────────┘──> Gate B ──> upload sheet
```

## 1. Before the swarm
The build's own checks must pass first: `.venv/bin/python tools/longform_run.py summary projects/<slug>` exits 0. A video that fails a build check is fixed, not reviewed.

## 2. Build the review pack from finished files only
`.venv/bin/python tools/review_pack.py projects/<slug> --round <N>` writes `projects/<slug>/review_pack/round<N>/`: frames (one a second through the opening, one every 2.5 s after), the transcript of the final audio, the measurements, and the phone-size shelf with real competitor thumbnails.

## 3. Round N: ten seats, in parallel, with fresh eyes
Start every seat in one message (Agent tool, `subagent_type` = the seat's name). **Fresh eyes means a new agent each round that has not seen the script discussions, earlier rounds or the builder's notes.** Give each seat only the pack path and the rule files its persona names.

| Seat | Scores | Owns |
|---|---|---|
| `package-critic` | thumbnail, title | the one-second decision on a phone |
| `first-minute-critic` | first 30 seconds, trailer opening | where most viewers leave |
| `story-critic` | story, ending | the transcript of what was really said |
| `pacing-critic` | pacing | frames and voice numbers |
| `design-critic` | design | stills at 100 percent, the variety rule |
| `fact-and-fairness-checker` | blockers only | every spoken and on-screen claim |
| `policy-officer` | blockers only | platform rules and the upload sheet |
| `viewer-night-scroller`, `viewer-documentary-fan`, `viewer-skeptic` | a viewer's verdict | click, leave time, like, comment |

## 4. The chair merges
`swarm-chair` computes the weighted score, collects blockers, and writes `projects/<slug>/REVIEW_SWARM.md` for the round, in the shape of `HUMAN_REVIEW.md` (rule 12.12) with one extra table: each viewer's click, leave time and comment. The viewers' answers order the fix list; they never change a score by themselves.

PASS needs all of: weighted 8.0 or higher; thumbnail, title and trailer each 8 or higher; no item under 6; zero blockers.

## 5. If FAIL: fix, re-check, review again
1. The builder (the main session, with /make-video) applies the fix list, most important first: blockers, then thumbnail, title, trailer.
2. Only what changed is rebuilt. Every render goes to a new file name.
3. `/fact-check-story` re-checks any changed words.
4. A new pack, a new round, **new agents**.

## 6. When the loop stops
- PASS: go on to Gate B (`/fact-check-story` pre-upload pass) and the upload sheet.
- The round limit is reached (`max_rounds`, default 2, the rulebook's limit; raise it in `config/swarm.json` if you accept longer loops).
- A round scores lower than the one before: the fixes made it worse. Restore the earlier files.

In the last two cases stop, write a 10-line summary (scores of each round, what still fails, the recommendation: rework the package, re-cut the opening, or drop the video) and let the owner decide. A fairness blocker is never accepted as is.

## 7. Record
Append the round's scores to `research/feedback/review_scores.md`. After the video is posted, the feedback step compares these scores with the real numbers, which is how the swarm's weights get corrected over time.
