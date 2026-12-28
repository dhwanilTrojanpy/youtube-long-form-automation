# Your Channel: the rulebook

Written 2026-12-23. **This is the master file. Read it first.** It is one numbered procedure for every Your Channel video, from the topic radar to 48 hours after posting. Each step names the rule that governs it, the tool or skill that does it, the gate that must pass, and the file it leaves behind.

The owner asked for this to be final: rules for every section, followed the same way every time, so the system can run without him checking. Change a rule only when he asks, or when real viewer numbers show a rule is wrong (write the evidence beside the change).

Plain principle behind every section: **show the real thing, tell it fairly, make it worth a stranger's time, and never look or sound like the last video.**

---

## The rule files

**Before any section: `docs/rules/00_YOUTUBE_PLATFORM_RULES.md`.** What YouTube itself requires and forbids, for every department, with the gate for each rule. It is read first and it beats every creative rule below (owner, 2026-12-23). Only the fairness rule is stricter.

| Section | What it covers | Rule file |
|---|---|---|
| 00 | YouTube platform rules: what gets a video removed, a channel struck or monetization refused | `docs/rules/00_YOUTUBE_PLATFORM_RULES.md` |
| 01 | Research, topic choice, sources, fact-check gates, corrections | `docs/rules/01_RESEARCH.md` |
| 02 | Storytelling, the three video kinds, say-then-show, endings | `docs/rules/02_STORYTELLING.md` |
| 03 | Title and thumbnail, how YouTube recommends | `docs/rules/03_TITLE_AND_THUMBNAIL.md` |
| 04 | Design, animation and editing | `docs/rules/04_DESIGN.md` (rules), `docs/rules/04_BUILD.md` (tools and scene kinds), `docs/rules/04_STYLE.md` (house style and measured targets) |
| 05 | Voice | `docs/rules/05_VOICE.md`, `config/pronunciation.json` |
| 06 | Music and sound | `docs/rules/06_MUSIC_AND_SOUND.md`, `assets/music/library/INDEX.md` |
| 07 | Trailer opening, the "pieces come together" title, the ending | `docs/rules/02_STORYTELLING.md` parts 6 and 8, `docs/rules/04_DESIGN.md` |
| 08 | Description and metadata | `docs/rules/08_DESCRIPTION_AND_METADATA.md` |
| 09 | Reels: not in use. Shorts were taken out of the workflow on 2026-12-26 (owner). | archived in `(archived, not in this repo) ` |
| 10 | Comments and community | `docs/rules/10_COMMENTS_AND_COMMUNITY.md` |
| 11 | Publishing and schedule | `docs/rules/11_PUBLISHING_AND_SCHEDULE.md`, `docs/CYCLE.md` |
| 12 | Review gate | `docs/rules/12_REVIEW_GATE.md`, skill `/human-review` |

Also read: `config/channels/your-channel.json` (the channel's settings and the owner's news rules), `video_reference/STYLE_GUIDE.md`, `trailer_reference/TRAILER_BRIEF.md`, `dont_like_videos/AVOID_BRIEF.md`. Research behind the rules: `research/ops/INDEX.md`, `research/story/`, `research/packaging/`.

**If two files disagree:** the fairness rule beats everything. Then the owner's latest dated word. Then this order: the section's own rule file, `02_STORYTELLING.md` (story), `04_DESIGN.md` (look), `04_STYLE.md`, `config/playbook.md`, older text in README.

---

## Four rules above all sections

**Trend first (read before the four).** `docs/TREND_FIRST.md`: every choice of topic, opening, title, thumbnail, tags or post starts from what is trending on YouTube now, then finds this channel's angle on it.


### A. The fairness rule (absolute)

**No topic, title, thumbnail, line, picture pairing, music choice, description or comment may read as an accusation, or claim more than the record shows.**

- Wrongdoing appears only as a conviction, an official finding, or "alleged / accused / charged" with who says so, plus the outcome and the person's own reply.
- No motive or private thought stated as fact. No guilt by picture, by music or by question.
- No private person named, shown or hinted at.
- No real person made to say or do what they did not.
- A reported claim never goes in a title or on a thumbnail.
- When unsure, cut it. A story that only works by hinting is not made.

This rule beats every study, every click principle and every deadline. Details: rule file 01 part 1.4, `03_TITLE_AND_THUMBNAIL.md` part 7, `/fact-check-story` part 3.

### B. The variety rule (owner, 2026-12-23: "different for each and every video... just keep the logo and watermark the same")

Every video differs from the others. For each new video choose, and write at the top of `EDIT_PLAN.md`:

| What changes every video | Where it is chosen |
|---|---|
| Colour theme (paper tone and two accent colours, taken from the story) | `tools/longform.py look projects/<slug>`, `docs/rules/04_DESIGN.md` |
| Paper and desk texture | same |
| Highlight style (marker, underline, box, tape and so on) | same |
| Transition (the one signature handover) | same |
| Chapter-card mix (which card forms, in which order) | same |
| Title animation form (how the pieces come together) and ending animation form | same; section 07 |
| Caption style and end-card layout | same |
| Music styles and their order, opening cue seed | rule file 06 parts 6.2 to 6.4 |
| Video kind (Full Story, Case, Profile) | `02_STORYTELLING.md` part 5 |
| Thumbnail layout, dominant colour, word shape | `03_TITLE_AND_THUMBNAIL.md` part 4 |
| Hook, title shape, chapter names, button lines, refrain, closing question, the ask | `02_STORYTELLING.md`; `research/longform_lines_used.md` |
| Every picture, clip and drawn graphic | "Nothing repeated" in `docs/CYCLE.md` |

**What never changes:** the channel logo, the watermark, the channel name and tagline, the narrator's voice, the honesty marks (source and date lines), and the fairness rule.

**The test:** two videos in a row never share a combination. No single item above is the same as in the last video, and the whole combination is never the same as in any earlier video. The ledger is `research/longform_themes_used.md` (looks), `research/longform_music_used.md` (music), `video_kinds.history` in the channel file (kinds), `research/longform_lines_used.md` (lines). The build adds a row to each. If a check cannot tell, view the last video's frames side by side. When in doubt, change it.

Why it is more than taste: YouTube does not monetise channels whose videos look made from a template or feel interchangeable ([monetisation policies](https://support.google.com/youtube/answer/1311392)).

### C. Standing limits

1. **No AI pictures or AI clips.** None. Where no camera was present: a map, a document, a quote card or a small flat diagram.
2. **Nothing from the reference folders is reused.** `video_reference/`, `trailer_reference/`, `video_samples/`, `dont_like_videos/` are study material: no footage, picture, music, voice, wording, title or artwork from them. Competitor thumbnails used on the review shelf are study material too.
3. **Sources of material:** official and public-domain first, then free-licence (with credit), then our own graphics. Plus short, labelled TV news excerpts under the owner's limits (10 s or less each, 15 s hard limit, under about 20% of running time, source and date on screen, banner kept, inside our narration, logged). No news-agency still photos. No AI faces.
4. **Everything fetched is kept** in `projects/<slug>/reference/` with `INDEX.md`. Never uploaded.
5. **Nothing is uploaded** without the owner's say for that video or the POST step of `docs/CYCLE.md`. Visibility is asked for each video (public, private or scheduled) and his answer is used; with no answer the upload is private. Never upload a video twice.
6. **Nothing is posted or replied in public** by an assistant without the owner's standing approval (rule file 10 part 10.9).
7. **The channel is anonymous.** Nothing anywhere names or hints at the owner. His voice files never leave this Mac.
8. **No keys or passwords in chat.** No sign-ins, no account creation, no bot-check or paywall bypass by an assistant.
9. **Paused means paused.** `research/cycle/PAUSED` stops the automatic cycle. A channel file with `"paused": true` is skipped. No Your Channel video is built unless `docs/LONGFORM_BUILD_STATUS.md` says READY.
10. **One heavy job at a time** on this Mac, under `tools/supervisor.py`.

### D. Nobody on the build can hear

Voice and music are gated by transcripts and measurements. Reports say "not yet heard by a person" until the owner has listened. His ears are the last check on sound.

---

## The procedure

Use `.venv/bin/python` for every tool. A step whose gate fails is fixed and run again; it is never skipped. Each step appends one line to `research/cycle/log.md`.

### 01 Research

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 1 | Check for pauses and policy changes. | Limits C9; `docs/CYCLE.md` | `/policy-watch` (`tools/policy_watch.py`) | Not paused. No rule change blocks the format. | `research/policy/policy_<date>.md` |
| 2 | Read Greenroom's outbox: approvals, the owner's notes, workflow switches. | `docs/CYCLE.md` "Rules for every step" | read the dashboard's outbox files | Notes that apply to all videos are copied into `config/playbook.md`. | log line |
| 3 | Topic radar: 6 to 10 candidates across the four buckets. | 01 part 1.1 | `/news-desk`, `tools/news_radar.py --youtube`, `tools/deep_research.py trending`, `tools/topic_check.py`, `tools/angle_finder.py` | Table has all seven columns. | `research/topics/longform_<date>.md` |
| 4 | Apply the seven topic tests. Choose the video kind. | 01 parts 1.2, 1.3; `02_STORYTELLING.md` part 5 | `/longform-story` topic step, `tools/uniqueness.py --search` | All seven tests yes. Angle PASS. Kind differs from the last video (or reason written). The owner picks, or the top passing score is taken. Red topics need his yes. | `projects/<slug>/TOPIC.md` |
| 5 | Collect sources, primary first. Save everything. Grade each source. | 01 parts 1.5, 1.6 | `tools/capture_page.py`, `tools/pdf_page.py`, `tools/footage.py`, `tools/media.py` | 5 or more primary sources saved. Every item has a line with licence. No claim rests on grade C or D. | `projects/<slug>/reference/` + `INDEX.md`, `sources.md` |
| 6 | For each named living person: status from the record, outcome, their reply. | 01 part 1.4 | research, saved in `reference/` | Each person has all three, or "has not responded publicly". No private person. | a "People" table in `TOPIC.md` |
| 7 | List every recording we hold of the people in the story. | `02_STORYTELLING.md` part 4 | transcripts with faster-whisper into `reference/video/` | Enough for the kind's say-then-show target (Profile: 8 or more clips of the person). | clip list in `TOPIC.md` |

### 02 Storytelling

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 8 | Write the central question (12 words or fewer) and the ending first. | `02_STORYTELLING.md` part 9 steps 2, 3; part 8 | `/longform-story` script step | Ending answers the question in its own words. | top of `SCRIPT.md` |
| 9 | Beat sheet with BUT or SO between beats; loops and re-hooks marked; say-then-show places marked. | `02_STORYTELLING.md` R4, R5, R7, part 4, part 5 (the kind's table) | `/longform-story` | Structure matches the kind. Say-then-show count meets the kind's target. | beat sheet in `SCRIPT.md` |
| 10 | Write the body lines. Run the line checklist and the weak-pattern list. Read it aloud once. | `02_STORYTELLING.md` parts 1 to 3; `04_STYLE.md` part A (devices, the speaker) | `/longform-story` | Checklist passes. New button lines and refrain are not in `research/longform_lines_used.md`. | `SCRIPT.md`, `script.json` |
| 11 | Write every ask line (like, share, subscribe) for the ending. Reel scripts are no longer written: Shorts were taken out of the workflow on 2026-12-26 (owner). | `02_STORYTELLING.md` part 8 | `/longform-story` | The ask is specific to this story. | ask lines in `script.json` |

### 07 Trailer opening, title, ending (written now, built in section 04)

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 12 | Write the trailer opening last, from the finished beat sheet. | `02_STORYTELLING.md` part 6; `trailer_reference/TRAILER_BRIEF.md` | `/longform-story`; engine chosen for `tools/longform_opening.py` (A, C, D, E or case) | Length fits the kind (45 to 100 s). Most lines 3 to 8 words, none over 12. Narrator under half the time. 5 to 7 flashes, each pointing at a real later scene. One central question. No greeting, no ask. Engine differs from the last video. | opening scenes in `script.json` |
| 13 | Choose the title animation form ("pieces come together") and the ending form for this video. | `04_DESIGN.md` (title and ending sections); variety rule B | `tools/longform.py look` | Not the form used in the last video. The title art is the thumbnail art. | top of `EDIT_PLAN.md` |

### 01 again: Gate A

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 14 | Fact-check and fairness check, before any voice is made. Long script, title candidates, thumbnail words. | 01 parts 1.7, 1.8 | `/fact-check-story` (a fresh agent) | **Gate A: PASS.** Zero WRONG, zero NOT FOUND, every attribution present, every fairness item passes. BLOCK stops the video. | `FACT_CHECK.md` |

### 03 Title and thumbnail

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 15 | Write title candidates; design three thumbnails that differ in layout and dominant colour. | `03_TITLE_AND_THUMBNAIL.md` parts 4, 5, 6 | `/longform-story` packaging step, `tools/thumb_studio.py make`, `tools/thumb_compose.py` | The checklist in `03_TITLE_AND_THUMBNAIL.md` part 9. Fairness rule part 7. Layout, colour and word shape differ from the last 3 videos. Viewed at phone size. | `PACKAGING.md`, `output/thumbnail_A/B/C.png`, `output/title_card_art.png` |

### 04 Design, animation and editing

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 16 | Pick this video's look. | Variety rule B; `04_DESIGN.md` | `tools/longform.py look projects/<slug>` | No item shared with the last video; combination never used before. | `look` in `script.json`; row in `research/longform_themes_used.md` |
| 17 | Write the edit plan: for each scene the kind of visual, the real item, placement, what arrives when, the source line. | `04_DESIGN.md`; `04_BUILD.md` (scene kinds); `04_STYLE.md` part C | `/longform-story` edit step | Every claim has real material. Every clip, headline, page and quote has source and date. Placement follows the design grid and safe areas. | `EDIT_PLAN.md`, visuals in `script.json` |
| 18 | Check the plan's source mix before any voice is made. | `04_STYLE.md` part C | `tools/source_mix.py projects/<slug> --planned` | Real 45 to 55%, documents 10 to 15%, made graphics 25 to 35%, AI 0. Never 12 s without real material. Never 4 s with nothing new. | `output/SOURCE_MIX_plan.json` |
| 19 | View test stills of every scene kind in this video's look. | `04_DESIGN.md` | `tools/anim_compare.py stills` | Text readable, nothing cut off or overlapping, pictures placed right, colours on theme, logo and watermark right. | stills in `work/` |

### 05 Voice

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 20 | Write the voice sheet. | 05 parts 5.2, 5.3 | `/longform-story` voice step | A row per scene from the scene-type table. | `VOICE.md`, fields in `narration.json` |
| 21 | Add every name and term to the pronunciation list. Convert numbers, dates and abbreviations to spoken form. | 05 parts 5.4, 5.5 | edit `config/pronunciation.json`; project script | Every name has an entry. No symbols or digits go to the voice. | updated list; spoken text in `narration.json` |
| 22 | Make the narration in the narrator voice set for this video (default: the made-up soft voice `cb:nc_S1`, item 32 below; never a copy of a real person's voice), sentence by sentence. Transcribe and compare each sentence. Re-speak failures (3 tries), then flag. | 05 parts 5.1, 5.5, 5.6 | `tools/tts.py` (`narrate_sheet`) with `voice_for_this_video`; faster-whisper check | Word error rate 8% or less per sentence. No flag on a name, number or legal word. Stem at -18 LUFS. | narration audio in `work/`, `work/VOICE_CHECK.json`, `work/VOICE_FLAGS.md` |
| 23 | Read the voice numbers. | 05 part 5.2 | `tools/tts.py voice_report` (inside `tools/longform.py`) | Talking speed 170 to 190. Body voice-free 4 to 9 s a minute. Opening voice-free 40% or more. Longest run 45 s or less. | `voice` block in `output/LONGFORM_CHECKS.json` |

### 06 Music and sound

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 24 | Write the music plan: style per chapter, intensity, seed, source; the opening cue. | 06 parts 6.1 to 6.4 | `tools/music.py longform_tense_plan`; `assets/music/library/INDEX.md` | Fits the kind. No two neighbours share a style. Not the last video's order. No menacing cue under an accused person. | top of `EDIT_PLAN.md`; `research/longform_music_used.md` |
| 25 | Make the cues, place the effects, set the levels. | 06 parts 6.5 to 6.7 | `tools/music.py` (`longform_tense`, `longform_opening`, `sting`), `tools/sfx.py`, mix in `tools/longform.py` | Levels as 6.5. Effects on arriving elements. Clip speech unaltered. | stems in `work/` |
| 26 | Log every library track and write its credit line. | 06 part 6.8 | edit `assets/music/library/USAGE_LOG.md` | A log line and a credit line per track. | usage log; credit lines for the description |

### 04 and 07: build

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 27 | Build the long video: trailer opening, title coming together, body, ending and end card. | `04_DESIGN.md`; `04_BUILD.md`; `02_STORYTELLING.md` parts 6, 8 | `/make-video` (`tools/make_video.py projects/<slug> --only long` via `tools/supervisor.py`; engine `tools/longform.py`, `tools/longform_opening.py`, `tools/longform_render.py`) | The build's own stops: voice numbers, source mix, missing source line, fact check. First word at 0.0 s over a real picture. Title late. 1 to 2 s of true silence after it. End card holds 8 to 15 s. | `output/LONG_<slug>.mp4`, `.srt`, `CHAPTERS.txt`, `LONGFORM_CHECKS.json`, `SOURCE_MIX.json` |
| 28 | (Not in use.) Reels are no longer built: Shorts were taken out of the workflow on 2026-12-26 (owner). `tools/longform_shorts.py` is kept but not called. | `(archived, not in this repo) ` | none | none | none |
| 29 | Measure the sound. | 06 part 6.10 | audio measurement in `tools/longform.py`, `tools/qa.py` | Every number inside its range, or a named exception. | `output/AUDIO_REPORT.json` (or the audio block of `LONGFORM_CHECKS.json`) |
| 30 | Technical and policy checks. | `04_BUILD.md` part 5; `docs/CYCLE.md` "Nothing repeated" | `tools/compliance.py`, `tools/qa.py`, `tools/uniqueness.py`, `tools/source_mix.py` | All pass. | `output/COMPLIANCE_long.json`, `QA_REPORT.json`, `UNIQUENESS_long.json` |
| 31 | Look at it: a frame every 2.5 s; then study our own render against the disliked style. | `dont_like_videos/AVOID_BRIEF.md` section E | `/study-video` on the render | The 12 checks. Failing check 1, 2, 3 or 4 means replan the pictures. | `REVIEW.md` |
| 32 | Optional advisers: simulated audience panel. | estimates only | `/video-review`, `/audience-swarm` | None. Their numbers are labelled estimates and never gate. | notes in `REVIEW.md` |

### 12 Review gate

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 33 | Build the review pack from finished files only: frames, transcript of the final audio, measurements, the phone-size shelf. | 12 parts 12.3 to 12.6 | `/human-review` step 1 | Pack complete. | `projects/<slug>/review_pack/round<N>/` |
| 34 | A fresh reviewer scores thumbnail, title, first 30 s, trailer, pacing, story, design and ending. | 12 parts 12.7 to 12.9, 12.12 | `/human-review` step 2 (a new agent with the exact brief) | **Review gate: PASS** = weighted 8.0 or higher; thumbnail, title, trailer each 8 or higher; no item under 6; zero blockers. | `HUMAN_REVIEW.md` |
| 35 | If FAIL: apply the fix list, rebuild what changed, re-check changed words, review again with a new reviewer. Two rounds at most. | 12 part 12.10 | builder, `/fact-check-story`, `/human-review` | Second FAIL: stop, miss the POST day, report to the owner. | updated files; `research/feedback/review_scores.md` |

### 01 again: Gate B, then 08 Description and metadata

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 36 | Fact-check the finished files: narration as spoken, every word on screen, captions, title, thumbnail. | 01 part 1.7 | `/fact-check-story` pre-upload pass | **Gate B: PASS.** | `FACT_CHECK.md` (pass 2), `output/SOURCES_BLOCK.txt` |
| 37 | Write the description, chapters, tags, hashtags, settings line, end-screen plan, captions. Sources and licence credits go in the description itself. About 20 to 25 hidden tags in English and the story's own language, exactly 3 hashtags, the AI-voice line (items 37 and 38 below). A pinned comment is drafted only if the owner asks for one. | 08 (template in 8.15) | `tools/make_video.py` writes the upload files; edit to the template; then `tools/upload_check.py projects/<slug>` | The checklist in 08. `tools/upload_check.py` has no FAIL. Description text passes Gate B. Nothing names the owner. | `output/UPLOAD_LONG_<slug>.txt/.json`, `CREDITS_LONG_<slug>.txt` |
| 38 | Hand over: one short report. Set `reviewed = true`. | `docs/CYCLE.md` REVIEW | write the report | Report lists scores, what was not heard by a person, anything for the owner. | `REVIEW.md` summary; `research/cycle/state.json` |

### 11 Publishing

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 39 | Confirm the upload is allowed and has not happened already. | 11 part 11.1; limit C5 | read Greenroom `approvals.json`, `research/cycle/state.json` | The owner said post, or it is the cycle's POST step. Not paused. Not already uploaded. If Greenroom runs the step, upload nothing. | log line |
| 40 | Ask the owner which visibility he wants for this video (public, private or scheduled) and upload with that; with no answer, private. Fill every field from the upload file. Captions, end screen, cards. | 11 part 11.2 | `/upload-video` (`tools/upload_youtube.py`), or Greenroom, or the owner in Studio | Studio "Checks" finished. No blocking claim (else 11.8). Live page checked signed out (item 38). | `projects/<slug>/POSTED.md` |
| 41 | Choose the time and schedule. | 11 part 11.3 | `tools/kpi_engine.py times`; Studio's audience report | Time chosen by the stage method, written in UTC and Eastern. | schedule in `POSTED.md` |
| 42 | When public (+10 min): verify the page signed out; set video language, English subtitles, end screen; read the claims page; note when 4K finishes processing; start the A/B test if available. No comment is posted unless he says so. Then the languages step (item 39). | 11 parts 11.4, 11.5; 10 parts 10.2, 10.9 | owner, or assistant under his recorded standing approval | Test set with the gate's top package as option 1. | `POSTED.md` |

### 09 Reels (not in use)

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 43 | (Not in use.) No reels are posted: Shorts were taken out of the workflow on 2026-12-26 (owner). Shorts already on YouTube and their links are left as they are. | `(archived, not in this repo) ` | none | none | none |

### 10 Comments and community, and the first 48 hours

| # | Step | Rule | Tool or skill | Gate | Produces |
|---|---|---|---|---|---|
| 44 | Watch list at +1, 3, 6, 12, 24 h: comments, claims, notices, first numbers. | 11 part 11.4; 10 part 10.5 | `tools/channel_kpis.py`, `tools/kpi_engine.py` (the 6-hour FEEDBACK step) | Nothing acted on from early numbers. Notices and claims handled by 11.8 and 11.9. | `research/feedback/<date>.md` |
| 45 | Comments: draft or post replies, moderate, handle error reports. | 10 parts 10.3 to 10.9; 01 part 1.9 | assistant at the level the owner approved | No reply reveals the owner, adds a claim or argues. Error reports logged the same day and resolved in 24 hours. Abuse removed, reported, logged, never engaged. | `REPLIES_DRAFT.md`, `CORRECTIONS.md`, `MODERATION.md` in the project |
| 46 | At +24 h: click-through on Home and Suggested; A/B status. Title or thumbnail change only by the rules. | 11 parts 11.5, 11.6 | Studio numbers through `tools/kpi_engine.py analytics` | Wait for 48 h and 1,000 impressions. Both conditions true. Never during a test. One thing changed. | `POSTED.md` |
| 47 | At +48 h: retention. Write each dip's time code and what was on screen. | 11 part 11.4 | `tools/kpi_engine.py`, `tools/growth_lab.py` | Findings become fixes for the next video, not edits to this one. | `research/feedback/<date>.md`, `research/feedback/improvements.md` |
| 48 | Close the video: add its kind, look, music and lines to the ledgers; compare the review gate's scores with the real numbers. | variety rule B; 12 part 12.13 | edit the ledgers | Ledgers updated. | `video_kinds.history`, `research/longform_themes_used.md`, `research/longform_music_used.md`, `research/longform_lines_used.md`, `research/feedback/review_scores.md` |

At 7 days the FEEDBACK step writes the full table (rule file 11 part 11.4) and updates `config/playbook.md`.

### The gates in one list

**Fresh-eyes review gate of v4 (2026-12-23), four fairness and accuracy rules:**
1. **No uninvolved person beside a sensitive claim.** While the voice or the screen talks about a report, an allegation, an investigation or anyone's private life, the picture shows only the subject alone, the document or the report itself, or a building. Every people photo is looked at once at asset time; those showing an identifiable person other than the subject go in `"photos_with_other_people"` in the script. Gate: `tools/bystander_check.py` (in the plan checks). A person the line is actually about is allowed with `"allow_people"` on that scene.
2. **Screen and voice say the same sourced thing.** A number, date or span on screen (a card, a chart, a broadcaster's own banner inside a clip) must match the narration and the source. When a clip's banner shows a different figure (premarket against the close), the clip's label says what that figure is. A card titled with a span ("Ten days") must cover exactly that span.
3. **Source labels carry the right date** for each source named, and a date plate never sits over a picture labelled with another date.
4. **A clip of speech ends on a complete phrase.** Cut on word times from a transcript of the source, then listen to (transcribe) the cut: a name is never cut off.
A figure given once is not given again as if new (`tools/script_delivery.py` D8b); a deliberate callback is marked `"refrain": true` and says it is a callback ("Go back to that first transcript").

**Owner's notes gate (2026-12-23):** no line said twice (D8), no words that run together (D9), every line heard right in the FINAL mix with guard words (`tools/final_listen.py`, rule 5.4c in `docs/rules/05_VOICE.md`), marked words re-spoken with `tools/voice_respeak.py`, no empty slots on the end card (rule 12.5.1a in `docs/rules/04_DESIGN.md`). The delivery report lists doubtful words with time codes.

**Delivery gate (owner, 2026-12-23):** the script must read like a good speaker: punctuation, pauses, suspense, pace. Rules: `docs/rules/02_STORYTELLING.md` section "Delivery" (23 numbered rules). Tools: `tools/script_delivery.py <project>` before narration (in the plan checks), then `tools/voice_check.py <project> --fix` and `tools/script_delivery.py <project> --audio` after narration. Outputs: `output/DELIVERY.json`, `work/VOICE_CHECK.json`. The reviewer reads both.

| Gate | Step | Stops the video? |
|---|---|---|
| Not paused, policy clear | 1 | yes |
| Eight topic tests, angle PASS | 4 | yes |
| Gate A: fact-check before narration | 14 | yes |
| Packaging checklist and fairness | 15 | yes |
| Planned source mix | 18 | yes |
| Voice check and voice numbers | 22, 23 | yes |
| Build checks, compliance, QA, uniqueness | 27 to 30 | yes |
| AVOID_BRIEF 12 checks | 31 | yes for checks 1 to 4 |
| Review gate (human-style) | 34 | yes, two rounds at most |
| Gate B: fact-check before upload | 36 | yes |
| Upload allowed, not a duplicate, no blocking claim | 39, 40 | yes |

---

## What the owner does (one page)

**Once, to start posting**

1. Say whether the channel may run on its own: remove `research/cycle/PAUSED` (or tell the assistant to), and confirm `docs/LONGFORM_BUILD_STATUS.md` is READY.
2. Verify the YouTube channel so advanced features are on (A/B testing, pinned comments, links). Settings, Channel, Feature eligibility.
3. Sign in once for uploads (`secrets/`, steps at the top of `tools/upload_youtube.py`). Renew when it expires.
4. Upload the avatar, banner and watermark from `channel_art/your-channel/`.
5. In Studio set the defaults: not made for kids, language English, category, comments held "Basic". Create the playlists.
6. Listen once, on a phone and on headphones: the voice (opening, one chapter) and the music (opening, one chapter change, ending). Say yes or what to change.
7. Answer the decisions below.

**Every video (about 10 minutes, or nothing if Greenroom and the standing approvals cover it)**

8. Pick the topic from the table if he wants to. If he says nothing, the top passing pick is made.
9. Say yes to a red (sensitive) topic, or it is not made.
10. Say "post it" or approve in Greenroom. Publish or schedule the private upload.
11. In Studio: end screen, cards, the A/B test, subtitles and translated titles on the Languages page.
12. Post a pinned comment only if he wants one; approve drafted replies (until the standing approval exists).

**Only when it happens**

13. A copyright claim that blocks, any dispute, any takedown or strike: he decides.
14. A legal letter, privacy complaint, or message from someone named in a video: he answers, not the assistant.
15. A confirmed error that harms someone: he decides fix and re-upload, or remove.
16. A second failed review round: he decides rework or drop.
17. A new voice recording when the voice rules ask for one.
18. Any other platform (Instagram, TikTok): only if he asks, and he signs in.

**Never needed from him:** checking facts, choosing colours, timing music, writing descriptions, watching for comments. The gates do that.

---

## Decisions for the owner

Each has a default that is used until he says otherwise.

| # | Question | Recommended default |
|---|---|---|
| 1 | May the assistant post and pin the pinned comment, post corrections, and remove or report abusive comments by itself? | Yes. Replies to viewers stay as drafts for the first 3 videos. |
| 2 | May the assistant change a thumbnail or title after posting, by rule 11.6? | No. It proposes; he approves each change. |
| 3 | Category: Education or News & Politics? | Education; News & Politics when the main event is under 30 days old. |
| 4 | The voice line in the description: say that voice synthesis is used? | Yes, one honest sentence that does not identify him (rule 8.9). YouTube does not require it for his own voice. |
| 5 | Shift the voice's pitch slightly so it is harder to recognise as him? | His call. It protects anonymity; it costs a little naturalness. Not applied unless he says so. |
| 6 | (Closed 2026-12-26: no reels are made.) Cross-post reels to Instagram or TikTok? | No. |
| 7 | Dispute copyright claims on news excerpts? | No. Trim the excerpt. Dispute only false matches on our own or public-domain material. |
| 8 | Review gate pass mark: 8.0 weighted, with thumbnail, title and trailer at 8 or higher. | Keep. Tighten after 5 videos if passed videos lose viewers early. |
| 9 | When he does not pick a topic, may the top passing pick be made automatically? | Yes, except red topics. |
| 10 | Music: our own made cues, or the free-licence library? | Our own cues for openings (no claim risk). Library tracks in the body only after he has heard and approved a track. |

---

## Open items (true on 2026-12-23)

1. (Closed 2026-12-26.) The narrator is set per video with `voice_for_this_video`; the default is `cb:nc_S1` (item 32 below). The channel file's locked `voice` is left as it is.
2. The tools do not yet read `config/pronunciation.json` or run the sentence-by-sentence transcript check by themselves (rule 5.5). Until built, the build agent runs it with a project script.
3. `output/AUDIO_REPORT.json` (rule 6.10) is partly covered by `LONGFORM_CHECKS.json`. The full report needs a small addition to the tools.
4. (Closed 2026-12-26.) Reels are no longer made.
5. `config/blocked_words.txt` (rule 10.1) does not exist yet. Create it with the first posted video.
6. `docs/rules/04_DESIGN.md` was being written while this file was written. Section names in steps 13, 16, 17 and 19 point at it by topic, not by number.
7. Nobody has heard the owner-voice narration or the music. See limit D.
8. The SPJ code and the -14 LUFS playback level could not be re-read from an official page today (`research/ops/INDEX.md`).

## Lessons from the first posted video (added 2026-12-24)

From the fresh-eyes review of the first video after it was posted. Each is checked at the review gate and by the fact checker's on-screen pass.

1. A number on a chart or card matches the number the narrator says, with the same rounding. If the voice says "118", the chart does not say "119".
2. Every quote card, quote list and reported-claim card carries its source and its date on screen. A list of quotes needs the source for each line or one for the whole card.
3. Every card that states an event carries its date; chapter and date cards are checked against the timeline in the fact file.
4. No identifiable person is shown beside a line that is not about them. Automatic filler pictures come only from places, buildings, documents and crowds with nobody singled out.
5. The fact checker reads every on-screen word (cards, labels, charts, captions, description) before the render, not only the narration.
6. The watch-next slot on the end card shows our own earlier video's real thumbnail and title (`endcard.next_image`, `endcard.next_title`), or the slot is left out.
7. (Not in use since 2026-12-26: Shorts are out of the workflow.) Posting route: Greenroom reads a Short's description as everything after "DESCRIPTION:" in its upload sheet, and its tags and the synthetic flag from `output/SHORTS.json`. `tools/longform_shorts.py` writes both that way since 2026-12-24.
8. Filler pictures (second video, 2026-12-24): street scenes, campaign posters, stickers, stalls and banners are never filler. Read every word on a picture (any language) before it goes in the pool; one side's slogan beside the other side's words is a fairness fault. The filler pool holds buildings and empty rooms only.
9. Chamber and building pictures from other years get one sentence in every description: "Portraits and pictures of the chamber are file pictures from earlier years, not pictures of the events described." (reworded for the story).
10. Page cards: a typeset quote may only repeat words that are on the page. Never let a description of a table cell ("total for 58") be shown in quotation marks.
11. Headline crops: look at every crop before the render. Cut out advert blocks, share rows and sub-lines that carry an allegation with no reply.
12. Clips from official channels: look for promotion banners and QR codes; frame them out and say so in the clip's note. A clip with its own sound always carries the speaker's name, the date and the words as a caption.
13. Description length: sources plus credits can pass 5,000 characters. Count before the render; the render stops if it is over.
14. A word the speech check hears wrongly in three takes is reworded (and fact checked again), not re-spoken a fourth time.
15. Story, not explanation (owner, 2026-12-24, after the second video): every script is a story with a cold open on a real clip, backstory for each main figure, scenes, a clock, a reversal and thriller tone to the end. The rules and the checklist are in `docs/rules/02_STORYTELLING.md`, section "Story, not explanation (owner, 2026-12-24)".
16. Trailer style (owner, 2026-12-24): a different trailer style every video, never one any earlier video used (the same for the title reveal and the closing animation; new styles are designed when the list runs out); styles, rules and procedure in `docs/rules/02_STORYTELLING.md`, "Trailer styles"; the style used goes in the ledger. **Updated the same night:** after rejecting four trailers he accepted one built on a measured reference beat sheet (item 18). Until he settles it, the beat-sheet structure is the base and the concept, footage, music and reveal change every video. This tension is flagged to him as an open question.
17. Life reel and no repeats (owner, 2026-12-24): research each main figure's whole public life (speeches, famous lines, historic moments, reactions on both sides) into `reference/LIFE_REEL_<name>.md`; no photo or clip appears twice in a video (one marked callback allowed). Rules in `docs/rules/02_STORYTELLING.md`, "Life reel, famous moments, reactions, and no repeats"; research step in `docs/rules/01_RESEARCH.md`.
18. Trailer, the measured model (owner, 2026-12-24 night): build the trailer as a standalone file and get his pick before any full render. Base it on the measured reference beat sheet (about 13 line-and-answer pairs, about 70 shots, title near 88 s, voice about half the time, tempo about 125, music peak about 12 s before the title, steady last shots, a calm line, the title, one low hit, silence, a long hold). Hook in the first second; backstory comes after the title. No rushed stack of cuts and no generic impact at the end. Never a reference's recording, footage or melody. Every trailer shot is a different asset, and different clips of the same room count as a repeat; fill with a designed animation instead. Rules: `docs/rules/02_STORYTELLING.md`, "Trailer: the measured reference model".
19. Music (owner, 2026-12-24 night): produced strings, drums and choir character preferred; he rejected percussion-and-synth tracks. Offer two music versions of a trailer. Library tracks are credited in the description and logged; a free-licence track can still draw a mistaken claim, so keep its licence file. `docs/rules/06_MUSIC_AND_SOUND.md`, "Owner preference".
20. Voice for the next video (owner, 2026-12-24): the made-up soft female AI narrator used on the second video, pending his answer on whether it is the channel voice for all videos. Recipe in `docs/rules/05_VOICE.md`, "Made-up soft female narrator". His own voice setup stays in place.
21. Design (owner, 2026-12-24): no text card on an empty background; quote cards sit over the speaker's image; a date range is shown as a calendar; a logo or symbol appears whenever an organisation is named; text is set into the picture. `docs/rules/04_DESIGN.md`, `docs/rules/04_BUILD.md`.
22. Packaging (owner, 2026-12-24): lead with the best-known face and name; one concept; background built from the story's material; several concept-level candidates. The title starts from what the audience already knows and must be true to the video. Offer title alternatives as the words themselves, in one numbered list from one voice. `docs/rules/03_TITLE_AND_THUMBNAIL.md` parts 10 and 11.
23. Ending (owner, 2026-12-24): the end card is laid out for YouTube's end-screen elements (watch-next frame and subscribe mark), and every upload sheet ends with the by-hand Studio steps (end screen, pinned comment with credits, captions, card).
24. Sourcing: never work around a bot check, sign-in wall or download block, and that includes screen capture of a blocked video. Use public-domain and official sources, or stage the scene from the record with a label.
25. Process with the owner: when he rejects something, ask what is wrong in specific terms before rebuilding. Give time ranges, and name the step that is uncertain. Send the finished file as soon as the checks pass; the review can run while he watches.
26. Review gate, honest record: the pass mark is unchanged (8.0, no blockers; `docs/rules/12_REVIEW_GATE.md`). The first two videos went out by the owner's own decision after he was told the score (7.9 and 7.5). A video below the mark is posted only on his explicit word, and the report says so.
27. Trailer lines (owner, 2026-12-25): a trailer only builds the wish to watch. Every line is a half-told statement about a person (scale, lone challenger, reversal, irony, stakes, betrayal, an unnamed person); no questions (one at most), no instructions, no promise to explain, no vote arithmetic or mechanism, no charts or diagrams in the trailer; role before name; each line ends on its strongest word; the last hook stays unexplained; the title card is a statement. Rules in `docs/rules/02_STORYTELLING.md`, "Trailer lines open a gap"; study in `docs/TRAILER.md`; check with `tools/trailer_check.py`. This replaces "the central question" as part 4 of the trailer.
28. Direction (owner, 2026-12-25): he does not chase what everyone posts for million-view numbers. He makes stories he is lastingly interested in and accepts slower growth. More changes to storytelling and Shorts are coming from him; do not rewrite those parts until he says.
29. Trailer build (owner, 2026-12-25, 1:49 PM ET, after approving a 42 second test): trailers are built from about 10 to 14 composed scenes with several pieces moving in one frame, video that plays, changes on the music's hits, one short run of fast cuts, no drawn characters, and a title assembled from the pictures. Cut rates, hold times and effect counts are guidance only. Each video still gets its own look, title reveal and ending. Full rule: `docs/rules/02_STORYTELLING.md`, "Trailer: scenes, not a slideshow".

30. Trailer standard (owner, 2026-12-25, 3:22 and 3:23 PM ET, after approving v5): every trailer follows `docs/rules/02_STORYTELLING.md`, "Trailer: the approved method": composed moving scenes of real material, no stop at any join, music that climbs step by step, the peak passage opening the ending, pieces forming the title in the last 3 to 4 seconds. The method stays; the music, scenes, colour and ending are new for each video. Offer the owner 2 to 3 licensed tracks by ear before the edit is built. Topic research is for long videos only until he sets the new Shorts plan (owner, 3:27 PM).

31. Scene rule for the whole video (owner, 2026-12-25, 8:54 PM ET: "Try to embedded vox effect and editing in our rule. Make the best script abd video. Make it interesting"): every chapter is edited like the approved trailers, at a calmer pace: scenes of three or more real pieces that move together, video that plays, the proof on screen with a marker on the exact words, text inside the picture, one scene that transforms rather than many cuts, maps and calendars with a purpose, an effect at most twice, a sound for every move, stillness for grief, a new world per video, nothing AI-made or altered to show what did not happen, and the craft copied but never anyone's work. The twelve points are in `docs/rules/04_DESIGN.md`, "Scene rule for every video". It merges with items 21, 29 and 30 and replaces nothing.

32. **Narrator voice S1 (owner, 26 Dec 2026, 1:52 AM ET, after watching a trailer: "trailer is perfect. Buty i want the softer voice like you did it in ai reels").** The made-up soft voice `cb:nc_S1` (the voice of the AI-news Shorts; recipe in `docs/rules/05_VOICE.md`, last section; settings exaggeration 0.4, cfg_weight 0.5, the "soft" tone of `tools/voice_depth.py`) is the default narrator for new Your Channel videos until the owner says otherwise. Suspense lines are read slower and lower, never harder. The channel file's locked `voice` is not changed by this; set `voice_for_this_video`. Narration recorded earlier in `cb:nc_F1` is kept, not deleted.

33. **Picture clarity (26 Dec 2026, after the owner watched the first cut of the third video on a TV and found the picture and the clips too soft).** These are checked before every full render and the render does not start while one fails:
    - Sources are fetched at the best quality the source's own page offers. Photos: the full-size original, never a page thumbnail. News video: the largest size offered; a file under 2 Mbps at 720p is weak and is noted as such.
    - Nothing is shown much larger than its real size: a clip at most 1.02 times, a photo at most 1.12 times (measured at a 1080p frame). A small clip or picture is shown smaller inside its frame, on sharp paper, never blown up. The builder writes `clarity_report.json`; any item over 1.15 times is swapped or shrunk.
    - No painted or blurring filter, haze or dark overlay over a face or over footage. Film grain over the picture stays at 0.04 or less. The paper look lives on the wall, cards and frames.
    - A 720p clip may be cleaned and sharpened lightly, once. No tool that invents detail is used on real people.
    - Lettering on the wall is cream or gold, or sits on a strip: contrast of 3 to 1 or more.
    - The master is rendered once from the working files, at 3840x2160 when the Mac can do it (about 70 minutes for 13 minutes), otherwise 1920x1080 at 12 Mbps or more. The trailer opening is rendered in the same pass.
    - A preview copy for the owner is never squeezed below 1080p at 5 Mbps; a long video is split into parts to fit a size limit instead.
    - Before delivery: full-size stills from every chapter are looked at at 100 percent, and old and new are compared side by side.

34. **On-screen notes are checked in the finished file (26 Dec 2026).** A plan can hold a note, date or source line that the render never draws (about 20 notes were missing from one 4K render of the third video because one build step was absent). Before any delivery: list every planned note, date plate and source label with its time, pull a frame from the FINISHED file at each time, and look. The cut is not called done until every one is on screen. Gate: build check, before step 33.

35. **Movement in the body (26 Dec 2026).** Count footage time per chapter before the render. The second cut of that video went from 19% to 26% footage overall. No stretch of about 40 seconds without a moving clip, except a chapter about deaths, which is told with stills on purpose. An added news clip is picture only unless it is a "say it, then show it" clip. A clip whose own banner or caption states a claim we have not checked is not used. A weak clip is shown small in a sharp frame (item 33), never dropped in full frame.

36. **A subtitle under a speaker's words** is added only when the words match a published report or a second independent transcription. The subtitle quotes only the words both agree on. Otherwise no subtitle.

37. **Facts on posting day (26 Dec 2026).** A claim with one source is attributed to that source in words on screen and in the voice ("by a news agency's account"). No line, title or thumbnail reads as an accusation. Deaths are told quietly: no crush footage, no victims' faces, each side's account attributed. Every open legal fact (a charge sheet, a pending appeal, a court date) is searched again on the day of posting; if the record has changed, the video is not posted and the owner is told.

38. **Posting a long video (owner, 26 Dec 2026: "put really good tags and do all the hidden settings and post it pblically").**
    - Ask about visibility for each video. "Post it now" means the file he watched, not a newer render.
    - Description, 5,000 characters or fewer (Greenroom cuts at 4,900): two strong opening lines, chapters from 0:00 checked against the final file, the fairness lines, the AI-voice line, sources, music credits, thumbnail and photo credits grouped by licence, news outlets named, exactly 3 hashtags on the last line. Sources and credits are in the description itself, not left to a pinned comment.
    - Tags: 20 to 25, 500 characters or fewer, only terms that describe the video, in English and in the story's own language (local spellings for a regional story). This replaces the older "5 to 10 tags".
    - Thumbnail as a .jpg under 2 MB. A collage of two photos needs a clear torn edge so it reads as two photos; no face is retouched or reshaped.
    - Check: `.venv/bin/python tools/upload_check.py projects/<slug>` has no FAIL.
    - Greenroom route for a long video: `projects/<slug>/script.json` with `"channel"`, `output/UPLOAD_LONG_<slug>.json` (`video_file`, `thumbnail`, `tags`, `category`, `altered_or_synthetic_content`), POST `/api/sync`, approve, move the post time. Greenroom sets title, description, tags, category, thumbnail, visibility and the altered-content answer.
    - Then in Studio: video language, English subtitles from the final script, end screen (subscribe and one earlier video), the claims page, 4K processing. Then look at the live page signed out: it plays, title, thumbnail, length.
    - No comment is posted unless he says so. Auto-posting stays off.
    - Write `projects/<slug>/POSTED.md`: link, time, file, what was set, what was left, the review score he was told.

39. **Languages, a standard step after posting (owner, 26 Dec 2026: "try to make it in multiple Language. Insian so that they can watch too").** For an India story: title, description and subtitles in Tamil, Hindi, Telugu, Malayalam and Kannada. For other stories, choose the languages by the audience.
    - Each subtitle file has the same cues and time codes as the English. Numbers, dates, names and hedges are kept exactly; nothing is added; nobody is blamed.
    - One pass translates. A separate pass translates every cue back to English without seeing the original, then compares; every flagged line is fixed. The sensitive lines (deaths, police, court, tax, oath) are quoted in the check file even when fine.
    - Each language's description keeps the sources and credits and stays under 5,000 characters.
    - The files and the report say plainly: machine translated, not read by a native speaker. A native reader's look is asked for when one is available.
    - They go on Studio's Languages page. YouTube's automatic translation was worse than ours and is not used. Automatic dubbing can be switched on only in the YouTube Studio phone app and is the owner's to turn on.
    - Check: `tools/upload_check.py` compares cue counts, time codes and numbers with the English.

40. **Shorts are out of the workflow (owner, 26 Dec 2026).** No reel scripts, no Shorts build, review, posting or linking, and no AI-news or daily reach Shorts. A video project is complete with the long video alone. The old rules are kept in `(archived, not in this repo) `; the tools are kept but not called. Shorts already on YouTube are left alone.

41. **Packaging (owner, 26 Dec 2026).** Titles and thumbnails are offered as numbered lists. A thumbnail has one concept and a face viewers know. One pick so far: two photos of one person, torn and joined. `docs/rules/03_TITLE_AND_THUMBNAIL.md`.

42. **Working with the owner.** Short, simple replies. A short test before a full build. No long rounds: the reviewer gets two fix rounds at most. Honest time ranges. A watch page for him is 1080p at 5 Mbps or better, split into parts when large (item 33). Waiting idle loses hours: long jobs are chained and each result acted on at once.

43. **Topic direction (owner, 25 and 26 Dec 2026).** Stories with lasting interest, not a race after trends. The Indian audience is included. "Research topics" means long videos only.

44. **Build notes (26 Dec 2026).** `full/build_docs.py`-style writers rewrite `sources.md` from scratch: rows added by hand are added again after any rerun, or the writer is taught them. A render always goes to a new file name with a frozen copy of its inputs. Review, reference and trailer files are never rendered into a publishable file.
