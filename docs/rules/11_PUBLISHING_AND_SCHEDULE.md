# 11 Publishing and schedule rules (Your Channel)

Written 2026-12-23. Standing rules. Part of `docs/RULEBOOK.md` (section 11).

Covers: the upload checklist, the visibility the owner chose, how the posting time is chosen, what to watch in the first 24 and 48 hours, A/B testing, when a title or thumbnail may be changed, the 3-day cycle, copyright claims on news excerpts, and the steps only the owner can do.

**Standing limit: nothing is uploaded except in the POST step of `docs/CYCLE.md` or when the owner asks for that video. Visibility is asked for each video (public, private or scheduled); with no answer the upload is private (owner's practice, 2026-12-24 and 2026-12-26: he chose "public now" each time).**

Sources saved in `research/ops/`.

---

## 11.1 Before upload: what must already be true

A video enters this file only when all of these are true:

1. `FACT_CHECK.md` says PASS for Gate B (rule file 01).
2. The review gate says PASS (rule file 12): `projects/<slug>/HUMAN_REVIEW.md`.
3. `tools/compliance.py`, `tools/uniqueness.py`, QA and the source-mix check pass.
4. `research/cycle/PAUSED` does not exist, or the owner asked for this upload himself.
5. Greenroom's `approvals.json` does not show this video as `posted`, `publishing`, `scheduled` or `rejected`. **Never upload a video twice.**
6. When Greenroom runs the step (`GREENROOM_RUN` is set), this step uploads nothing. Greenroom uploads approved videos itself.

## 11.2 Upload checklist (long video)

Everything comes from `output/UPLOAD_LONG_<slug>.txt` and `.json`. Nothing is typed from memory.

| # | Step | Rule | Source |
|---|---|---|---|
| 11.2.1 | File | The long video at 3840x2160 when the Mac can render it (else 1920x1080 at 12 Mbps or more), final mix -14 LUFS. The file the owner watched, byte for byte; "post it now" never means a newer render. `tools/upload_check.py projects/<slug>` has no FAIL. | OURS; rulebook items 33, 38 |
| 11.2.2 | Visibility | **What the owner chose for this video.** Private when he has not answered. | [Schedule video publish time](https://support.google.com/youtube/answer/1270709) |
| 11.2.3 | Title | From the upload file. | `docs/rules/03_TITLE_AND_THUMBNAIL.md` |
| 11.2.4 | Description | From the upload file (rule file 08). Check it is 5,000 characters or fewer after pasting, and that chapters show as links. | rule file 08 |
| 11.2.5 | Thumbnail | `thumbnail_long.jpg` (Greenroom sends it as a JPEG), 1280x720 or larger, 16:9, under 2 MB. | [Custom thumbnails](https://support.google.com/youtube/answer/72431) |
| 11.2.6 | Playlist | The bucket's playlist. | rule file 08 |
| 11.2.7 | Audience | Not made for kids. | [Made for kids](https://support.google.com/youtube/answer/9528076) |
| 11.2.8 | Altered content | As the SETTINGS line says, with its reason. | [GenAI disclosure](https://support.google.com/youtube/answer/14328491) |
| 11.2.9 | Tags, category, language, licence, comments | As the SETTINGS line says. | rule file 08 |
| 11.2.10 | Captions | Upload `LONG_<slug>.srt`, "With timing". | [Subtitles and captions](https://support.google.com/youtube/answer/2734796) |
| 11.2.11 | End screen and cards | Set as listed in the upload file. Check the elements do not cover text on the end card. | [End screens](https://support.google.com/youtube/answer/6388789) |
| 11.2.12 | Checks | Wait for Studio's own "Checks" to finish (copyright and ad suitability). Write the result in `projects/<slug>/POSTED.md`. A claim found here is handled by 11.8 before the video goes public. | [Copyright claims](https://support.google.com/youtube/answer/6013276) |
| 11.2.13 | Watch it on YouTube | Open the live page signed out (or play the private upload): first 30 s, one chapter change, the end. Note the top quality offered; 4K can take an hour or more to process. Sound present, captions in sync, chapters right, thumbnail sharp. On a phone if possible. | OURS |
| 11.2.14 | Schedule | Only now: set the publish date and time (11.3). | [Schedule video publish time](https://support.google.com/youtube/answer/1270709) |
| 11.2.15 | A/B test | If the channel has it: add the 2 other title and thumbnail combinations (11.5). It cannot be set while the video is private; set it right after it goes public. | [A/B testing](https://support.google.com/youtube/answer/13861714) |
| 11.2.16 | Log | Append to `research/cycle/log.md` and `projects/<slug>/POSTED.md`: video address, time scheduled, settings used. Set `posted = true` in the cycle state. | `docs/CYCLE.md` |

Uploading private and publishing later does not hurt the video: YouTube says what matters is how viewers respond once it is public. [Performance FAQ](https://support.google.com/youtube/answer/141805).

Reels: not in use. Shorts were taken out of the workflow on 2026-12-26 (owner); the old rules are in `(archived, not in this repo) `.

After posting: the languages step (`docs/RULEBOOK.md` item 39) and `projects/<slug>/POSTED.md`. No comment is posted unless the owner says so.

Technical note: an upload through the API from an un-audited Google project stays private until the owner publishes or schedules it in Studio (`/upload-video`). So the schedule step is the owner's, or Greenroom's, until the project is audited.

## 11.3 Choosing the posting time

What YouTube says: "Publish time is not known to impact a video's long-term performance." Publishing when the audience is most active "can be beneficial for early viewership". The report "When your viewers are on YouTube" shows when the channel's viewers were online in the last 28 days. [Performance FAQ](https://support.google.com/youtube/answer/141805); [Understand your audience](https://support.google.com/youtube/answer/9314416).

So the time matters a little, for the first hours. It is chosen from our own numbers, not from "best time to post" articles.

| Stage | Method |
|---|---|
| **Stage 0: no data** (fewer than 5 long videos, or the report is empty) | Use the slot in the channel file (`schedule.slot_note`). Day is the cycle's POST day. Do not change it video to video. |
| **Stage 1: the report exists** | Open Analytics, Audience, "When your viewers are on YouTube". Find the darkest block on the POST day. Publish 1 to 2 hours before that block starts, so the video is processed, indexed and already has its first comments when most viewers arrive. Write the block and the chosen time in `research/feedback/posting_time.md`. |
| **Stage 2: 10 or more long videos with 7 days of data each** | `tools/kpi_engine.py times` compares first-24-hour views (as a share of each video's 7-day views) across the slots used. Change the slot only if one slot beats the current one on 4 or more videos and the gap is over 20%. Change one thing: the hour or the day, never both. |

Rules:

1. Review the slot every 28 days, not more often. The report is a 28-day window.
2. Times are written in UTC and in US Eastern in the upload file.
3. Never delay a ready, checked video more than 24 hours to chase a better hour.
4. Never publish between two checks of a breaking story: if the story changed in the last 24 hours, Gate B runs again first.
5. Upload frequency is not tied to growth. YouTube found no link between time between uploads and view growth. A skipped cycle because a video was not ready is the right call. [Performance FAQ](https://support.google.com/youtube/answer/141805)

## 11.4 The watch list: first 24 and 48 hours

Retention data takes 1 to 2 days to appear. [Audience retention](https://support.google.com/youtube/answer/9314415). So the first day is mostly about clicks and comments.

| When | Look at | Act if |
|---|---|---|
| +10 min | Video plays. Thumbnail, chapters, captions, end screen show. Video language, subtitles and end screen are set. A pinned comment only if the owner asked for one. | Anything missing: fix at once. |
| +1 h, +3 h | Comments: questions, error reports, abuse (rule file 10). Any claim or restriction notice in Studio. | An error report: rule 1.9. A claim: 11.8. A yellow icon (limited ads): tell the owner; request review only if he says so. |
| +6 h, +12 h | Impressions, click-through rate, average view duration, traffic sources. Write them down. Do not act on them yet. | Nothing. Early numbers swing. |
| +24 h | Impressions and click-through on Home and Suggested (YouTube advises judging click-through there in the first 24 hours, on videos with above-average impressions). Comments summary. A/B test status. | See 11.6 for when a change is allowed. |
| +48 h | Retention: the share still watching at 30 s ("intro"), the dips and spikes, average percentage viewed. Compare with the channel's last 10 videos of similar length ("typical retention"). | Write each dip's time code and what was on screen into `research/feedback/<date>.md`. These become fixes for the next video, not edits to this one. |
| +7 days | Full table: impressions, click-through, average view duration, average percentage viewed, intro retention, subscribers gained, comments, likes; (reels: not in use). | Update `config/playbook.md` learned rules through `tools/growth_lab.py`. |

Source for the first-24-hour click-through advice: [Thumbnail and title tips](https://support.google.com/youtube/answer/12340300).

Rules:

1. One weak video does not penalise the channel. Do not delete, hide or re-upload a slow video. [Good to know about recommendations](https://support.google.com/youtube/answer/16559651)
2. Never re-upload the same video to "restart" it.
3. The published video file is not replaced after posting, except by Studio's own trim, blur or mute tools for a correction or a claim.
4. The 6-hour FEEDBACK run in `docs/CYCLE.md` does the reading. This table tells it what to read.

## 11.5 A/B thumbnails and titles ("Test and compare")

Facts from YouTube: up to 3 titles and thumbnails. The winner is the one with the highest **watch time share**, not the most clicks. A test takes a few days to 2 weeks. Changing the title or thumbnail by hand stops the test. Not available for Shorts, private videos, or videos made for kids. Needs advanced features. Options that are too alike make the test run long. Thumbnails under 1280x720 lower the quality of all options. If there is no clear winner, the first option uploaded stays. [A/B test titles and thumbnails](https://support.google.com/youtube/answer/13861714).

| # | Rule |
|---|---|
| 11.5.1 | If the channel has the feature: every long video runs one test, set right after the video goes public. |
| 11.5.2 | Option 1 (uploaded first) is the review gate's top-scored package. It is what stays if the test is inconclusive. |
| 11.5.3 | Options 2 and 3 are the other two thumbnail designs from `docs/rules/03_TITLE_AND_THUMBNAIL.md`. They differ clearly in layout and dominant colour. All three passed the fairness rule and Gate B. |
| 11.5.4 | Test thumbnails only on the first 5 videos. After that, test title and thumbnail together when the review gate scored two packages within 0.5 of each other. |
| 11.5.5 | During a test, nobody changes the title or thumbnail by hand, unless a correction demands it. |
| 11.5.6 | When the test ends, write the result (winner, performed the same, or inconclusive, and the watch time shares) in `research/packaging/ab_results.md`. A real winner's traits feed the next video's packaging. Two "performed the same" results in a row mean the options were too alike. |
| 11.5.7 | If the feature is not available, skip the test. Do not swap thumbnails by hand to imitate one. |

Setting up the test is done in Studio. It is an owner step unless Greenroom can do it.

## 11.6 Changing a title or thumbnail after posting

What YouTube says: changing a title or thumbnail can shift performance, because viewers respond differently, not because of the change itself. "Don't change what's working." A change is advised when a video has a lower click-through rate and fewer impressions than usual. If a change does not help, the topic may simply appeal to fewer people. [Good to know about recommendations](https://support.google.com/youtube/answer/16559651); [Performance FAQ](https://support.google.com/youtube/answer/141805).

| # | Rule |
|---|---|
| 11.6.1 | **Wait.** No change before 48 hours and before 1,000 impressions, whichever comes later. While the channel is small and a video has not reached 1,000 impressions in 7 days, treat day 7 as the decision point. |
| 11.6.2 | **Only when both are true:** click-through on Home and Suggested is below 70% of the channel's median for its last 10 long videos, and impressions at the same age are below the channel's median. With fewer than 5 earlier videos there is no median: do not change anything unless an A/B test names a winner. |
| 11.6.3 | **Never while an A/B test runs.** Let the test finish. |
| 11.6.4 | **Change one thing.** The thumbnail first (use the next-best design that already passed the review gate). Leave the title. |
| 11.6.5 | **Measure again** after 72 hours and 1,000 new impressions. If click-through rose and average view duration did not fall, keep it. If average view duration fell by over 10%, the new package over-promises: go back. |
| 11.6.6 | **Then, once only,** the title may be changed by the same test. At most 2 changes per video in its first 30 days. |
| 11.6.7 | Every new title or thumbnail passes the fairness rule and Gate B before it goes live. No exception for speed. |
| 11.6.8 | A change made for a **correction** ignores the waiting rules: it is made the same day. |
| 11.6.9 | Log each change in `projects/<slug>/POSTED.md`: date, what changed, the numbers before and after. |
| 11.6.10 | Changing a public title or thumbnail is a public change. It needs the owner, or his standing approval for this exact rule. |

## 11.7 The cycle

The schedule is `docs/CYCLE.md`. For Your Channel:

| Day | Step | What this file adds |
|---|---|---|
| Sun, Thu | MAKE | Rulebook sections 01 to 07. |
| Mon, Fri | REVIEW | The review gate (rule file 12) runs at the end of REVIEW. No PASS, no upload package. Then Gate B, then description and metadata (rule file 08). |
| Wed, Sun | POST | 11.1 and 11.2. Then the languages step (rulebook item 39). No reels. |
| every 6 h | FEEDBACK | 11.4, rule file 10. |

One long video per cycle for this channel; no reels since 2026-12-26. If a gate fails and cannot be fixed in two rounds, the video misses its POST day. It is not posted in a weaker state. The next POST day takes it, and the next MAKE is skipped or shortened so that two long videos never go out within 48 hours.

## 11.8 Copyright claims on the short news excerpts

The owner accepted on 2026-12-23 that short, unlicensed TV news excerpts may be used inside commentary, knowing a broadcaster can claim them. The limits are in `config/channels/your-channel.json` `news_rules` (10 s or less each, 15 s hard limit, under about 20% of running time, source and date on screen, banner kept, our narration before and after, logged with time codes in `sources.md`).

Facts from YouTube:

- A Content ID **claim** can block, monetise or track a video, sometimes by country. Claims "usually don't impact your channel". [Copyright claims](https://support.google.com/youtube/answer/6013276)
- A **takedown** removes the video and gives a copyright **strike**. Three strikes in 90 days can end the channel. A strike expires after 90 days if Copyright School is completed. [Copyright strikes](https://support.google.com/youtube/answer/2814000)
- A claim can be **disputed** for a valid reason such as fair use. The claimant has 30 days. They can release it, reinstate it, or answer with a takedown, which brings a strike. [Dispute a claim](https://support.google.com/youtube/answer/2797454)
- Claimed content can be removed without re-uploading: trim, mute or replace in Studio. Doing so clears the claim. [Copyright claims](https://support.google.com/youtube/answer/6013276)
- Fair use is judged on four factors: purpose (new meaning, commentary), the nature of the work, the amount used, and the effect on the market. Giving credit or adding a disclaimer does not by itself make a use fair. [Fair use on YouTube](https://support.google.com/youtube/answer/9783148)
- A Short over one minute with any active claim is blocked everywhere. [Three-minute Shorts](https://support.google.com/youtube/answer/15424877)

What we do:

| Situation | Action | Who |
|---|---|---|
| Before upload | Each excerpt: as short as the point needs, starts after any theme music, narration before and after, time codes logged. Prefer official and public-domain footage of the same moment when it exists. | assistant |
| Claim found in "Checks" while private, policy "track" or "monetise" | Note it. The video may go public. Tell the owner in the report: which excerpt, which claimant, what the claim does. | assistant notes, owner informed |
| Claim that **blocks** the video (anywhere in the main audience countries) | Do not publish. Trim or replace that excerpt with the headline or an official source, re-render, re-check, re-upload as a new private file. | assistant fixes; owner approves the new upload |
| Claim arrives after the video is public, "track" or "monetise" | Leave the video up. Log it in `projects/<slug>/CLAIMS.md`. Mark the outlet and programme in `research/claims_log.md` so the next video uses that source more carefully or not at all. | assistant |
| Claim blocks a public video | Use Studio's trim on the claimed segment (this clears the claim and keeps the video's address and numbers). Tell the owner the same day. | owner, or assistant with his yes |
| Whether to **dispute** a claim | **Owner only, every time.** Default advice: do not dispute a broadcaster's claim on its own footage; trim it. A dispute that is rejected can turn into a takedown and a strike. Dispute only a false match (our own music, a public-domain clip), with the saved licence or source as proof. | owner |
| A takedown notice or a strike | Stop all uploads. Tell the owner at once. He completes Copyright School. Every other video using that broadcaster is reviewed, and its excerpts are trimmed if he says so. No counter-notification without legal advice. | owner |
| Two claims from the same broadcaster | That broadcaster is added to a "do not use" list in the channel file's notes. | assistant proposes, owner confirms |
| Reels | Not in use: Shorts were taken out of the workflow on 2026-12-26 (owner). Old rules: `(archived, not in this repo) `. | none |

Never: re-upload to dodge a claim, alter a clip (flip, pitch, crop the banner) to avoid detection, or write "no copyright intended" as if it helped.

## 11.9 Things that go to the owner the same day

1. Any takedown, strike, legal letter, privacy complaint or message from a person or company named in a video.
2. A confirmed error that harms a person or is the main claim (the video is set private first if the standing approval allows, else he is told at once).
3. A blocked video.
4. A "limited or no ads" mark, an age restriction, or any Community Guidelines warning.
5. Doxxing or threats in comments.
6. A sign that someone has worked out who he is.

## 11.10 Steps only the owner can do

One time:

1. Verify the channel (phone, then ID or video) so that advanced features are on: A/B testing, pinned comments, clickable links, Content ID appeals. Check under Settings, Channel, Feature eligibility. [Feature access](https://support.google.com/youtube/answer/9890437)
2. Sign in for uploads: the Google sign-in in `secrets/` (`tools/upload_youtube.py` explains it). Renew it when it expires.
3. Upload the avatar, banner and video watermark from `channel_art/your-channel/`.
4. Set comment defaults (rule file 10, part 10.1) and the upload defaults (category, language, not made for kids).
5. Create the playlists named in the channel file.
6. Decide the standing approvals (rule file 10, part 10.9; this file, 11.6.10).
7. Listen once to the voice and the music (rule files 05 and 06).
8. Record or re-record the voice reference when asked.

Every video (unless Greenroom does it or a standing approval covers it):

9. Say "post it", or approve it in Greenroom. Without `auto_publish` an API upload stays private until he publishes or schedules it.
10. Set the end screen, cards and the A/B test in Studio.
11. (Not in use: no reels since 2026-12-26.)
12. Post and pin the pinned comment (until the standing approval exists).
13. Approve drafted replies, community posts and any title or thumbnail change.
14. Decide every copyright dispute. Complete Copyright School if ever needed.
15. Approve any red (sensitive) topic before it is made.
16. Choose the topic when he wants to; otherwise the table's top pick stands.

Never the assistant: typing a password, creating an account, accepting terms, filing a dispute, answering a legal message, changing channel-level settings.

---

## Pass or fail checklist

Before scheduling:

- [ ] Gate B PASS, review gate PASS, compliance and uniqueness pass.
- [ ] Not already uploaded (Greenroom `approvals.json` checked). Not paused.
- [ ] Uploaded private from the exact reviewed file.
- [ ] Title, description, thumbnail, playlist, tags, category, language as in the upload file.
- [ ] Not made for kids. Altered content answered.
- [ ] Captions uploaded. End screen and cards set.
- [ ] Studio "Checks" finished; result logged; no blocking claim.
- [ ] Private upload watched on YouTube: opening, one chapter change, ending.
- [ ] Time chosen by 11.3 and written in UTC and Eastern.
- [ ] The owner said post, or the cycle's POST step and `auto_publish` allow it.

After it is public:

- [ ] +10 min check done. Pinned comment up.
- [ ] A/B test set (if available).
- [ ] Languages step done or listed as left (rulebook item 39). No reels.
- [ ] Watch list followed at 1, 3, 6, 12, 24 and 48 h and at 7 days, numbers saved.
- [ ] No title or thumbnail change outside 11.6.
- [ ] Every claim logged and handled by 11.8. No dispute filed by the assistant.

Any unticked box is a fail.

## Related video on Shorts: one loop (owner, 2026-12-25)

**Not in use: Shorts were taken out of the workflow on 2026-12-26 (owner). Old rules: `(archived, not in this repo) `. The loop already set on the posted Shorts is left as it is; the text below is kept as the record of how it was set.**

Recorded from the project thread: the owner asked that all reels go in a loop, each one related to another.

1. In YouTube Studio every Short's **Related video** field points to the next Short, and the last points back to the first, so the Shorts form one loop.
2. Loop as set on 25 Dec 2026: tdNPAOqH72k, z-tH58rLiNk, 25jgWGrxzo8, UyKii-_IBkM, 3HmCXVzS1Nc, Cc0gLEIAaE4, r4KLJaGxl_M, ODo9ttTZxxk, back to tdNPAOqH72k.
3. A new Short is inserted into the loop: the Short before it points to the new one, and the new one points to the Short that followed. Two fields change per insert.
4. Every Short's upload sheet names its exact Related video (the id it points to) and which existing Short must be changed to point to it.
5. Cost of this choice: a Short no longer links to its long video through this field. The long video is reached from a Short only through the pinned comment, the description text or the channel page, so those must carry the link.
6. The field is set by hand in Studio (Greenroom does not set it). Reopen each changed Short and confirm the value saved.
